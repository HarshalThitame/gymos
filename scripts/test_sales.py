"""SA-6 local MFA and sales read checks."""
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
import uuid
import requests
from local_auth import settings, sql

port = int(sys.argv[1])
cfg = settings()
if cfg["API_URL"] != "http://127.0.0.1:55321":
    raise SystemExit("Expected loopback Supabase")
root = cfg["API_URL"] + "/auth/v1/admin/users"
headers = {"apikey": cfg["SERVICE_ROLE_KEY"], "Authorization": "Bearer "+cfg["SERVICE_ROLE_KEY"]}
key = secrets.token_hex(4)
email = f"admin-{key}@example.invalid"
password = secrets.token_urlsafe(24)
session = requests.Session()
origin = f"admin.localhost:{port}"

def post(action, expected=200, **values):
    res = session.post(f"http://127.0.0.1:{port}/api/access",
        headers={"Host":origin,"Origin":"http://"+origin},
        json={"action":action, **values},timeout=10,allow_redirects=False)
    assert res.status_code == expected, (action,res.status_code)
    return res.json()

created = requests.post(root,headers=headers,json={"email":email,"password":password,"email_confirm":True},timeout=10)
created.raise_for_status()
actor = str(uuid.UUID(created.json()["id"]))
fixture=str(uuid.uuid4())
slug="sa6-"+key
try:
    sql(f"begin; insert into gymos.profiles(id) values ('{actor}'); insert into gymos.platform_admins(profile_id) values ('{actor}');commit;")
    assert post("login",email=email,password=password)["state"]=="mfa"
    cmd=dict(tab="sales",op="salesQueue",stage="all",search="",page=0,dueOnly=False)
    post("operations",403,command=cmd)

    factor=post("enroll")
    secret=factor["secret"]
    digest=hmac.new(base64.b32decode(secret+"="*(-len(secret)%8)),struct.pack(">Q",int(time.time())//30),hashlib.sha1).digest()
    offset=digest[-1]&15
    code=(struct.unpack(">I",digest[offset:offset+4])[0]&0x7fffffff)%1000000
    assert post("verify",factor=factor["factor"],code=f"{code:06d}")["state"]=="platform"
    post("operations",400,command={**cmd,"scope":"all"})

    sql(f"""begin;
        insert into gymos.tenants(id,slug) values('{fixture}','{slug}');
        insert into gymos.saas_subscriptions(id,tenant_id,plan_id)
          select '{fixture}','{fixture}',id from gymos.saas_plans where available and code='starter';
        insert into gymos.sales_leads(id,gym,city,source,contact,stage,followup_at)
          values('{fixture}','Studio One','Pune','{slug}','+919111000003','demo',now()-interval '1 hour');
        commit;""")
    link=dict(op="linkTrial",tab="sales",id=fixture,revision=1,subscription=fixture,
              outcome="Stale trial",due="2035-12-01T05:00:00Z")
    # Hold a real concurrent suspension until PostgreSQL confirms the writer is waiting.
    with ThreadPoolExecutor(max_workers=1) as pool, subprocess.Popen(
        ["docker","exec","-i","supabase_db_gymos","psql","-XqAt","-U","postgres","-v","ON_ERROR_STOP=1"],
        stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,
    ) as locker:
        print(f"begin; update gymos.tenants set active=false where id='{fixture}'; select pg_backend_pid();",
              file=locker.stdin,flush=True)
        pid=int(locker.stdout.readline())
        pending=pool.submit(post,"operations",409,command=link)
        try:
            for _ in range(15):
                if sql(f"select exists(select from pg_stat_activity where {pid}=any(pg_blocking_pids(pid)))")=="t":
                    break
                time.sleep(.05)
            else:
                raise AssertionError("linkTrial did not wait for suspension")
        finally:
            print("commit;",file=locker.stdin,flush=True)
        pending.result(timeout=10)
    sql(f"""begin; update gymos.tenants set active=true where id='{fixture}';
        update gymos.saas_subscriptions set created_at=now()-interval '2 days',
          trial_end=now()-interval '1 day' where id='{fixture}';commit;""")
    post("operations",409,command=link)
    assert sql(f"select revision=1 and subscription_id is null from gymos.sales_leads where id='{fixture}'")=="t"
    assert sql(f"select count(*) from gymos.sales_activities where lead='{fixture}'")=="0"
    assert sql(f"select count(*) from gymos.platform_audit where actor='{actor}' and action='sales.linkTrial'")=="0"
    sql(f"update gymos.saas_subscriptions set trial_end=now()+interval '1 day' where id='{fixture}'")
    print("Concurrent suspension blocked writer, then HTTP 409. Expired trial HTTP 409. No attribution, revision, activity or link audit side effects.")
    subprocess.run(["node","scripts/check_sales.mjs"],input=json.dumps([port,session.cookies.get("gymos"),slug]),text=True,check=True)
    assert sql(f"select count(*) from gymos.sales_leads where source='{slug}-new' and gym='Review {slug}' and stage='lost' and revision=4 and followup_at is null")=="1"
    row=post("operations",command={**cmd,"search":slug})["rows"][0]
    assert row["subscription_id"]==fixture and row["stage"]=="trial" and row["history"][0]["outcome"]=="Trial confirmed"
    post("operations",400,command=dict(op="advance",tab="sales",id=fixture,revision=2,stage="paid",outcome="Denied",due=None))
    sql(f"delete from gymos.platform_admins where profile_id='{actor}'")
    post("operations",403,command=cmd)
    print("Pre-MFA, invalid scope and revoked sales denied. Trial link persisted. Manual paid denied.")
finally:
    sql(f"""begin;
        delete from gymos.sales_activities where lead in (select id from gymos.sales_leads where source='{slug}-new' and gym='Review {slug}');
        delete from gymos.sales_leads where source='{slug}-new' and gym='Review {slug}';
        delete from gymos.sales_activities where lead='{fixture}';
        delete from gymos.sales_leads where id='{fixture}';
        delete from gymos.saas_subscriptions where id='{fixture}';
        delete from gymos.tenants where id='{fixture}';
        commit;""")
    sql(f"begin; delete from gymos.platform_audit where actor='{actor}';delete from gymos.platform_admins where profile_id='{actor}'; delete from gymos.profiles where id='{actor}';commit;")
    requests.delete(root+"/"+actor,headers=headers,timeout=10).raise_for_status()
