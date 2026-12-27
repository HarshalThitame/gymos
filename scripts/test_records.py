"""SA-9 local history and search checks."""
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
slug="sa9-"+key
try:
    sql(f"begin; insert into gymos.profiles(id) values ('{actor}'); insert into gymos.platform_admins(profile_id) values ('{actor}');commit;")
    assert post("login",email=email,password=password)["state"]=="mfa"
    cmd=dict(tab="records",op="ticketSearch",page=0,search="",status="all")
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
        insert into gymos.tenant_users(id,tenant_id,profile_id,role_id)
          select '{fixture}','{fixture}','{actor}',id from gymos.roles where code='owner';
        insert into gymos.support_tickets(id,tenant_id,opened_by,subject)
          values('{fixture}','{fixture}','{fixture}','Morning class schedule');
        insert into gymos.support_messages(tenant_id,ticket,sender,staff,body,sent_at)
          select '{fixture}','{fixture}','{actor}',false,'Class schedule update '||i,now()-i*interval '1 hour' from generate_series(1,36)i;
        insert into gymos.sales_leads(id,gym,city,source,contact,stage,followup_at)
          values('{fixture}','Studio North','Pune','{slug}','+919111000003','demo',now()-interval '1 hour');
        insert into gymos.sales_activities(lead,operator,stage,outcome,occurred_at)
          select '{fixture}','{actor}','demo','Session review '||i,now()-i*interval '1 hour' from generate_series(1,36)i;
        insert into gymos.platform_audit(actor,target,action,reason,created_at)
          select '{actor}','{fixture}',case when i%2=0 then 'tenants.restore' else 'tenants.suspend' end,'Access review '||i,now()-i*interval '1 hour' from generate_series(1,36)i;
        commit;""")
    for kind in ("gym","lead","ticket"):
        query=dict(op="history",tab="records",kind=kind,id=fixture,before=None)
        rows=post("operations",command=query)["rows"]
        assert len(rows)==21
        query["before"]={k:rows[19][k] for k in ("at","id")}
        older=post("operations",command=query)["rows"]
        assert len(older)==16 and rows[20]==older[0]
        assert len({r["id"] for r in rows[:20]+older})==36
    print("Three 36-row histories passed lookahead and uniqueness checks",flush=True)
    subprocess.run(["node","scripts/check_records.mjs"],input=json.dumps([port,session.cookies.get("gymos"),fixture,slug,actor]),text=True,check=True)
    sql(f"delete from gymos.platform_admins where profile_id='{actor}'")
    post("operations",403,command=cmd)
    print("Pre-MFA and revoked access denied. Record reads passed.")
finally:
    sql(f"""begin;
        delete from gymos.email_attempts where job in (select id from gymos.email_outbox where tenant_id='{fixture}');
        delete from gymos.email_outbox where tenant_id='{fixture}';
        delete from gymos.sales_activities where lead='{fixture}';
        delete from gymos.sales_leads where id='{fixture}';
        delete from gymos.support_messages where tenant_id='{fixture}';
        delete from gymos.support_tickets where tenant_id='{fixture}';
        delete from gymos.tenant_users where tenant_id='{fixture}';
        delete from gymos.tenants where id='{fixture}';
        commit;""")
    sql(f"begin; delete from gymos.platform_audit where actor='{actor}';delete from gymos.platform_admins where profile_id='{actor}'; delete from gymos.profiles where id='{actor}';commit;")
    requests.delete(root+"/"+actor,headers=headers,timeout=10).raise_for_status()
