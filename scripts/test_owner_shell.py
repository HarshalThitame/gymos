"""GO-1 through GO-9. Use a local Next build and disposable Supabase owner only."""
from concurrent.futures import ThreadPoolExecutor
import base64
import hashlib
import hmac
import json
import secrets
import struct
import subprocess
import sys
import time
from uuid import UUID, uuid4

import requests

from local_auth import settings, sql

cfg = settings()
if cfg["API_URL"] != "http://127.0.0.1:55321":
    raise SystemExit("Requires local Auth")
port = int(sys.argv[1])
key = cfg["SERVICE_ROLE_KEY"]
headers = {"apikey": key, "Authorization": "Bearer " + key}
users = cfg["API_URL"] + "/auth/v1/admin/users"
gym, a, b = (uuid4() for _ in range(3))
suffix = secrets.token_hex(6)
host = "test-" + suffix + ".localhost"
origin = host + ":" + str(port)
credentials = dict(email=suffix + "@example.org", password=secrets.token_urlsafe(24))
client = requests.Session()
client.trust_env = False


def call(action, **data):
    response = client.post(f"http://127.0.0.1:{port}/api/access",
                           headers={"Host": origin, "Origin": "http://" + origin},
                           json=dict(action=action, **data), timeout=12, allow_redirects=False)
    assert response.status_code == 200, (action, response.status_code)
    return response.json()


def check(stage):
    subprocess.run(["node", "scripts/check_owner_shell.mjs"], check=True, text=True,
                   input=json.dumps([port, host, client.cookies.get("gymos"), str(a), str(b), stage]))


response = client.post(users, headers=headers, json=dict(**credentials, email_confirm=True), timeout=10)
response.raise_for_status()
actor = UUID(response.json()["id"])
coach = None
coach_ids = []
cleanup = ";".join(f"delete from gymos.{table} where tenant_id='{gym}'" for table in
    ("support_messages","support_tickets","email_schedule_consents","email_reply_addresses","trainer_notes","fitness_entries","workout_items","fitness_plans","exercises","trainer_assignments","invitations","member_previews","membership_freezes","membership_history","lead_followups","leads","website_enquiries","website_versions","gym_websites","attendance_logs","checkin_tokens","attendance_devices","finance_commands","expenses","expense_categories","invoice_credit","invoice_items","refunds","payment_allocations","payments","invoices","memberships","membership_plans")) + ";"
try:
    sql(f"""begin; set local search_path=gymos,pg_catalog;
    insert into profiles(id) values ('{actor}');
    insert into tenants(id,slug) values ('{gym}','{suffix}');
    insert into tenant_settings(tenant_id,display_name) values ('{gym}','GymCrest Studio');
    insert into branches(id,tenant_id,code) values ('{a}','{gym}','Baner'),('{b}','{gym}','Kothrud');
    insert into tenant_domains(tenant_id,normalized_host,verified) values ('{gym}','{host}',true);
    insert into saas_subscriptions(tenant_id,plan_id) select '{gym}',id from saas_plans where code='growth' and available;
    insert into tenant_users(tenant_id,profile_id,role_id)
      select '{gym}','{actor}',id from roles where code in ('owner','reception');
    insert into branch_grants(tenant_id,grant_id,branch_id)
      select tenant_id,id,'{a}' from tenant_users where tenant_id='{gym}';
    insert into branch_grants(tenant_id,grant_id,branch_id)
      select u.tenant_id,u.id,'{b}' from tenant_users u join roles r on r.id=u.role_id
      where u.tenant_id='{gym}' and r.code='reception';
    insert into members(tenant_id,branch_id,member_no,name,normalized_phone) values
      ('{gym}','{a}','A101','Asha Patil','+919000000001'),
      ('{gym}','{b}','B101','Rohit Shah','+919000000002');
    commit;""")
    assert call("login", **credentials)["state"] == "mfa"
    factor = call("enroll")
    secret = factor["secret"]
    raw = base64.b32decode(secret + "=" * (-len(secret) % 8))
    digest = hmac.new(raw, struct.pack(">Q", int(time.time()) // 30), hashlib.sha1).digest()
    offset = digest[-1] & 15
    code = (struct.unpack(">I", digest[offset:offset+4])[0] & 0x7fffffff) % 1000000
    assert len(call("verify", factor=factor["factor"], code=f"{code:06d}")["grants"]) == 3
    if sys.argv[2:] == ["credit"]:
        plan = call("contracts", branch=str(a), command=dict(
            op="plan", code="CREDIT", revision=0, price=10000, unit="days", duration=30))["id"]
        member = call("contracts", branch=str(a), command=dict(op="list", number="A101"))["member"]
        call("contracts", branch=str(a), command=dict(op="start", member=member, revision=1, plan=plan))
        check("credit")
        assert sql(f"""select count(*) from gymos.invoice_credit c join gymos.invoices i
            on i.tenant_id=c.tenant_id and c.invoice=i.id where i.tenant_id='{gym}' and i.member_id='{member}'
            and i.total=10000 and c.reason='Approved extension'""") == "1"
        assert sql(f"select count(*) from gymos.payments where tenant_id='{gym}'") == "0"
        print("One authorized credit persisted without a payment")
        raise SystemExit(0)
    if sys.argv[2:] == ["ru5"]:
        def probe(location, status, action, **payload):
            response = client.post(f"http://127.0.0.1:{port}/api/access",
                headers={"Host": origin, "Origin": "http://" + origin},
                json=dict(action=action, branch=str(location), **payload), timeout=12)
            assert response.status_code == status, (action, status, response.status_code)
            assert "no-store" in response.headers["Cache-Control"]
            print("A" if location == a else "B", action, payload.get("view") or payload["command"]["op"], status)

        create = dict(op="create", member_no="B102", name="Test User", phone="9000000011",
                      reviewed=True, adult=True)
        probe(a, 200, "dashboard", view="owner")
        probe(a, 200, "dashboard", view="reception")
        probe(b, 200, "dashboard", view="reception")
        probe(b, 403, "dashboard", view="owner")
        probe(b, 403, "deskAdmin", command=dict(op="settings"))
        probe(b, 200, "members", command=create)
        assert sql(f"select count(*) from gymos.members where tenant_id='{gym}' and branch_id='{b}' and member_no='B102'") == "1"
        sql(f"delete from gymos.branch_grants where tenant_id='{gym}' and branch_id='{b}'")
        print("Removed branch B grant in the same session")
        probe(b, 403, "dashboard", view="reception")
        probe(b, 403, "members", command=dict(create, member_no="B103"))
        probe(a, 200, "dashboard", view="owner")
        check("removed")
        sql(f"""update gymos.saas_subscriptions set created_at=now()-interval '15 days',
            trial_end=now()-interval '1 hour' where tenant_id='{gym}' and status='trialing'""")
        assert sql(f"select status='trialing' and trial_end<now() from gymos.saas_subscriptions where tenant_id='{gym}'") == "t"
        print("Trial elapsed while status remained trialing")
        for role in ("owner", "reception"):
            probe(a, 403, "dashboard", view=role)
        probe(a, 403, "members", command=dict(create, member_no="A102"))
        assert sql(f"select string_agg(member_no,',' order by member_no) from gymos.members where tenant_id='{gym}'") == "A101,B101,B102"
        print("SQL confirmed only the authorized creation persisted")
        check("expired")
        raise SystemExit(0)
    if sys.argv[2:] == ["coach"]:
        accounts = []
        for i in range(2):
            creds = dict(email=f"coach-{i}-{suffix}@example.org", password=secrets.token_urlsafe(24))
            response = client.post(users, headers=headers, json=dict(**creds,email_confirm=True), timeout=10)
            response.raise_for_status()
            coach_ids.append(UUID(response.json()["id"]))
            token = call("invite",role="trainer",email=creds["email"],branch=str(a))["secret"]
            accounts.append(dict(**creds,token=token))
        today = call("dashboard",view="owner",branch=str(a))["today"]
        subprocess.run(["node","scripts/check_coach.mjs"],check=True,text=True,
            input=json.dumps([port,host,client.cookies.get("gymos"),str(a),today,accounts]))
        assert sql(f"select count(*) from gymos.trainer_notes where tenant_id='{gym}'") == "1"
        assert sql(f"select count(*) from gymos.fitness_plans where tenant_id='{gym}' and published") == "2"
        assert sql(f"select count(*) from gymos.fitness_entries where tenant_id='{gym}'") == "2"
        print("SQL verified two publications, two entries and one private note")
        raise SystemExit(0)
    if sys.argv[2:] == ["go9-fixes"]:
        sql(f"""insert into gymos.branch_grants(tenant_id,grant_id,branch_id)
           select u.tenant_id,u.id,'{b}' from gymos.tenant_users u join gymos.roles r on r.id=u.role_id
           where u.tenant_id='{gym}' and r.code='owner'""")
        check("sharedName")
        assert call("deskAdmin", branch=str(a), command={"op":"settings"})["name"] == "Updated Studio"
        assert call("deskAdmin", branch=str(b), command={"op":"settings"})["revision"] == 0
        def rename(item):
            branch_id, revision, name = item
            response = requests.post(f"http://127.0.0.1:{port}/api/access",
                headers={"Host":origin,"Origin":"http://"+origin}, cookies=client.cookies.copy(),
                json=dict(action="deskAdmin", branch=str(branch_id), command=dict(op="save",
                    expectedName="Updated Studio", revision=revision, name=name, address="New road")),
                timeout=12)
            return response.status_code, name
        with ThreadPoolExecutor(max_workers=2) as pool:
            outcomes = dict(pool.map(rename, [(a,1,"Studio One"), (b,0,"Studio Two")]))
        assert set(outcomes) == {200,409}, outcomes
        for selected in (a,b):
            assert call("deskAdmin", branch=str(selected), command={"op":"settings"})["name"] == outcomes[200]
        print("Concurrent branch rename returned one 200 and one 409. Both branches show the winner.")
        subprocess.run(["node","scripts/check_password_reset.mjs"], text=True, check=True,
            input=json.dumps([port,host,credentials["email"],credentials["password"],secret]))
        previous = client.post(f"http://127.0.0.1:{port}/api/access",
            headers={"Host":origin,"Origin":"http://"+origin}, json={"action":"session"},timeout=12)
        assert previous.status_code in (401,403), previous.status_code
        print("Original authenticated session revoked")
        raise SystemExit(0)
    if sys.argv[2:] == ["go8"]:
        sql(f"update gymos.saas_subscriptions set status='expired' where tenant_id='{gym}'")
        check("recovery")
        assert sql(f"select count(*) from gymos.support_tickets where tenant_id='{gym}' and closed") == "1"
        assert sql(f"select count(*) from gymos.support_messages where tenant_id='{gym}'") == "3"
        sql(f"update gymos.tenants set active=false where id='{gym}'")
        for path in ("login","desk/support","desk/subscription"):
            assert client.get(f"http://127.0.0.1:{port}/"+path,headers={"Host":origin},timeout=10).status_code == 404, path
        for action, command in [("subscription",{"op":"export"}),("operations",{"op":"list","tab":"support","page":0})]:
            payload = dict(action=action,command=command)
            if action == "subscription":
                payload["branch"] = str(a)
            res = client.post(f"http://127.0.0.1:{port}/api/access",headers={"Host":origin,"Origin":"http://"+origin},json=payload,timeout=10)
            assert res.status_code == 404, (action,res.status_code)
        print("Suspended gym refused login, support and subscription routes, export and support API")
        raise SystemExit(0)
    if sys.argv[2:] == ["go7"]:
        sql(f"update gymos.gym_websites set branch_id='{a}' where tenant_id='{gym}'")
        check("growth")
        assert sql(f"""select count(*) from gymos.leads l join gymos.members m on m.id=l.converted_member
            where l.tenant_id='{gym}' and l.branch_id='{a}' and l.stage='converted'
            and l.trial_at is not null and m.member_no='GO701' and m.normalized_phone='+919123456789'""") == "1"
        raise SystemExit(0)
    if sys.argv[2:] in (["go9"], ["go9-large"]):
        size = 1002 if sys.argv[2] == "go9-large" else 52
        sql(f"""insert into gymos.members(tenant_id,branch_id,member_no,name,normalized_phone)
            select '{gym}','{a}','Z'||n,'Load Member','+919000000003' from generate_series(1,{size-1}) n""")
        check(f"performance-{size}")
        raise SystemExit(0)
    if sys.argv[2:] not in (["manager"], ["reception"], ["renewal"]):
        check("mixed")
    today = call("dashboard", view="owner", branch=str(a))["today"]
    sql(f"""begin; set local search_path=gymos,pg_catalog;
    insert into members(tenant_id,branch_id,member_no,name,normalized_phone)
      select '{gym}','{a}','Q'||n,'Test Member','+919000001'||n from generate_series(101,121) n;
    update gym_websites set branch_id='{a}' where tenant_id='{gym}';
    insert into website_versions(tenant_id,revision,content) values ('{gym}',1,'{{}}');
    insert into website_enquiries(tenant_id,revision,phone,message) values ('{gym}',1,'+919100000001','Test enquiry');
    insert into lead_followups(tenant_id,lead,assignee,due_at)
      select l.tenant_id,l.id,u.id,now()-interval '1 minute' from leads l join tenant_users u using(tenant_id)
      join roles r on r.id=u.role_id where l.tenant_id='{gym}' and r.code='owner';
    insert into membership_plans(tenant_id,branch_id,code,revision,unit,duration,price)
      values ('{gym}','{a}','WEEK',1,'days',7,50000);
    insert into memberships(tenant_id,branch_id,member_id,plan_id,terms_snapshot,zone,anchor,start_date,end_exclusive,state)
      select m.tenant_id,m.branch_id,m.id,p.id,to_jsonb(p)-'tenant_id'-'branch_id','Asia/Kolkata',1,date '{today}'+d,date '{today}'+d+7,'paid'
      from members m join membership_plans p on p.tenant_id=m.tenant_id cross join (values(-7),(0),(7)) t(d)
      where m.branch_id='{a}' and (d=0 or m.member_no='A101');
    insert into attendance_logs(tenant_id,branch_id,member_id,contract,entered_by,in_at,request_key)
      select tenant_id,branch_id,member_id,id,'{actor}',date '{today}'::timestamp at time zone 'Asia/Kolkata',gen_random_uuid()
      from memberships where tenant_id='{gym}' and start_date=date '{today}' limit 1;
    insert into invoices(tenant_id,branch_id,member_id,contract,total,due_date,member_snapshot)
      select tenant_id,branch_id,member_id,id,50000,date '{today}','{{}}' from memberships where tenant_id='{gym}' and start_date=date '{today}'-7;
    insert into payments(tenant_id,branch_id,member_id,method,reference,amount,created_at)
      select tenant_id,branch_id,member_id,'cash','test'||n,20000,
      (date '{today}'::timestamp at time zone 'Asia/Kolkata')-interval '1 second'-(n-1)*interval '7 days'
      from invoices cross join generate_series(1,2) n where tenant_id='{gym}';
    insert into payment_allocations(tenant_id,branch_id,member_id,payment,invoice,amount)
      select p.tenant_id,p.branch_id,p.member_id,p.id,i.id,p.amount from payments p join invoices i using(tenant_id) where p.tenant_id='{gym}';
    insert into refunds(tenant_id,invoice,allocation,amount,external_ref,reason)
      select tenant_id,invoice,id,5025,'test','fixture' from payment_allocations where tenant_id='{gym}' limit 1;
    commit;""")
    data = call("dashboard", view="owner", branch=str(a))
    assert data["days"][-1]["net"] == -5025 and data["days"][-2]["gross"] == 20000
    for k, v in dict(net=14975, dues=15025, eligible=22, ending=22, renewals=1, visits=1, followupsDue=1).items():
        assert data["metrics"][k] == v, (k,data["metrics"])
    if sys.argv[2:] == ["reception"]:
        sql(f"""delete from gymos.branch_grants bg using gymos.tenant_users u, gymos.roles r
          where bg.grant_id=u.id and u.role_id=r.id and bg.tenant_id='{gym}' and r.code='owner';
          update gymos.members set name='Test Member '||repeat('A',80) where tenant_id='{gym}' and member_no='Q101';
          delete from gymos.attendance_logs where tenant_id='{gym}';""")
        assert {g["role"] for g in call("session")["grants"]} == {"reception"}
        check("reception")
        assert sql(f"""select count(*) from gymos.leads l join gymos.members m on m.id=l.converted_member
            where l.tenant_id='{gym}' and l.branch_id='{a}' and l.stage='converted'
            and l.trial_at is not null and m.member_no='R201' and m.normalized_phone='+919100000001'""") == "1"
        print("Reception trial and linked registration persisted")
        assert sql(f"select count(*) from gymos.payments where tenant_id='{gym}' and reference='RU2'") == "1"
        assert sql(f"select count(*) from gymos.attendance_logs where tenant_id='{gym}' and out_at is not null") == "1"
        sql(f"update gymos.saas_subscriptions set plan_id=(select id from gymos.saas_plans where available and code='starter') where tenant_id='{gym}'")
        check("receptionBasic")
        raise SystemExit(0)
    if sys.argv[2:] == ["manager"]:
        response = client.post(users, headers=headers, json=dict(email="trainer-"+suffix+"@example.org",
            password=secrets.token_urlsafe(24), email_confirm=True), timeout=10)
        response.raise_for_status()
        coach = UUID(response.json()["id"])
        sql(f"""begin; set local search_path=gymos,pg_catalog;
        delete from branch_grants where tenant_id='{gym}';
        insert into profiles(id) values ('{coach}');
        insert into tenant_users(tenant_id,profile_id,role_id)
          select '{gym}',case when code='trainer' then '{coach}'::uuid else '{actor}'::uuid end,id
          from roles where code in ('trainer','manager');
        insert into branch_grants(tenant_id,grant_id,branch_id)
          select u.tenant_id,u.id,case when r.code='trainer' then '{a}'::uuid else '{b}'::uuid end
          from tenant_users u join roles r on r.id=u.role_id
          where u.tenant_id='{gym}' and r.code in ('trainer','manager');
        insert into branch_grants(tenant_id,grant_id,branch_id)
          select u.tenant_id,u.id,'{a}' from tenant_users u join roles r on r.id=u.role_id
          where u.tenant_id='{gym}' and r.code='manager';
        commit;""")
        assert {g["role"] for g in call("session")["grants"]} == {"manager"}
        check("manager")
        assert sql(f"""select count(*) from gymos.lead_activities a join gymos.lead_followups f
            on f.tenant_id=a.tenant_id and f.lead=a.lead where a.tenant_id='{gym}' and a.actor='{actor}'
            and a.note='Trial requested' and f.closed_at is null and f.due_at>now()""") == "1"
        print("Manager draft persisted and follow-up verified in SQL")
        assert call("deskAdmin", branch=str(a), command={"op":"hours"})["days"][0] == "06:15-21:30"
        assert sql(f"select count(*) from gymos.trainer_assignments where tenant_id='{gym}'") == "1"
        raise SystemExit(0)
    if sys.argv[2:] != ["renewal"]:
        check("today")
    sql(f"update gymos.saas_subscriptions set plan_id=(select id from gymos.saas_plans where available and code='starter') where tenant_id='{gym}'")
    if sys.argv[2:] != ["renewal"]:
        check("noCRM")
    if sys.argv[2:] == ["overview"]:
        raise SystemExit(0)
    # A second page with tied names, one expired period and the only debtor
    # outside the first page when ordered by name.
    sql(f"""begin; set local search_path=gymos,pg_catalog;
    insert into members(tenant_id,branch_id,member_no,name,normalized_phone)
      select '{gym}','{a}','D'||n,'Aarti Shah','+919000002'||n from generate_series(101,130) n;
    insert into memberships(tenant_id,branch_id,member_id,plan_id,terms_snapshot,zone,anchor,start_date,end_exclusive,state)
      select m.tenant_id,m.branch_id,m.id,p.id,to_jsonb(p)-'tenant_id'-'branch_id','Asia/Kolkata',1,date '{today}'-7,date '{today}','paid'
      from members m join membership_plans p on p.tenant_id=m.tenant_id
      where m.branch_id='{a}' and m.member_no='D130';
    commit;""")
    def directory(task, order="number", **options):
        return call("members",branch=str(a),command=dict(op="list",status="active",query="",
            owner=dict(filter=task,sort=order),**options))
    for task,expected in dict(eligible=22,ending=22,expired=1,dues=1,visited=1,ready=21).items():
        assert directory(task)["total"] == expected,task
    assert directory("all","end")["rows"][0]["member_no"] == "D130"
    assert directory("all","dues")["rows"][0]["due"] == 15025
    assert directory("dues","name")["rows"][0]["member_no"] == "A101"
    if sys.argv[2:] == ["renewal"]:
        check("renewal")
        assert directory("expired")["total"] == 0
        assert directory("eligible")["total"] == 23
        assert sql(f"""select count(*) from gymos.members m
            join gymos.memberships c on c.member_id=m.id
            join gymos.invoices i on i.contract=c.id
            join gymos.payment_allocations p on p.invoice=i.id
            join gymos.attendance_logs v on v.contract=c.id
            where m.tenant_id='{gym}' and m.member_no='D130' and c.state='paid'
            and p.amount=50000 and v.out_at is not null""") == "1"
        print("Renewal paid, eligible and checked out on the new contract")
        raise SystemExit(0)
    check("directory")

    sql(f"""begin; set local search_path=gymos,pg_catalog;
    update saas_subscriptions set plan_id=(select id from saas_plans where available and code='growth') where tenant_id='{gym}';
    commit;""")
    # Same-day resume restores the original anchor from the preceding snapshot.
    sql(f"""insert into gymos.membership_history(tenant_id,contract,sequence,event,actor_id,snapshot)
      select m.tenant_id,m.id,m.revision,m.state,'{actor}',to_jsonb(m) from gymos.memberships m where m.tenant_id='{gym}'""")
    check("operations")
    if sys.argv[2:] == ["operations"]:
        raise SystemExit(0)
    sql(f"""begin; set local search_path=gymos,pg_catalog;
    delete from email_attempts where job in (select id from email_outbox where tenant_id='{gym}');
    delete from email_outbox where tenant_id='{gym}';
    {cleanup}
    delete from members where tenant_id='{gym}' and member_no<>'A101' and branch_id='{a}';
    commit;""")

    # Two outstanding terms on the same account, isolated from the Today fixture.
    sql(f"""begin; set local search_path=gymos,pg_catalog;
    insert into membership_plans(tenant_id,branch_id,code,revision,unit,duration,price)
      values ('{gym}','{a}','WEEK',1,'days',7,50000);
    insert into memberships(tenant_id,branch_id,member_id,plan_id,terms_snapshot,zone,anchor,start_date,end_exclusive,state)
      select m.tenant_id,m.branch_id,m.id,p.id,to_jsonb(p)-'tenant_id'-'branch_id','Asia/Kolkata',1,date '{today}'+d,date '{today}'+d+7,'credit'
      from members m join membership_plans p on p.tenant_id=m.tenant_id cross join (values(-7),(0)) t(d)
      where m.tenant_id='{gym}' and m.member_no='A101';
    insert into invoices(tenant_id,branch_id,member_id,contract,total,due_date,member_snapshot)
      select tenant_id,branch_id,member_id,id,50000,date '{today}','{{"name":"Asha Patil","number":"A101"}}'
      from memberships where tenant_id='{gym}';
    insert into invoice_items(tenant_id,invoice,description,unit_price,terms)
      select i.tenant_id,i.id,'Weekly plan',i.total,m.terms_snapshot from invoices i join memberships m on i.contract=m.id where i.tenant_id='{gym}';
    insert into invoice_credit(tenant_id,invoice,due_date,reason)
      select tenant_id,id,due_date,'Fixture credit' from invoices where tenant_id='{gym}';
    commit;""")
    check("finance")
    assert sql(f"""select count(*)=2 and sum(amount)=30025 from gymos.payment_allocations where tenant_id='{gym}'""") == "t"
    assert sql(f"""select count(*)=1 and sum(amount)=30025 from gymos.payments where tenant_id='{gym}'""") == "t"
    assert sql(f"""select closed_before=date_trunc('month',date '{today}')::date from gymos.branches where id='{a}'""") == "t"
    sql(f"""begin; set local search_path=gymos,pg_catalog; {cleanup} commit;""")
    response = client.post(users, headers=headers, json=dict(email="trainer-"+suffix+"@example.org",
        password=secrets.token_urlsafe(24), email_confirm=True), timeout=10)
    response.raise_for_status()
    coach = UUID(response.json()["id"])
    sql(f"""begin; set local search_path=gymos,pg_catalog;
    insert into profiles(id) values ('{coach}');
    insert into tenant_users(tenant_id,profile_id,role_id)
      select '{gym}',case when code='trainer' then '{coach}'::uuid else '{actor}'::uuid end,id
      from roles where code in ('trainer','manager');
    insert into branch_grants(tenant_id,grant_id,branch_id)
      select u.tenant_id,u.id,case when r.code='trainer' then '{a}'::uuid else '{b}'::uuid end
      from tenant_users u join roles r on r.id=u.role_id
      where u.tenant_id='{gym}' and r.code in ('trainer','manager');
    commit;""")
    check("administration")
    assert call("deskAdmin",branch=str(a),command=dict(op="hours"))["days"] == ["06:15-21:30"]+[None]*6
    assert call("deskAdmin",branch=str(b),command=dict(op="hours"))["days"] == [None]*6+["08:00-12:00"]
    assert call("deskAdmin",branch=str(a),command=dict(op="settings"))["address"] == "Baner Road, Pune"
    assert sql(f"select count(*) from gymos.trainer_assignments where tenant_id='{gym}' and revoked_at is not null") == "3"
    sql(f"delete from gymos.branch_grants where tenant_id='{gym}' and branch_id='{b}'")
    check("removed")
    sql(f"update gymos.saas_subscriptions set status='expired' where tenant_id='{gym}'")
    check("expired")

finally:
    # Drain any outstanding authenticated reads before removing the audit records.
    sql(f"begin; select id from gymos.tenants where id='{gym}' for update; commit;")
    sql(f"""begin; set local search_path=gymos,pg_catalog;
    delete from email_attempts where job in (select id from email_outbox where tenant_id='{gym}');
    delete from email_outbox where tenant_id='{gym}';
    {cleanup}
    delete from members where tenant_id='{gym}';
    delete from branch_grants where tenant_id='{gym}';
    delete from tenant_users where tenant_id='{gym}';
    delete from saas_subscriptions where tenant_id='{gym}';
    delete from tenant_domains where tenant_id='{gym}';
    delete from tenant_settings where tenant_id='{gym}';
    delete from branches where tenant_id='{gym}';
    delete from audit_logs where tenant_id='{gym}';
    delete from tenants where id='{gym}';
    delete from profiles where id='{actor}';
    commit;""")
    for person in coach_ids:
        sql(f"delete from gymos.profiles where id='{person}'")
        client.delete(users + "/" + str(person), headers=headers, timeout=10).raise_for_status()
    if coach:
        sql(f"delete from gymos.profiles where id='{coach}'")
        client.delete(users + "/" + str(coach), headers=headers, timeout=10).raise_for_status()
    client.delete(users + "/" + str(actor), headers=headers, timeout=10).raise_for_status()
    assert sql(f"select count(*) from gymos.tenants where id='{gym}'") == "0"
