"""Read-only, small staging logical recovery drill. No credentials or raw rows on disk."""
import base64
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parents[2]
REF = "rvgwcajtzkzjhgdzggum"


def query(work, statement):
    result = subprocess.run(
        ["supabase", "db", "query", "--linked",
         "--workdir", str(work), "-o", "json", "begin read only; set local timezone='UTC'; "
         "set local row_security=off; " + statement + "; commit;"],
        cwd=ROOT, capture_output=True, timeout=120,
        env={**os.environ, "DO_NOT_TRACK": "1"})
    if result.returncode and b"Timeout while shutting down PostHog" not in result.stderr:
        raise RuntimeError("Staging read failed. Raw database output suppressed.")
    parsed = json.loads(result.stdout)
    return parsed if isinstance(parsed, list) else parsed["rows"]


def snapshot(work):
    if (work / "supabase/.temp/project-ref").read_text().strip() != REF:
        raise RuntimeError("Only the GYMOS staging project is supported")
    names = [r["name"] for r in query(work, """
        select tablename as name from pg_tables where schemaname='gymos'
        and rowsecurity and tablename <> 'session_hosts' order by 1""")]
    if len(names) != 76 or any(not re.fullmatch("[a-z][a-z0-9_]*", n) for n in names):
        raise RuntimeError("Review staging inventory before use")
    # A single statement holds one snapshot. Encode JSON text to preserve numeric precision.
    parts = [f"""select '{name}' as name, count(*) as n,
        encode(sha256(convert_to(coalesce(string_agg(d,'' order by d collate "C"),''),'UTF8')),'hex') as digest,
        encode(convert_to(coalesce(jsonb_agg(j),'[]')::text,'UTF8'),'base64') as payload
        from (select to_jsonb(t) j, encode(sha256(convert_to(to_jsonb(t)::text,'UTF8')),'hex') d
        from gymos.{name} t) s""" for name in names]
    rows = query(work, " union all ".join(parts))
    if sorted(r["name"] for r in rows) != names:
        raise RuntimeError("Incomplete snapshot")
    return rows


def restore(rows):
    # Fresh, network-isolated PostgreSQL. Do not run application workers or Auth.
    image = subprocess.check_output(["docker", "inspect", "-f", "{{.Image}}",
                                     "supabase_db_gymos"], text=True).strip()
    migrations = sorted((ROOT / "supabase/migrations").glob("*.sql"))
    if len(migrations) != 38:
        raise RuntimeError("Recheck migration inventory")
    commands = [(ROOT / "scripts/assurance/bootstrap.sql").read_text()]
    commands.extend("begin;\n" + p.read_text() + "\ncommit;" for p in migrations)
    commands.extend(["set timezone='UTC';", "begin;", "set local session_replication_role=replica;",
        "truncate " + ",".join("gymos." + r["name"] for r in rows) + ",gymos.session_hosts;"])
    for row in rows:
        name = row["name"]
        payload = base64.b64encode(base64.b64decode(row["payload"])).decode()
        commands.append(f"""insert into gymos.{name} overriding system value
            select * from jsonb_populate_recordset(null::gymos.{name},
            convert_from(decode('{payload}','base64'),'UTF8')::jsonb);""")
    commands.extend(["insert into auth.users(id) select id from gymos.profiles;",
        "commit;", "set plpgsql.check_asserts=on;", """
        do $$ declare fk record; invalid boolean; begin
          assert not exists(select from gymos.session_hosts);
          assert not exists(select from pg_tables where schemaname='gymos' and not rowsecurity);
          for fk in select c.conrelid::regclass src,c.confrelid::regclass dst,
            string_agg(format('s.%I is not null',a.attname),' and ') required,
            string_agg(format('s.%I=d.%I',a.attname,b.attname),' and ') matches
            from pg_constraint c cross join lateral unnest(c.conkey,c.confkey) keys(x,y)
            join pg_attribute a on a.attrelid=c.conrelid and a.attnum=x
            join pg_attribute b on b.attrelid=c.confrelid and b.attnum=y
            where c.connamespace='gymos'::regnamespace and c.contype='f' group by c.oid
          loop
            execute format('select exists(select from %s s where %s and not exists(select from %s d where %s))',
              fk.src,fk.required,fk.dst,fk.matches) into invalid;
            assert not invalid;
          end loop;
        end $$;
        """, (ROOT / "tests/db/grants.sql").read_text(),
        (ROOT / "scripts/assurance/restore-digests.sql").read_text()])
    run = subprocess.run(["docker","run","--rm","-i","--network","none","--user","postgres",
        "--tmpfs","/work:rw,size=480m,mode=1777","-w","/work","--entrypoint","bash",image,"-ec",
        """export PGHOST=/work PGDATABASE=postgres
        initdb -D data -A trust --no-sync --locale=C -E UTF8 >/dev/null
        pg_ctl -D data -l server.log -o "-k /work -h localhost" -w start >/dev/null
        psql -XqAt -v ON_ERROR_STOP=1"""], input="\n".join(commands), text=True,
        capture_output=True,timeout=180)
    if run.returncode:
        line = re.search(r"ERROR:  ([a-zA-Z ]+)",run.stderr)
        raise RuntimeError("Scratch restore failed: " + (line[1][:70] if line else "check PostgreSQL"))
    if any(f'{r["name"]}|{r["n"]}|{r["digest"]}' not in run.stdout.splitlines() for r in rows):
        raise RuntimeError("Restored count or digest mismatch")


if __name__ == "__main__":
    started = time.monotonic()
    source = snapshot(Path(sys.argv[1]).resolve())
    print("Snapshot complete. Active sessions excluded.", flush=True)
    restore(source)
    print("76 application table digests, counts, foreign keys, grants and RLS matched.",
          "Elapsed seconds", round(time.monotonic() - started, 1))
