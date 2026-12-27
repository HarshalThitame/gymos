"""Publish only in a fresh ephemeral PG container using a disposable MFA session."""
import json
import os
import secrets
import subprocess
import time
import requests
from local_auth import sql


def publish(actor, token):
    image = subprocess.check_output(["docker","inspect","-f","{{.Image}}","supabase_db_gymos"],text=True).strip()
    db = subprocess.check_output([
        "docker","run","--rm","-d","--user","postgres","--tmpfs","/work:rw,size=480m,mode=1777",
        "--workdir","/work","-p","127.0.0.1::5432","--entrypoint","sleep",image,"600"
    ],text=True).strip()
    def run(command, data=""):
        return subprocess.check_output(["docker","exec","-i",db,"bash","-ec",
            "export PGHOST=/work PGDATABASE=postgres; "+command],input=data,text=True).strip()
    def query(command):
        return run("psql -XqAt -v ON_ERROR_STOP=1",command)
    server=None
    try:
        with subprocess.Popen(["tar","cf","-","scripts/assurance/bootstrap.sql","supabase/migrations"],stdout=subprocess.PIPE) as tar:
            subprocess.run(["docker","exec","-i",db,"tar","xf","-"],stdin=tar.stdout,check=True)
        run("""
        initdb -D data --auth-local=trust --auth-host=scram-sha-256 --no-sync --locale=C -E UTF8 >/dev/null
        echo 'host postgres gymos_runtime all scram-sha-256' >> data/pg_hba.conf
        pg_ctl -D data -l server.log -o "-k /work -h 0.0.0.0" -w start
        for f in scripts/assurance/bootstrap.sql supabase/migrations/*.sql; do
          psql -XqAt -v ON_ERROR_STOP=1 -1 -f "$f"
        done
        """)
        password=secrets.token_hex(24)
        binding=sql(f"""select json_build_array(s.id,h.cookie_digest) from auth.sessions s
            join gymos.session_hosts h on h.id=s.id where s.user_id='{actor}' and h.host='@platform'""")
        sid,digest=json.loads(binding)
        query(f"""
        alter role gymos_runtime password '{password}';
        insert into auth.users(id,email,email_confirmed_at) values('{actor}','fixture@example.invalid',now());
        insert into auth.sessions(id,user_id) values('{sid}','{actor}');
        insert into gymos.session_hosts(id,host,cookie_digest) values('{sid}','@platform','{digest}');
        insert into gymos.profiles(id) values('{actor}');
        insert into gymos.platform_admins(profile_id) values('{actor}');
        """)
        port=int(subprocess.check_output(["docker","port",db,"5432/tcp"],text=True).strip().split(":")[-1])
        plan=json.loads(query("select json_build_array(id,monthly_paise,version) from gymos.saas_plans where code='growth' and available"))
        assert sql(f"select count(*) from gymos.saas_plans where id='{plan[0]}'")=="0"
        env=dict(os.environ,GYMOS_RUNTIME_URL=f"postgres://gymos_runtime:{password}@127.0.0.1:{port}/postgres")
        server=subprocess.Popen(["node_modules/.bin/next","start","-H","127.0.0.1","-p","3459"],env=env,stdout=subprocess.DEVNULL)
        for _ in range(60):
            assert server.poll() is None
            try:
                if requests.get("http://127.0.0.1:3459/admin",headers={"Host":"admin.localhost:3459"},timeout=3).status_code==200:
                    break
            except requests.ConnectionError:
                pass
            time.sleep(.3)
        else:
            raise RuntimeError("Isolated application unavailable")
        subprocess.run(["node","scripts/check_sa10_publish.mjs"],input=json.dumps([token,*plan]),text=True,check=True)
        assert query(f"""select count(*) from gymos.saas_plans where code='growth' and available and
            version={plan[2]+1} and monthly_paise={plan[1]+1}""")=="1"
        assert query(f"select count(*) from gymos.saas_plans where id='{plan[0]}' and not available")=="1"
        assert query(f"select count(*) from gymos.platform_audit where actor='{actor}' and action='catalog.revise' and reason='Isolated SA10 review'")=="1"
        print("Isolated production server and migrated PostgreSQL: version increment, one paisa, retirement and single audit verified")
    finally:
        if server:
            server.terminate()
            server.wait(timeout=15)
        subprocess.run(["docker","stop","-t","1",db],stdout=subprocess.DEVNULL,check=True)
