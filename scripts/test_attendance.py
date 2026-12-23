"""Restricted-role attendance tests against disposable local fixtures."""
import json
from uuid import uuid4
from desk_fixture import setup, cleanup, command, admin, runtime, rejected, view, branch, second, gym

key = str(uuid4())
def query(op, b=branch, proof="session", request=key, **fields):
    return f"""attendance_command('{b}','{json.dumps(dict(op=op, **fields))}','{proof}','{request}')"""

def run(op, **fields):
    return json.loads(runtime("select "+query(op, **fields)+";"))

try:
    setup()
    for table in ["attendance_logs","attendance_devices","checkin_tokens"]:
        rejected("1 from "+table,"42501")
    rejected(query("list",b=second),"42501")
    assert not run("list")["qr"]
    rejected(query("provision"),"42501")
    plan=command("plan",code="GATE",revision=0,unit="months",duration=1,price=10000)["id"]
    mid=view()["member"]
    contract=command("start",member=mid,plan=plan,revision=1)["id"]
    rejected(query("manual",number="1"),"P0422")
    rejected(query("manual",number="1",reason="unpaid"),"P0422")
    admin(f"select qualify_contract('{contract}',10000,null,null);")
    visit=run("manual",number="1")
    assert run("manual",number="1")==visit
    rejected(query("manual",number="2"))
    rejected(query("manual",number="1",request=str(uuid4())))
    admin(f"update attendance_logs set in_at=now()-interval '13 hours' where id='{visit['visit']}';")
    assert run("list",proof="other-device")["visits"][0]["stale"]
    rejected(query("manual",number="1",proof="other-device",request=str(uuid4())))
    run("checkout",proof="other-device",visit=visit["visit"])
    rejected(query("checkout",visit=visit["visit"]))
    assert run("manual",number="1")==visit
    admin(f"""insert into membership_freezes(tenant_id,contract,from_date,until_exclusive,reason)
        values('{gym}','{contract}',current_date-1,current_date+2,'travel');""")
    rejected(query("manual",number="1",request=str(uuid4()),reason="frozen"),"P0422")
    admin(f"""delete from membership_freezes where tenant_id='{gym}';
        update memberships set start_date=current_date-40,end_exclusive=current_date-2 where id='{contract}';
        update tenant_users set role_id=(select id from roles where code='reception') where tenant_id='{gym}';""")
    key2=str(uuid4())
    rejected(query("manual",number="1",request=key2),"P0422")
    rejected(query("manual",number="1",request=key2,reason="expired"),"42501")
    admin(f"""update tenant_users set role_id=(select id from roles where code='owner') where tenant_id='{gym}';
        update saas_subscriptions set plan_id=(select id from saas_plans where code='professional') where tenant_id='{gym}';""")
    override=run("manual",number="1",request=key2,reason="Owner exception")
    assert admin(f"""select count(*) from audit_logs a join attendance_logs l on l.id=a.target
        where a.tenant_id='{gym}' and a.action='attendance.override' and l.override_reason='Owner exception';""")=="1"
    device=run("provision")["device"]
    rejected(query("rotate",device=device,digest="a"*64,proof="other"),"42501")
    admin(f"update saas_subscriptions set trial_end=now()-interval '1 minute',created_at=now()-interval '2 days' where tenant_id='{gym}';")
    rejected(query("list"),"42501")
    print("Attendance RLS, plans, proof, pending, frozen, expired, override audit, replay and checkout passed")
finally:
    cleanup()
