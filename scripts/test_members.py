"""Disposable local quota and role tests using separate runtime connections."""
from concurrent.futures import ThreadPoolExecutor
from secrets import token_hex
from uuid import uuid4
from local_auth import sql
import subprocess

actor, gym, branch, other, second = [str(uuid4()) for _ in range(5)]
suffix = token_hex(6)
host = f"members-{suffix}.localhost"


def runtime(command):
    return subprocess.check_output(
        ["docker","exec","-i","supabase_db_gymos","psql","-U","supabase_admin","-d","postgres","-XqAt","-v","ON_ERROR_STOP=1"],
        text=True,input=f"""begin;
        set local role gymos_runtime; set local search_path=gymos,pg_catalog;
        set local gymos.actor='{actor}'; set local gymos.host='{host}';
        set local gymos.aal='aal2'; set local plpgsql.check_asserts=on;
        {command}
        commit;""").strip()


def create(number):
    return runtime(f"""select directory_change('{branch}','create',
      '[{{"member_no":"{number}","name":"Test Name","phone":"+919000000001","status":"active"}}]',true) ? 'saved';""")


try:
    sql(f"""begin; set local search_path=gymos,pg_catalog;
      insert into auth.users(id,email,email_confirmed_at) values('{actor}','{suffix}@example.invalid',now());
      insert into profiles(id) values('{actor}');
      insert into tenants(id,slug) values('{gym}','members-{suffix}'),('{other}','other-{suffix}');
      insert into tenant_domains(tenant_id,normalized_host,verified) values('{gym}','{host}',true);
      insert into branches(id,tenant_id,code) values('{branch}','{gym}','A'),('{second}','{other}','B');
      insert into tenant_users(tenant_id,profile_id,role_id)
        select '{gym}','{actor}',id from roles where code='owner';
      insert into branch_grants(tenant_id,grant_id,branch_id)
        select tenant_id,id,'{branch}' from tenant_users where tenant_id='{gym}';
      insert into saas_subscriptions(tenant_id,plan_id) select '{gym}',id from saas_plans where code='starter' and available;
      insert into members(tenant_id,branch_id,member_no,name,normalized_phone)
       select '{gym}','{branch}',i::text,'Fixture Name','+919000000001' from generate_series(1,99) i;
      insert into members(tenant_id,branch_id,member_no,name,normalized_phone)
       values('{other}','{second}','1','Private Name','+919000000002');
      commit;""")
    assert runtime("select count(*) from members;")=="99"
    with ThreadPoolExecutor(max_workers=2) as workers:
        assert sorted(workers.map(create,["LAST-A","LAST-B"]))==["f","t"]
    runtime(f"""do $$ declare m members; r jsonb; begin
      perform member_preview('{branch}','one',false);
      begin perform member_preview('{branch}','other',true); assert false;
      exception when sqlstate 'P0409' then null; end;
      perform member_preview('{branch}','one',true);
      begin perform member_preview('{branch}','one',true); assert false;
      exception when sqlstate 'P0409' then null; end;
      assert (select count(*) from members)=100;
      assert not exists(select from members where tenant_id='{other}');
      begin
       perform directory_info('{second}');
       assert false;
      exception when insufficient_privilege then null; end;
      select * into strict m from members where member_no='1';
      r:=directory_change('{branch}','archive',jsonb_build_array(jsonb_build_object('id',m.id,'revision',1)),false);
      assert r ? 'saved';
      begin
       perform directory_change('{branch}','restore',jsonb_build_array(jsonb_build_object('id',m.id,'revision',1)),false);
       assert false;
      exception when sqlstate 'P0409' then null; end;
      r:=directory_change('{branch}','create','[{{"member_no":"NEW","name":"Shared Name","phone":"+919000000001","status":"active"}}]',false);
      assert r->'warnings'='[1]'::jsonb;
      r:=directory_change('{branch}','import','[{{"member_no":"NEW","name":"New Name","phone":"+919000000004","status":"active"}},{{"member_no":"2","name":"Existing Name","phone":"+919000000005","status":"active"}}]',true);
      assert jsonb_array_length(r->'issues')>0 and not exists(select from members where member_no='NEW');
    end $$;""")
    assert create("NEW")=="t"
    assert runtime(f"""select directory_change('{branch}','restore',jsonb_build_array(jsonb_build_object('id',id,'revision',revision)),false) ? 'issues'
        from members where member_no='1';""")=="t"
    sql(f"update gymos.tenant_users set role_id=(select id from gymos.roles where code='reception') where tenant_id='{gym}';")
    runtime(f"""do $$ begin
      assert (select count(*) from members)=101;
      begin perform directory_change('{branch}','export','[]',false); assert false;
      exception when insufficient_privilege then null; end;
      begin perform directory_change('{branch}','import','[]',false); assert false;
      exception when insufficient_privilege then null; end;
    end $$;""")
    sql(f"update gymos.saas_subscriptions set status='expired' where tenant_id='{gym}';")
    assert runtime("select count(*) from members;")=="0"
    print("Quota race, archive, restore cap, atomic rejection, RLS, stale edit, transfer denial and expiry passed")
finally:
    sql(f"""begin; set local search_path=gymos,pg_catalog;
        delete from member_previews where tenant_id='{gym}';
        delete from members where tenant_id in ('{gym}','{other}');
        delete from audit_logs where tenant_id='{gym}';
        delete from branch_grants where tenant_id='{gym}';
        delete from tenant_users where tenant_id='{gym}';
        delete from saas_subscriptions where tenant_id='{gym}';
        delete from tenant_domains where tenant_id='{gym}';
        delete from branches where tenant_id in ('{gym}','{other}');
        delete from tenants where id in ('{gym}','{other}');
        delete from profiles where id='{actor}';
        delete from auth.users where id='{actor}';
        commit;""")
