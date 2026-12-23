"""Shared disposable gym and restricted role for local desk tests."""
import json


from secrets import token_hex
from uuid import uuid4
import local_auth
from local_auth import sql
import subprocess

actor, gym, branch, other, second = [str(uuid4()) for _ in range(5)]
suffix = token_hex(6)
host = f"members-{suffix}.localhost"


def runtime(command):
    return subprocess.check_output(
        ["docker","exec","-i",local_auth.DATABASE_CONTAINER,"psql","-U","supabase_admin","-d","postgres","-XqAt","-v","ON_ERROR_STOP=1"],
        text=True,input=f"""begin;
        set local role gymos_runtime; set local search_path=gymos,pg_catalog;
        set local gymos.actor='{actor}'; set local gymos.host='{host}';
        set local gymos.aal='aal2'; set local plpgsql.check_asserts=on;
        {command}
        commit;""").strip()



def command(op, **fields):
    payload = json.dumps(dict(op=op, **fields))
    return json.loads(runtime(f"select contract_command('{branch}','{payload}');"))


def rejected(query, code="P0409"):
    runtime(f"""do $$ begin
      perform {query};
      raise exception 'Unexpected success';
      exception when sqlstate '{code}' then null; end $$;""")


def admin(statement):
    return sql(f"""begin; set local search_path=gymos,pg_catalog;
        set local gymos.actor='{actor}'; set local gymos.host='{host}';
        set local gymos.aal='aal2'; {statement} commit;""")


def view():
    return command("list", number="1")


def setup():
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

def cleanup():
    sql(f"""begin; set local search_path=gymos,pg_catalog;
        delete from email_attempts where job in (select id from email_outbox where tenant_id='{gym}');
        delete from email_outbox where tenant_id='{gym}';
        delete from leads where tenant_id='{gym}';
        delete from attendance_logs where tenant_id='{gym}';
        delete from checkin_tokens where tenant_id='{gym}';
        delete from attendance_devices where tenant_id='{gym}';
        delete from finance_commands where tenant_id='{gym}';
        delete from expenses where tenant_id='{gym}';
        delete from expense_categories where tenant_id='{gym}';
        delete from invoice_credit where tenant_id='{gym}';
        delete from financial_adjustments where tenant_id='{gym}';
        delete from refunds where tenant_id='{gym}';
        delete from payment_allocations where tenant_id='{gym}';
        delete from payments where tenant_id='{gym}';
        delete from invoice_items where tenant_id='{gym}';
        delete from invoices where tenant_id='{gym}';
        delete from membership_history where tenant_id='{gym}';
        delete from membership_freezes where tenant_id='{gym}';
        delete from memberships where tenant_id='{gym}';
        delete from membership_plans where tenant_id='{gym}';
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
