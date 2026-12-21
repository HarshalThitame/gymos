"""Local-only synthetic review accounts. No external messages or provider calls."""
import base64
import hashlib
import hmac
import json
import os
from pathlib import Path
import secrets
import struct
import subprocess
import sys
import time
from uuid import UUID

import requests
from local_auth import settings, sql

store = Path(".env.gymos-demo.local")
gyms = [
    ("demo-pulse", "Pulse Fitness", "Pune", "starter", 40, 99000),
    ("demo-forge", "Forge Strength", "Nashik", "growth", 50, 129900),
    ("demo-peak", "Peak Athletics", "Mumbai", "professional", 60, 159900),
]


def save(data):
    with os.fdopen(os.open(store, os.O_CREAT | os.O_WRONLY | os.O_TRUNC, 0o600), "w") as f:
        json.dump(data, f, indent=2)


def seed():
    cfg = settings()
    if cfg["API_URL"] != "http://127.0.0.1:55321":
        raise SystemExit("Local Supabase required")
    data = json.loads(store.read_text()) if store.exists() else {}
    existing = int(sql("select count(*) from gymos.tenants where slug in ('demo-pulse','demo-forge','demo-peak')"))
    if existing:
        if existing == 3 and data.get("seeded"):
            print("Existing local demo preserved.")
            return
        raise SystemExit("Name collision. No demo records changed.")
    if data.get("seeded"):
        raise SystemExit("Local database differs from demo manifest.")
    key = cfg["SERVICE_ROLE_KEY"]
    for name in ["pulse", "forge", "peak", "member", "admin"]:
        if name not in data:
            data[name] = dict(email=f"review-{name}-{secrets.token_hex(4)}@example.invalid",
                              password=secrets.token_urlsafe(21))
            save(data)
        user = data[name]
        if "id" not in user:
            response = requests.post(cfg["API_URL"]+"/auth/v1/admin/users",
                headers={"apikey":key,"Authorization":"Bearer "+key},
                json={**user,"email_confirm":True}, timeout=10,allow_redirects=False)
            response.raise_for_status()
            user["id"] = str(UUID(response.json()["id"]))
            save(data)
    admin = UUID(data["admin"]["id"])
    start = f"""begin;
    create temp table demo_gyms(slug text,title text,city text,tier text,size int,fee int,owner_id uuid,member_id uuid) on commit drop;
    grant select on demo_gyms to gymos_runtime;
    insert into gymos.profiles(id) values('{admin}');
    insert into gymos.platform_admins(profile_id) values('{admin}');
    """
    for slug,title,city,tier,size,fee in gyms:
        owner = UUID(data[slug[5:]]["id"])
        member = "'"+str(UUID(data["member"]["id"]))+"'" if tier=="growth" else "null"
        start += f"insert into demo_gyms values('{slug}','{title}','{city}','{tier}',{size},{fee},'{owner}',{member});\n"
    subprocess.run(["docker","exec","-i","supabase_db_gymos","psql","-U","supabase_admin","-d","postgres","-XqAt","-v","ON_ERROR_STOP=1"],text=True,check=True,input=start+Path("scripts/demo/seed.sql").read_text()+Path("scripts/demo/sites.sql").read_text()+"\ncommit;")
    data["seeded"] = True
    save(data)
    print("Local demo created.")


def code(secret):
    key = base64.b32decode(secret+"="*(-len(secret)%8))
    digest = hmac.new(key,struct.pack(">Q",int(time.time())//30),hashlib.sha1).digest()
    value = struct.unpack_from(">I",digest,digest[-1]&15)[0] & 0x7fffffff
    return f"{value%1000000:06d}"


def access(name, user):
    domain = {"admin":"admin","member":"demo-forge"}.get(name,"demo-"+name)+".localhost"
    origin = "http://"+domain+":3000"
    return origin, user["email"], user["password"], code(user["secret"]) if "secret" in user else ""


def audit(data):
    sessions = {}
    for name in ("forge","member","admin","pulse","peak"):
        user = data[name]
        origin,email,password,_ = access(name,user)
        client = requests.Session()
        def call(action, **fields):
            r = client.post("http://127.0.0.1:3000/api/access",
                headers={"Host":origin[7:],"Origin":origin},
                json=dict(action=action,**fields),timeout=12,allow_redirects=False)
            if r.status_code!=200:
                raise RuntimeError(f"{name} {action} failed ({r.status_code})")
            return r.json()
        state = call("login",email=email,password=password)
        if state["state"]=="mfa":
            if "secret" not in user:
                if state.get("factors"):
                    raise SystemExit("Unknown factor. Keep existing MFA.")
                factor=call("enroll")
                user.update(secret=factor["secret"],factor=factor["factor"])
                save(data)
            if time.time()%30>27:
                time.sleep(31-time.time()%30)
            state=call("verify",factor=user["factor"],code=code(user["secret"]))
        assert state["state"]==("platform" if name=="admin" else "gym")
        sessions[name]=[origin,client.cookies.get("gymos")]
    subprocess.run(["node","scripts/demo/audit.mjs"],input=json.dumps(sessions),text=True,check=True)


if __name__=="__main__":
    command=sys.argv[1] if len(sys.argv)>1 else "help"
    if command=="seed":
        seed()
    elif command=="audit":
        audit(json.loads(store.read_text()))
    elif command=="login":
        if not sys.stdout.isatty():
            raise SystemExit("Display only in a private terminal.")
        data=json.loads(store.read_text())
        for name in ("forge","member","admin","pulse","peak"):
            origin,email,password,otp=access(name,data[name])
            print(name,origin+"/login",email,password,otp)
        print("Codes refresh in",30-int(time.time())%30,"seconds. Run again for new codes.")
    else:
        print("python3 scripts/local_demo.py seed | audit | login")
