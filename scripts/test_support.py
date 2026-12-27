"""SA-7 local MFA and support inbox checks."""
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
slug="sa7-"+key
try:
    sql(f"begin; insert into gymos.profiles(id) values ('{actor}'); insert into gymos.platform_admins(profile_id) values ('{actor}');commit;")
    assert post("login",email=email,password=password)["state"]=="mfa"
    cmd=dict(tab="support",op="list",page=0)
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
        insert into gymos.support_messages(tenant_id,ticket,sender,staff,body)
          values('{fixture}','{fixture}','{actor}',false,'Can you help us update the morning class time?');
        commit;""")
    subprocess.run(["node","scripts/check_support.mjs"],input=json.dumps([port,session.cookies.get("gymos"),fixture]),text=True,check=True)
    assert sql(f"select closed and revision=3 from gymos.support_tickets where id='{fixture}'")=="t"
    post("operations",409,command=dict(op="reply",tab="support",id=fixture,revision=3,body="After closure"))
    post("operations",409,command=dict(op="close",tab="support",id=fixture,revision=3))
    sql(f"delete from gymos.platform_admins where profile_id='{actor}'")
    post("operations",403,command=cmd)
    print("Pre-MFA and revoked access denied. Closed reply and repeated closure returned 409.")
finally:
    sql(f"""begin;
        delete from gymos.email_attempts where job in (select id from gymos.email_outbox where tenant_id='{fixture}');
        delete from gymos.email_outbox where tenant_id='{fixture}';
        delete from gymos.support_messages where tenant_id='{fixture}';
        delete from gymos.support_tickets where tenant_id='{fixture}';
        delete from gymos.tenant_users where tenant_id='{fixture}';
        delete from gymos.tenants where id='{fixture}';
        commit;""")
    sql(f"begin; delete from gymos.platform_audit where actor='{actor}';delete from gymos.platform_admins where profile_id='{actor}'; delete from gymos.profiles where id='{actor}';commit;")
    requests.delete(root+"/"+actor,headers=headers,timeout=10).raise_for_status()
