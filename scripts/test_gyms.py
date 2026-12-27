"""Local SA-4 only. Disposable Auth identity and isolated directory records."""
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
owner = str(uuid.uuid4())
prefix = f"sa4-{key}-"
gym = str(uuid.uuid4())
ids = [gym]+[str(uuid.uuid4()) for _ in range(22)]
scope = ",".join("'"+i+"'" for i in ids)
names = ["Peak Strength","Pulse Fitness","Northstar Athletics","Harbour Gym","Summit Training","Forge Studio","Westside Fitness","East End Strength","Atlas Fitness","City Sports Club","Rise Training","Apex Studio","Motion Fitness","Lakeside Gym","Cornerstone Athletics","Core Club","Pioneer Sports","Victory Fitness","Terrain Fitness","Rhythm Studio","Central Barbell","Valley Fitness","Horizon Strength"]
rows = ",".join(f"('{i}','{prefix}{n:02}',{n not in (4,8)},now()-interval '{n} minutes')" for n,i in enumerate(ids,1))
brands = ",".join(f"('{i}','{name}')" for i,name in zip(ids,names))
def billing():
    return sql(f"""select to_jsonb(s),to_jsonb(b) from gymos.saas_subscriptions s
         join gymos.billing_intents b using(tenant_id) where s.tenant_id='{gym}'""")
try:
    sql(f"""begin;set local search_path=gymos,pg_catalog;
      insert into auth.users(id,email,email_confirmed_at) values('{owner}','owner-{key}@example.invalid',now());
      insert into profiles(id) values('{actor}'),('{owner}');
      insert into platform_admins(profile_id) values('{actor}');
      insert into tenants(id,slug,active,created_at) values {rows};
      insert into tenant_settings(tenant_id,display_name) values {brands};
      insert into branches(tenant_id,code) values('{gym}','HQ');
      insert into tenant_users(tenant_id,profile_id,role_id) select '{gym}','{owner}',id from roles where code='owner';
      insert into saas_subscriptions(tenant_id,plan_id,status,paid_until)
       select t.id,p.id,case when t.id='{gym}' then 'active' else 'trialing' end,
        case when t.id='{gym}' then now()+interval '30 days' end
       from tenants t join saas_plans p on p.available and p.code=case when t.id='{gym}' then 'growth' else 'starter' end
       where t.id in ({scope}) and t.id<>'{ids[2]}';
      insert into billing_intents(tenant_id,owner_id,plan_id,cycle,amount,state,account,provider_plan)
       select '{gym}','{owner}',plan_id,'monthly',79900,'running','fixture','fixture' from saas_subscriptions where tenant_id='{gym}';
      commit;""")
    assert post("login",email=email,password=password)["state"]=="mfa"
    cmd=dict(tab="gyms",op="gymDetail",id=gym)
    post("operations",403,command=cmd)
    factor=post("enroll")
    secret=factor["secret"]
    digest=hmac.new(base64.b32decode(secret+"="*(-len(secret)%8)),struct.pack(">Q",int(time.time())//30),hashlib.sha1).digest()
    offset=digest[-1]&15
    code=(struct.unpack(">I",digest[offset:offset+4])[0]&0x7fffffff)%1000000
    assert post("verify",factor=factor["factor"],code=f"{code:06d}")["state"]=="platform"
    post("operations",400,command={**cmd,"scope":"all"})
    before=billing()
    assert before
    with subprocess.Popen(["node","scripts/check_gyms.mjs"],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as browser:
        print(json.dumps([port,session.cookies.get("gymos"),prefix,gym]),file=browser.stdin,flush=True)
        for line in browser.stdout:
            print(line.strip(),flush=True)
            if line.strip()=="suspended":
                assert billing()==before and sql(f"select active from gymos.tenants where id='{gym}'")=="f"
                print("Running mandate and subscription unchanged during suspension",flush=True)
                print("ok",file=browser.stdin,flush=True)
            if line.strip()=="revoke":
                assert billing()==before and sql(f"select active from gymos.tenants where id='{gym}'")=="t"
                assert sql(f"select string_agg(action,',' order by created_at) from gymos.platform_audit where actor='{actor}' and target='{gym}' and action like 'tenants.%'")=="tenants.suspend,tenants.restore"
                sql(f"delete from gymos.platform_admins where profile_id='{actor}'")
                print("revoked",file=browser.stdin,flush=True)
        assert browser.wait(timeout=30)==0
    post("operations",403,command=cmd)
    print("Pre-MFA, malformed request and revoked detail denied. Exactly one suspension and one restoration.")
finally:
    sql(f"""begin;set local search_path=gymos,pg_catalog;
      delete from platform_audit where actor='{actor}';
      delete from platform_admins where profile_id='{actor}';
      delete from billing_intents where tenant_id='{gym}';
      delete from saas_subscriptions where tenant_id in ({scope});
      delete from branches where tenant_id='{gym}';
      delete from tenant_users where tenant_id='{gym}';
      delete from tenant_settings where tenant_id in ({scope});
      delete from tenants where id in ({scope});
      delete from profiles where id in ('{owner}','{actor}');
      delete from auth.users where id='{owner}';
      commit;""")
    requests.delete(root+"/"+actor,headers=headers,timeout=10).raise_for_status()
    print("Disposable identities and 23 directory records removed.")
