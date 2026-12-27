"""SA-8 local platform read and sign-out checks."""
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
try:
    sql(f"begin; insert into gymos.profiles(id) values ('{actor}'); insert into gymos.platform_admins(profile_id) values ('{actor}');commit;")
    if "--sa10-login" in sys.argv:
        subprocess.run(["node","scripts/check_sa10_login.mjs"],input=json.dumps([port,email,password]),text=True,check=True)
        sys.exit(0)
    assert post("login",email=email,password=password)["state"]=="mfa"
    cmd=dict(tab="audit",op="list",page=0)
    mail=dict(audience="platform",command={"op":"read"})
    post("emailCenter",403,**mail)
    post("operations",403,command=cmd)

    factor=post("enroll")
    secret=factor["secret"]
    digest=hmac.new(base64.b32decode(secret+"="*(-len(secret)%8)),struct.pack(">Q",int(time.time())//30),hashlib.sha1).digest()
    offset=digest[-1]&15
    code=(struct.unpack(">I",digest[offset:offset+4])[0]&0x7fffffff)%1000000
    assert post("verify",factor=factor["factor"],code=f"{code:06d}")["state"]=="platform"
    post("operations",400,command={**cmd,"scope":"all"})

    if "--sa10" in sys.argv:
        from sa10_reads import verify
        verify(post, port, session.cookies.get("gymos"))
        sys.exit(0)
    snapshot=post("emailCenter",**mail)
    assert snapshot["history"]==[] and not ({"account","reply"} & snapshot.keys())
    assert snapshot["capacity"]==json.loads(sql("select to_jsonb(c) from gymos.mail_capacity c"))
    for op in ("consent","reply"):
        post("emailCenter",403,audience="platform",command=dict(op=op,enabled=True))
    assert post("operations",command=cmd)["rows"][0]["action"]=="audit.list"
    sql(f"delete from gymos.platform_admins where profile_id='{actor}'")
    post("operations",403,command=cmd)
    post("emailCenter",403,**mail)
    sql(f"insert into gymos.platform_admins(profile_id) values ('{actor}')")
    print("MFA, private field exclusion, SQL capacity parity, write denial and grant revocation passed",flush=True)
    subprocess.run(["node","scripts/check_monitor.mjs"],input=json.dumps([port,session.cookies.get("gymos"),snapshot["capacity"]]),text=True,check=True)
    response=session.post(f"http://127.0.0.1:{port}/api/access",headers={"Host":origin,"Origin":"http://"+origin},json={"action":"session"},timeout=10)
    assert response.status_code in (401,403)
    print("Previous session denied after sign-out")
finally:
    sql(f"begin; delete from gymos.platform_audit where actor='{actor}';delete from gymos.platform_admins where profile_id='{actor}'; delete from gymos.profiles where id='{actor}';commit;")
    requests.delete(root+"/"+actor,headers=headers,timeout=10).raise_for_status()
