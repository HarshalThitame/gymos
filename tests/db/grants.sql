\set ON_ERROR_STOP on
begin;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
do $$
declare r text; rel record; actual text[]; expected text[];
begin
 assert (select count(*) from pg_tables where schemaname='gymos')=77;
 assert not exists(select from pg_tables where schemaname='gymos' and not rowsecurity);
 assert not exists(select from pg_proc where pronamespace='gymos'::regnamespace and proname in ('actor','scope','elevated','allowed','term_end') and not coalesce('search_path=pg_catalog, pg_temp'=any(proconfig),false));
 assert not exists(select from pg_proc where pronamespace='gymos'::regnamespace and prosecdef
  and not coalesce('search_path=gymos, pg_catalog, pg_temp'=any(proconfig),false));
 assert (select array_agg(p.action) from role_permissions rp join roles x on rp.role_id=x.id join permissions p on rp.permission_id=p.id where x.code='trainer')=array['fitness.coach'];
 foreach r in array array['anon','authenticated','gymos_runtime','gymos_mail','gymos_receipts','gymos_billing','gymos_monitor'] loop
  assert not (select rolsuper or rolbypassrls or rolcreaterole or rolcreatedb from pg_roles where rolname=r),r;
  assert not has_schema_privilege(r,'gymos','create'),r;
  if r in ('anon','authenticated') then assert not has_schema_privilege(r,'gymos','usage'),r; end if;
  for rel in select oid,relname from pg_class where relnamespace='gymos'::regnamespace and relkind='r' loop
   assert not has_table_privilege(r,rel.oid,'insert,update,delete,truncate,references,trigger'),r||':'||rel.relname;
   assert not has_any_column_privilege(r,rel.oid,'insert,update,references'),r||':'||rel.relname;
   assert has_any_column_privilege(r,rel.oid,'select') =
    (r='gymos_runtime' and rel.relname in ('profiles','tenants','branches','members')),r||':'||rel.relname;
  end loop;
  select array_agg(proname::text order by proname::text collate "C") into actual from pg_proc
   where pronamespace='gymos'::regnamespace and has_function_privilege(r,oid,'execute');
  expected:=case r
    when 'gymos_receipts' then array['receipt_limit','receive_email']
    when 'gymos_mail' then string_to_array('claim_renewal consume_mail_tick email_brand email_claim email_finish email_prepare finish_renewal mail_begin mail_completed mail_end prepare_renewal queue_renewals queue_scheduled_email',' ')
    when 'gymos_billing' then array['billing_completed','billing_post','billing_work','reconcile_settlement']
    when 'gymos_monitor' then array['monitor_ack','monitor_tick']
    when 'gymos_runtime' then string_to_array('accept_invite access_info actor allowed attendance_command billing_receive bind_session branch_report contract_command dashboard desk_admin directory_access directory_change directory_info elevated email_center end_session finance_command fitness_command grants_for_actor invite_member issue_invite lead_access lead_command member_portal member_preview operations owner_directory owner_setup platform_gyms platform_records platform_sales platform_subscriptions portal_branch preview_gym_host public_catalog published_site reminder_preference request_demo resolve_host scope subscription_command throttle website_access website_command website_enquire',' ')
    else null end;
  assert actual is not distinct from expected,r||' function inventory';
 end loop;
end $$;
rollback;
