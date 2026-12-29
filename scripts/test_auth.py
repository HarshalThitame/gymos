"""Loopback only. Requires a running local build and synthetic Supabase stack."""
from concurrent.futures import ThreadPoolExecutor
import base64
import json
import subprocess
import hashlib
import hmac
import secrets
import struct
import sys
import time
import uuid
import requests
from local_auth import settings, sql
from fitness_http import verify_fitness
from core_http import verify_registration, verify_exports
from branch_access import verify_foreign_branch

port = int(sys.argv[1]) if len(sys.argv)>1 else 3421
cfg = settings()
if cfg["API_URL"] != "http://127.0.0.1:55321":
    raise SystemExit("Expected local Auth")
suffix = secrets.token_hex(5)
host = "test-" + suffix + ".localhost"
password = secrets.token_urlsafe(24)
headers = {"apikey":cfg["SERVICE_ROLE_KEY"],"Authorization":"Bearer "+cfg["SERVICE_ROLE_KEY"]}
ids = []
emails = [role+"-"+suffix+"@example.org" for role in ["owner","guest","platform","scan1","scan2","trainer"]]
tenant, branch = str(uuid.uuid4()),str(uuid.uuid4())
url = cfg["API_URL"] + "/auth/v1/admin/users"

def call(session,action,expected=200,domain=host,*,extra_headers=None,**kwargs):
    authority = domain+":"+str(port)
    result = session.post("http://127.0.0.1:"+str(port)+"/api/access",
        headers={"Host":authority,"Origin":"http://"+authority,**(extra_headers or {})},
        json={"action":action,**kwargs},timeout=12,allow_redirects=False)
    if result.status_code!=expected:
        raise RuntimeError(f"{action}: expected {expected}, received {result.status_code}")
    if expected >= 400:
        assert uuid.UUID(result.headers["X-Request-Id"]).version == 4
        assert "no-store" in result.headers["Cache-Control"]
    return result.json()

def login(client,index,domain=host):
    return call(client,"login",email=emails[index],password=password,domain=domain)

def confirm(client,factor,domain=host):
    key=factor["secret"]
    raw=base64.b32decode(key+"="*(-len(key)%8))
    digest=hmac.new(raw,struct.pack(">Q",int(time.time())//30),hashlib.sha1).digest()
    offset=digest[-1]&15
    code=(struct.unpack(">I",digest[offset:offset+4])[0]&0x7fffffff)%1000000
    return call(client,"verify",factor=factor["factor"],code=f"{code:06d}",domain=domain)

def verify_concurrent_dashboards(owner_session, member_sessions):
    # Independent HTTP connections exercise the same runtime pool and three
    # live session bindings. Never share a mutable requests.Session across threads.
    identities = [("owner", owner_session), *(("member", client) for client in member_sessions)]
    snapshots = []
    for view, client in identities:
        result = call(client, "dashboard", view=view, branch=branch)
        snapshots.append((view, client.cookies.copy(), result))

    def request(index):
        view, cookies, expected = snapshots[index % len(snapshots)]
        with requests.Session() as client:
            client.cookies.update(cookies)
            start = time.perf_counter()
            current = call(client, "dashboard", view=view, branch=branch)
            elapsed = time.perf_counter() - start
        assert current["view"] == view and current["branch"] == branch
        for field in ("metrics", "days", "rows", "next"):
            assert current[field] == expected[field], (view, field)
        return elapsed * 1000

    with ThreadPoolExecutor(max_workers=6) as workers:
        times = sorted(workers.map(request, range(30)))
    print(f"30 authenticated reads across three sessions, six workers, p95 {times[28]:.1f} ms", flush=True)


try:
    for email in emails:
        result=requests.post(url,headers=headers,json={"email":email,"password":password,"email_confirm":True},timeout=8)
        result.raise_for_status()
        ids.append(str(uuid.UUID(result.json()["id"])))
    owner,guest,admin,member1,member2,_=ids
    sql(f"""begin; set local search_path=gymos,pg_catalog;
      insert into profiles(id) values ('{owner}'),('{admin}');
      insert into platform_admins(profile_id) values ('{admin}');
      insert into tenants(id,slug) values ('{tenant}','{suffix}');
      insert into branches(id,tenant_id,code) values ('{branch}','{tenant}','A');
      insert into saas_subscriptions(tenant_id,plan_id) select '{tenant}',id from saas_plans where code='growth' and available;
      insert into tenant_domains(tenant_id,normalized_host,verified) values ('{tenant}','{host}',true);
      insert into tenant_users(tenant_id,profile_id,role_id) select '{tenant}','{owner}',id from roles where code='owner';
      insert into branch_grants(tenant_id,grant_id,branch_id) select tenant_id,id,'{branch}' from tenant_users where tenant_id='{tenant}';
      commit;""")
    a,b,c=requests.Session(),requests.Session(),requests.Session()
    subprocess.run(["node","scripts/check_login.mjs"],input=json.dumps([port,host,emails[1],password]),text=True,check=True)
    call(a,"session",404,domain="unverified.localhost")
    call(a,"session",400,tenant_id=tenant)
    call(a,"session",401)
    assert login(a,0)["state"]=="mfa"
    call(a,"invite",403,branch=branch,email=emails[1],role="reception")
    first=call(a,"enroll")
    before_mfa = a.cookies.get("gymos")
    assert confirm(a,first)["grants"][0]["invite"]
    call(requests.Session(),"session",403,extra_headers={"Cookie":"gymos="+before_mfa})
    print("Owner MFA and verified host passed",flush=True)
    assert call(a,"dashboard",view="owner",branch=branch)["metrics"]["members"]==0
    if sys.argv[2:] in (["registration"], ["owner-journey"]):
        subprocess.run(["node", "scripts/check_members.mjs", sys.argv[2]],
                       input=json.dumps([port, host, a.cookies.get("gymos")]), text=True, check=True)
        if sys.argv[2] == "owner-journey":
            sys.exit(0)
        assert sql(f"""select string_agg(member_no, ',' order by member_no)
            from gymos.members where tenant_id='{tenant}'""") == "M-001,M-002"
        assert sql(f"""select count(*) from gymos.members where tenant_id='{tenant}'
            and status='active' and normalized_phone='+919876543210'""") == "2"
        print("DB verified exactly two active registrations sharing one normalized phone")
        sys.exit(0)
    call(a,"dashboard",403,view="manager",branch=branch)
    call(a,"dashboard",400,view="owner",branch=branch,tenant=tenant)
    verify_foreign_branch(call, a, sql)
    backup=call(a,"enroll")
    assert confirm(a,backup)["state"]=="gym"
    signed_out = a.cookies.get("gymos")
    call(a,"logout")
    call(requests.Session(),"session",403,extra_headers={"Cookie":"gymos="+signed_out})
    call(a,"session",401)
    assert backup["factor"] in login(a,0)["factors"]
    # Authenticator codes must not be reused in the same window.
    time.sleep(31-time.time()%30)
    assert confirm(a,backup)["state"]=="gym"
    print("Backup authenticator recovery passed",flush=True)
    call(a,"finance",400,branch=branch,command={"op":"issue","member":str(uuid.uuid4()),
         "contract":str(uuid.uuid4()),"revision":1})
    subprocess.run(["node","scripts/check_members.mjs"],input=json.dumps([port,host,a.cookies.get("gymos")]),text=True,check=True)
    # Only the issuing owner selects the active directory entry.
    call(a,"portal",403)
    call(a,"invite",400,branch=branch,email=emails[3],role="member")
    scanners=[requests.Session(), requests.Session()]
    for i,client in enumerate(scanners,3):
        invite=call(a,"invite",branch=branch,email=emails[i],role="member",number=f"M-00{i-2}")
        login(client,i)
        call(a,"accept",403,token=invite["secret"])
        assert call(client,"accept",token=invite["secret"])["grants"][0]["portal"]
        call(client,"accept",403,token=invite["secret"])
    sql(f"""begin; set local search_path=gymos,pg_catalog;
      insert into memberships(tenant_id,branch_id,member_id,plan_id,terms_snapshot,zone,anchor,start_date,end_exclusive,state)
       select m.tenant_id,m.branch_id,m.id,p.id,'{{}}','Asia/Kolkata',1,current_date-1,current_date+2,'paid'
       from members m join membership_plans p on p.tenant_id=m.tenant_id
       where m.tenant_id='{tenant}' and m.member_no='M-002' limit 1;
      commit;""")
    def gate(client,op,status=200,scope=branch,**fields):
        return call(client,"attendance",status,branch=scope,command=dict(op=op,**fields))
    one,two=scanners
    home1=call(one,"dashboard",view="member",branch=branch)
    home2=call(two,"dashboard",view="member",branch=branch)
    assert sum(x["refunded"] for x in home1["rows"] if x["kind"]=="receipt")==10000
    assert home2["rows"]==[] and home2["metrics"]["remainingDates"]>0
    verify_foreign_branch(call, one, sql, "member")
    first_pass=call(one,"portal")
    second_pass=call(two,"portal")
    assert first_pass["number"]=="M-001" and len(first_pass["receipts"])==2
    assert sum(r["refunded"] for r in first_pass["receipts"])==10000
    assert second_pass["number"]=="M-002" and not second_pass["receipts"] and not second_pass["visits"]
    verify_concurrent_dashboards(a, scanners)
    call(two,"portal",400,number="M-001")
    call(one,"leads",403,branch=branch,command={"op":"list"})
    call(a,"preferences",403)
    call(one,"preferences",403,enabled=True)
    for client, audience in [(one,"member"), (a,"owner")]:
        snapshot = call(client,"emailCenter",audience=audience,command={"op":"read"})
        assert not snapshot["enabled"] and "capacity" not in snapshot
        change = dict(audience=audience,command={"op":"consent","enabled":True})
        call(client,"emailCenter",403,**change)
        marker = {"X-Member-Session":snapshot["session"]}
        assert call(client,"emailCenter",extra_headers=marker,**change)["enabled"]
        change["command"]["enabled"]=False
        assert not call(client,"emailCenter",extra_headers=marker,**change)["enabled"]
    call(one,"emailCenter",403,audience="owner",command={"op":"read"})
    call(a,"emailCenter",400,audience="owner",command={"op":"reply","enabled":True,"mailbox":"other@example.org"})
    print("Member and owner consent, cross-role and session checks passed",flush=True)
    call(one,"reports",403,branch=branch)
    call(a,"reports",400,branch=branch,range={"from":"2026-02-30","to":"2026-03-01"})
    gate(one,"list",403)
    gate(a,"manual",400,number="M-001")
    device=gate(a,"provision")["device"]
    def rotate():
        return gate(a,"rotate",device=device)["token"]
    subprocess.run(["node","scripts/check_portal.mjs"],input=json.dumps([port,host,one.cookies.get("gymos"),two.cookies.get("gymos"),rotate()]),text=True,check=True)
    def check_member_home(visit_state):
        stale = {"X-Member-Session":first_pass["session"]}
        call(two,"dashboard",403,branch=branch,view="member",extra_headers=stale)
        call(two,"fitness",403,branch=branch,command={"op":"mine"},extra_headers=stale)
        subprocess.run(["node","scripts/check_member_home.mjs"],
            input=json.dumps([port, host, one.cookies.get("gymos"), two.cookies.get("gymos"), visit_state]),
            text=True, check=True)

    if sys.argv[2:] == ["member"]:
        trainer = requests.Session()
        login(trainer, 5)
        verify_fitness(call, a, trainer, emails[5], one, two, branch)
        check_member_home("Checked in")
        raise SystemExit(0)
    open_visits=[v for v in gate(a,"list")["visits"] if not v["out_at"]]
    assert len(open_visits)==1 and open_visits[0]["number"]=="M-002"
    gate(a,"checkout",visit=open_visits[0]["id"])
    old=rotate()
    token=rotate()
    gate(one,"scan",403,token=old)
    gate(one,"scan",403,scope=str(uuid.uuid4()),token=token)
    gate(one,"scan",400,number="M-002",token=token)
    gate(a,"scan",403,token=token)
    with ThreadPoolExecutor(2) as pool:
        visits=list(pool.map(lambda client:gate(client,"scan",token=token)["visit"],scanners))
    assert visits[0]!=visits[1]
    for visit in visits:
        gate(a,"checkout",visit=visit)
    gate(one,"scan",409,token=token)
    sql(f"update gymos.checkin_tokens set expires_at=now()-interval '1 second' where tenant_id='{tenant}';")
    gate(one,"scan",403,token=token)
    token=rotate()
    def race(client):
        authority=host+":"+str(port)
        command={"op":"manual","number":"M-001"} if client is a else {"op":"scan","token":token}
        return client.post("http://127.0.0.1:"+str(port)+"/api/access",
          headers={"Host":authority,"Origin":"http://"+authority,"Idempotency-Key":str(uuid.uuid4())},
          json={"action":"attendance","branch":branch,"command":command},timeout=12).status_code
    with ThreadPoolExecutor(2) as pool:
        assert sorted(pool.map(race,[a,one]))==[200,409]
    opened=[v for v in gate(a,"list")["visits"] if not v["out_at"]]
    assert len(opened)==1 and opened[0]["number"]=="M-001"
    gate(a,"revoke",device=device)
    gate(two,"scan",403,token=token)
    print("Two members, QR rotation, wrong branch, replay, expiry, manual race and revocation passed",flush=True)
    invite=call(a,"invite",branch=branch,email=emails[1],role="reception")
    assert login(b,1)["state"]=="unassigned"
    call(a,"accept",403,token=invite["secret"])
    assert call(b,"accept",token=invite["secret"])["grants"][0]["role"]=="reception"
    call(b,"accept",403,token=invite["secret"])
    lookup = dict(op="list",status="active",query="")
    assert call(b,"members",branch=branch,command=lookup)["transfer"] is False
    call(b,"reports",403,branch=branch)
    assert set(call(b,"dashboard",view="reception",branch=branch)["metrics"])=={"followupsDue"}
    call(b,"deskAdmin",403,branch=branch,command={"op":"staff"})
    call(b,"website",403,branch=branch,command={"op":"read"})
    call(b,"subscription",403,branch=branch,command={"op":"export"})
    call(b,"operations",403,command={"op":"list","tab":"support","page":0})
    call(b,"contracts",403,branch=branch,command=dict(op="plan",code="TEST",revision=0,price=100,unit="days",duration=1))
    key = str(uuid.uuid4())
    call(b,"finance",403,branch=branch,extra_headers={"Idempotency-Key":key},command=dict(
        op="refund",member=str(uuid.uuid4()),invoice=str(uuid.uuid4()),allocation=str(uuid.uuid4()),
        revision=1,amount=1,reference="test",reason="Denied"))
    assert sql(f"select count(*) from gymos.finance_commands where tenant_id='{tenant}' and request_key='{key}'")=="0"
    call(b,"members",403,branch=branch,command={"op":"export","format":"csv","status":"all","query":""})
    call(b,"invite",403,email=emails[0],role="manager",branch=branch)
    verify_foreign_branch(call, b, sql, "reception")
    register = verify_registration(call, a, b, branch)
    verify_exports(a, sql, tenant, branch, host, port)
    sql(f"update gymos.tenant_users set active=false where profile_id='{guest}';")
    assert call(b,"session")["state"]=="unassigned"
    call(b,"members",403,branch=branch,command=lookup)
    call(b,"attendance",403,branch=branch,command={"op":"list"})
    sql(f"""update gymos.tenant_users set active=true, role_id=(select id from gymos.roles where code='manager')
         where tenant_id='{tenant}' and profile_id='{guest}';""")
    manager = requests.Session()
    login(manager, 1)
    confirm(manager, call(manager, "enroll"))
    register(manager, "C-MANAGER")
    assert call(manager,"dashboard",view="manager",branch=branch)["metrics"]["members"]>0
    verify_foreign_branch(call, manager, sql, "manager")
    hours = call(manager, "deskAdmin", branch=branch, command=dict(op="hours"))
    call(manager, "deskAdmin", branch=branch, command=dict(
        op="saveHours", revision=hours["revision"], days=["06:00-20:00"]*7))
    print("All three staff registrations through invoice and manager hours passed", flush=True)
    print("Invitation binding, replay, escalation and live revocation passed",flush=True)
    def check_platform_shell(authorized):
        subprocess.run(["node", "scripts/check_shell.mjs"],
                       input=json.dumps([port, c.cookies.get("gymos"), authorized]),
                       text=True, check=True)
    assert login(c,2,"admin.localhost")["state"]=="mfa"
    check_platform_shell(False)
    assert confirm(c,call(c,"enroll",domain="admin.localhost"),"admin.localhost")["state"]=="platform"
    check_platform_shell(True)
    snapshot=call(c,"dashboard",view="platform",domain="admin.localhost")
    assert snapshot["metrics"]["gyms"]==int(sql("select count(*) from gymos.tenants"))
    assert snapshot["metrics"]["openTickets"]==int(sql("select count(*) from gymos.support_tickets where not closed"))
    sales=call(c,"operations",domain="admin.localhost",command={"op":"list","tab":"sales","page":0})
    assert sales["summary"]==json.loads(sql("select coalesce(json_object_agg(stage,n),'null'::json) from (select stage,count(*) n from gymos.sales_leads group by stage) s"))
    print("Gyms, open tickets and every sales aggregate matched independent SQL",flush=True)
    call(a,"dashboard",403,view="platform")
    call(a,"operations",403,command={"op":"list","tab":"tenants","page":0})
    overview=call(c,"emailCenter",domain="admin.localhost",audience="platform",command={"op":"read"})
    assert not overview["history"] and "account" not in overview and "capacity" in overview
    call(manager,"emailCenter",403,audience="owner",command={"op":"read"})
    subprocess.run(["node","scripts/check_operations.mjs"],input=json.dumps([port,host,a.cookies.get("gymos"),c.cookies.get("gymos")]),text=True,check=True)
    assert login(requests.Session(),2)["state"]=="mfa"
    assert sql(f"select count(*) from gymos.audit_logs where tenant_id='{tenant}' and action like 'invite.%';")=="6"
    trainer = requests.Session()
    login(trainer, 5)
    verify_fitness(call, a, trainer, emails[5], one, two, branch)
    verify_foreign_branch(call, trainer, sql, "trainer")
    if sys.argv[2:] == ["ru5"]:
        # Both scans have now been checked out. The browser signs out account two.
        check_member_home("Completed")
    call(c,"invite",403,domain="admin.localhost",branch=branch,email=emails[1],role="manager")
    call(c,"members",403,domain="admin.localhost",branch=branch,command=lookup)
    call(a,"session",403,domain="admin.localhost",extra_headers={"Cookie":"gymos="+a.cookies.get("gymos")})
    sql(f"update gymos.saas_subscriptions set status='expired' where tenant_id='{tenant}'")
    for action,cmd in [("members",lookup),("finance",{"op":"list"}),("contracts",{"op":"list"}),
                       ("attendance",{"op":"list"}),("leads",{"op":"list"}),("website",{"op":"read"})]:
        call(a,action,403,branch=branch,command=cmd)
    call(one,"portal",403)
    call(a,"reports",403,branch=branch)
    call(a,"dashboard",403,view="owner",branch=branch)
    assert call(a,"subscription",branch=branch,command={"op":"read"})["cap"]==0
    with subprocess.Popen(["node","scripts/check_revocation.mjs"],stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE,text=True) as browser:
        print(json.dumps([port,c.cookies.get("gymos")]),file=browser.stdin,flush=True)
        assert browser.stdout.readline().strip()=="ready"
        sql(f"delete from gymos.platform_admins where profile_id='{admin}'")
        print("revoked",file=browser.stdin,flush=True)
        assert browser.wait(timeout=30)==0
    print("Live Overview cleared on refresh after database grant revocation",flush=True)
    check_platform_shell(False)
    print("Platform MFA, support, revocation, entitlement and recovery controls passed")
finally:
    # Only UUIDs created for this run, never truncate shared tables.
    for uid in ids:
        sql(f"""begin; set local search_path=gymos,pg_catalog;
         delete from email_attempts where job in (select id from email_outbox where tenant_id='{tenant}');
         delete from email_outbox where tenant_id='{tenant}';
         delete from email_schedule_consents where tenant_id='{tenant}';
         delete from email_reply_addresses where tenant_id='{tenant}';
         delete from trainer_notes where tenant_id='{tenant}';
         delete from fitness_entries where tenant_id='{tenant}';
         delete from workout_items where tenant_id='{tenant}';
         delete from exercises where tenant_id='{tenant}';
         delete from fitness_plans where tenant_id='{tenant}';
         delete from trainer_assignments where tenant_id='{tenant}';
         delete from attendance_logs where tenant_id='{tenant}';
         delete from checkin_tokens where tenant_id='{tenant}';
         delete from attendance_devices where tenant_id='{tenant}';
         delete from finance_commands where tenant_id='{tenant}';
         delete from expenses where tenant_id='{tenant}';
         delete from expense_categories where tenant_id='{tenant}';
         delete from invoice_credit where tenant_id='{tenant}';
         delete from financial_adjustments where tenant_id='{tenant}';
         delete from refunds where tenant_id='{tenant}';
         delete from payment_allocations where tenant_id='{tenant}';
         delete from payments where tenant_id='{tenant}';
         delete from invoice_items where tenant_id='{tenant}';
         delete from invoices where tenant_id='{tenant}';
         delete from membership_freezes where tenant_id='{tenant}';
         delete from membership_history where tenant_id='{tenant}';
         delete from membership_freezes where tenant_id='{tenant}';
         delete from memberships where tenant_id='{tenant}';
         delete from membership_plans where tenant_id='{tenant}';
         delete from member_previews where tenant_id='{tenant}';
         delete from invitations where tenant_id='{tenant}';
         delete from members where tenant_id='{tenant}';
         delete from leads where tenant_id='{tenant}';
         delete from support_messages where tenant_id='{tenant}';
         delete from support_tickets where tenant_id='{tenant}';
         delete from audit_logs where tenant_id='{tenant}';
         delete from branch_grants where tenant_id='{tenant}';
         delete from tenant_users where tenant_id='{tenant}';
         delete from tenant_domains where tenant_id='{tenant}';
         delete from branches where tenant_id='{tenant}';
         delete from saas_subscriptions where tenant_id='{tenant}';
         delete from tenants where id='{tenant}';
         delete from platform_audit where actor='{uid}';
         delete from platform_admins where profile_id='{uid}';
         delete from profiles where id='{uid}';
         commit;""")
        requests.delete(url+"/"+uid,headers=headers,timeout=8).raise_for_status()
