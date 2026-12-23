"""Two live branches, distinct periods, one temporary plan and one mixed-role actor."""
from concurrent.futures import ThreadPoolExecutor
import json
from uuid import uuid4
from desk_fixture import setup, cleanup, admin, runtime, branch, actor, gym, rejected

extra, tier = str(uuid4()), str(uuid4())


def contracts(b, op, **values):
    return f"contract_command('{b}','{json.dumps(dict(op=op, **values))}')"


def attendance(b, op, **values):
    return f"attendance_command('{b}','{json.dumps(dict(op=op, **values))}','device','{uuid4()}')"


def run(q):
    return json.loads(runtime(f"select {q};"))


try:
    setup()
    admin(f"""insert into saas_plans(id,code,version,monthly_paise,annual_paise,available)
       values('{tier}','fixture-{tier}',1,1,1,false);
      insert into saas_plan_features(plan_id,feature_id,quota)
       select '{tier}',id,case key when 'branches' then 2 when 'members' then 101 else 1 end from saas_features;
      update saas_subscriptions set plan_id='{tier}' where tenant_id='{gym}';
      insert into branches(id,tenant_id,code) values('{extra}','{gym}','EXTRA');
      insert into branch_grants(tenant_id,grant_id,branch_id)
       select tenant_id,id,'{extra}' from tenant_users where tenant_id='{gym}';
      insert into tenant_users(tenant_id,profile_id,role_id)
       select '{gym}','{actor}',id from roles where code='member';
      insert into branch_grants(tenant_id,grant_id,branch_id)
       select tenant_id,u.id,'{branch}' from tenant_users u join roles r on r.id=u.role_id
        where tenant_id='{gym}' and r.code='member';
      update members set profile_id='{actor}' where tenant_id='{gym}' and member_no='1';
      insert into members(tenant_id,branch_id,member_no,name,normalized_phone)
       values('{gym}','{extra}','B1','Branch Two','+919000000002');""")
    starts = []
    for b, number in [(branch,"1"),(extra,"B1")]:
        plan = run(contracts(b,"plan",code="BASE",revision=0,unit="days",duration=7,price=1000))["id"]
        member = run(contracts(b,"list",number=number))["member"]
        starts.append(contracts(b,"start",member=member,plan=plan,revision=1))
    rejected(starts[0].replace(branch,extra))
    with ThreadPoolExecutor(2) as pool:
        periods = list(pool.map(run, starts))
    assert len({p["id"] for p in periods}) == 2
    for p in periods:
        admin(f"""select qualify_contract('{p["id"]}',1000,null,null);""")
    digest = uuid4().hex + uuid4().hex
    device = run(attendance(branch,"provision"))["device"]
    run(attendance(branch,"rotate",device=device,digest=digest))
    rejected(attendance(extra,"scan",digest=digest),"42501")
    with ThreadPoolExecutor(2) as pool:
        visits = list(pool.map(run, [attendance(branch,"scan",digest=digest),
                                     attendance(extra,"manual",number="B1")]))
    assert len({v["visit"] for v in visits}) == 2
    for b in (branch,extra):
        assert len(run(attendance(b,"list"))["visits"]) == 1
    print("Concurrent two-branch membership starts, scoped QR and manual admission passed")
finally:
    cleanup()
    admin(f"delete from saas_plan_features where plan_id='{tier}'; delete from saas_plans where id='{tier}';")
