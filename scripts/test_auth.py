"""Loopback only. Requires a running local build and synthetic Supabase stack."""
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

port = int(sys.argv[1]) if len(sys.argv)>1 else 3421
cfg = settings()
if cfg["API_URL"] != "http://127.0.0.1:55321":
    raise SystemExit("Expected local Auth")
suffix = secrets.token_hex(5)
host = "test-" + suffix + ".localhost"
password = secrets.token_urlsafe(24)
headers = {"apikey":cfg["SERVICE_ROLE_KEY"],"Authorization":"Bearer "+cfg["SERVICE_ROLE_KEY"]}
ids = []
emails = [role+"-"+suffix+"@example.org" for role in ["owner","guest","platform"]]
tenant, branch = str(uuid.uuid4()),str(uuid.uuid4())
url = cfg["API_URL"] + "/auth/v1/admin/users"

def call(session,action,expected=200,domain=host,**kwargs):
    authority = domain+":"+str(port)
    result = session.post("http://127.0.0.1:"+str(port)+"/api/access",
        headers={"Host":authority,"Origin":"http://"+authority},
        json={"action":action,**kwargs},timeout=12,allow_redirects=False)
    if result.status_code!=expected:
        raise RuntimeError(f"{action}: expected {expected}, received {result.status_code}")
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

try:
    for email in emails:
        result=requests.post(url,headers=headers,json={"email":email,"password":password,"email_confirm":True},timeout=8)
        result.raise_for_status()
        ids.append(str(uuid.UUID(result.json()["id"])))
    owner,guest,admin=ids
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
    assert confirm(a,first)["grants"][0]["invite"]
    print("Owner MFA and verified host passed",flush=True)
    backup=call(a,"enroll")
    assert confirm(a,backup)["state"]=="gym"
    call(a,"logout")
    call(a,"session",401)
    assert backup["factor"] in login(a,0)["factors"]
    # Authenticator codes must not be reused in the same window.
    time.sleep(31-time.time()%30)
    assert confirm(a,backup)["state"]=="gym"
    print("Backup authenticator recovery passed",flush=True)
    subprocess.run(["node","scripts/check_members.mjs"],input=json.dumps([port,host,a.cookies.get("gymos")]),text=True,check=True)
    invite=call(a,"invite",branch=branch,email=emails[1],role="reception")
    assert login(b,1)["state"]=="unassigned"
    call(a,"accept",403,token=invite["secret"])
    assert call(b,"accept",token=invite["secret"])["grants"][0]["role"]=="reception"
    call(b,"accept",403,token=invite["secret"])
    call(b,"members",403,branch=branch,command={"op":"export","format":"csv","status":"all","query":""})
    call(b,"invite",403,email=emails[0],role="manager",branch=branch)
    sql(f"update gymos.tenant_users set active=false where profile_id='{guest}';")
    assert call(b,"session")["state"]=="unassigned"
    print("Invitation binding, replay, escalation and live revocation passed",flush=True)
    assert login(c,2,"admin.localhost")["state"]=="mfa"
    assert confirm(c,call(c,"enroll",domain="admin.localhost"),"admin.localhost")["state"]=="platform"
    assert login(requests.Session(),2)["state"]=="mfa"
    assert sql(f"select count(*) from gymos.audit_logs where tenant_id='{tenant}' and action like 'invite.%';")=="2"
    print("Platform MFA and audit passed")
finally:
    # Only UUIDs created for this run, never truncate shared tables.
    for uid in ids:
        sql(f"""begin; set local search_path=gymos,pg_catalog;
         delete from member_previews where tenant_id='{tenant}';
         delete from members where tenant_id='{tenant}';
         delete from audit_logs where tenant_id='{tenant}';
         delete from invitations where tenant_id='{tenant}';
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
