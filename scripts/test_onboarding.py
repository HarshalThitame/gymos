"""Run only against local gymos Docker. Use independent database connections for races."""
from concurrent.futures import ThreadPoolExecutor
from secrets import token_hex
from uuid import uuid4
from local_auth import sql
import subprocess

owners = [str(uuid4()), str(uuid4())]
slug = "race-" + token_hex(8)
plan = sql("select id from gymos.saas_plans where code='starter' and available")
ids = ",".join(f"'{uid}'" for uid in owners)


def runtime(uid, command, aal="aal2", host="@accounts"):
    return subprocess.check_output(
        ["docker","exec","-i","supabase_db_gymos","psql","-U","supabase_admin","-d","postgres","-XqAt","-v","ON_ERROR_STOP=1"],
        text=True,input=f"""begin; set local role gymos_runtime;
        set local gymos.actor='{uid}';
        set local gymos.host='{host}';
        set local gymos.aal='{aal}';
        set local plpgsql.check_asserts=on;
        {command}
        commit;""").strip()


def activate(uid):
    return runtime(uid, f"""
        do $$ begin
          perform gymos.owner_setup('activate','{{"plan":"{plan}","revision":1}}','localhost');
        exception when sqlstate 'P0410' then null;
        end $$;
        select gymos.owner_setup('read','{{}}','localhost')->>'step';""")


try:
    for uid in owners:
        sql(f"insert into auth.users(id,email,email_confirmed_at) values('{uid}','{uid}@example.invalid',now());")
        runtime(uid, f"""select gymos.owner_setup('details',
          '{{"revision":0,"slug":"{slug}","name":"Race Test","branch":"Main","address":"Local address"}}','localhost')->>'step';""")
        runtime(uid, f"""do $$ declare resumed jsonb; begin
          resumed:=gymos.owner_setup('read','{{}}','localhost');
          assert resumed->>'step'='plan' and resumed->>'slug'='{slug}' and resumed->>'revision'='1';
          assert jsonb_array_length(resumed->'plans')=3;
          begin
            perform gymos.owner_setup('activate','{{"plan":"{plan}","revision":0}}','localhost');
            assert false,'stale activation accepted';
          exception when sqlstate 'P0409' then null; end;
        end $$;""")
    with ThreadPoolExecutor(max_workers=2) as workers:
        results = list(workers.map(activate, owners))
        assert sorted(results) == ["brand", "plan"], results
        winner = owners[results.index("brand")]
        loser = owners[results.index("plan")]
        assert list(workers.map(activate, [winner, winner])) == ["brand","brand"]
    gym = sql(f"select tenant_id from gymos.owner_signups where profile_id='{winner}'")
    assert runtime(loser, "select gymos.owner_setup('read','{}','localhost') is null;",host=slug+".localhost")=="t"
    runtime(winner, """do $$ begin
      perform gymos.owner_setup('read','{}','localhost');
      assert false, 'AAL1 permitted';
    exception when raise_exception then assert sqlerrm='denied'; end $$;""",aal="aal1")
    sql(f"""set search_path=gymos,pg_catalog;
      do $$ begin
        assert (select count(*) from tenants where slug='{slug}')=1;
        assert (select count(*) from tenant_users where tenant_id='{gym}')=1;
        assert (select count(*) from saas_subscriptions where tenant_id='{gym}')=1;
        assert (select count(*) from audit_logs where tenant_id='{gym}' and action='trial.started')=1;
        assert trial_limit('{gym}','members')=100;
        assert trial_limit('{gym}','unknown')=0;
        begin
          insert into branches(tenant_id,code) values('{gym}','Extra');
          raise exception 'branch limit bypassed';
        exception when sqlstate 'P0422' then null; end;
      end $$;
      update saas_subscriptions set created_at=now()-interval '15 days',trial_end=now()-interval '1 day'
      where tenant_id='{gym}';""")
    runtime(winner, """do $$ declare info jsonb; begin
      info:=gymos.owner_setup('read','{}','localhost');
      assert info->>'step'='expired' and info->>'cap'='0';
      begin
        perform gymos.owner_setup('brand','{"revision":2,"accent":"#ffffff"}','localhost');
        assert false,'expired write accepted';
      exception when raise_exception then assert sqlerrm='expired'; end;
    end $$;""")
    print("Parallel slug collision, duplicate activation, MFA, scope, branch cap and expiry passed")
finally:
    sql(f"""begin; set local search_path=gymos,pg_catalog;
      do $$ declare g uuid; begin
        select tenant_id into g from owner_signups where profile_id in ({ids}) and tenant_id is not null;
        delete from owner_signups where profile_id in ({ids});
        delete from audit_logs where tenant_id=g;
        delete from branch_grants where tenant_id=g;
        delete from tenant_users where tenant_id=g;
        delete from saas_subscriptions where tenant_id=g;
        delete from tenant_domains where tenant_id=g;
        delete from tenant_settings where tenant_id=g;
        delete from branches where tenant_id=g;
        delete from tenants where id=g;
        delete from profiles where id in ({ids});
        delete from auth.users where id in ({ids});
      end $$;commit;""")
