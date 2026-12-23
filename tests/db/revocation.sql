\set ON_ERROR_STOP on
begin;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
set local gymos.host='manager-check.localhost';
set local gymos.actor='c7253415-b8ef-4eee-b615-b7284cd8c065';
set local gymos.aal='aal2';
insert into auth.users(id,email,email_confirmed_at) values(actor(),'manager-check@example.invalid',now());
insert into profiles(id) values(actor());
insert into tenants(slug) values('manager-check');
insert into tenant_domains(tenant_id,normalized_host,verified)
 select id,'manager-check.localhost',true from tenants where slug='manager-check';
insert into branches(tenant_id,code) values(scope(),'desk');
insert into saas_subscriptions(tenant_id,plan_id)
 select scope(),id from saas_plans where code='starter' and available;
insert into tenant_users(tenant_id,profile_id,role_id)
 select scope(),actor(),id from roles where code in ('manager','trainer');
insert into branch_grants(tenant_id,grant_id,branch_id)
 select scope(),u.id,b.id from tenant_users u join branches b using(tenant_id) where u.tenant_id=scope();
insert into members(tenant_id,branch_id,member_no,name,normalized_phone)
 select scope(),id,'M1','Test Member','+919000000011' from branches where tenant_id=scope();
select set_config('gymos.fixture_branch',id::text,true) from branches where tenant_id=scope();
set local role gymos_runtime;
do $$ declare b uuid:=current_setting('gymos.fixture_branch')::uuid;
begin
 assert directory_access(b);
 assert (select count(*) from members)=1;
 assert not allowed(b,'data.export');
 assert not allowed(b,'subscription.manage');
 assert allowed(b,'fitness.coach');
end $$;
reset role;
update tenant_users set active=false where tenant_id=scope() and role_id=(select id from roles where code='manager');
set local role gymos_runtime;
do $$ declare b uuid:=current_setting('gymos.fixture_branch')::uuid;
begin
 assert allowed(b,'fitness.coach') and not allowed(b,'staff.read');
 assert not exists(select from members);
 assert (select count(*) from branches)=1;
 begin perform fitness_command(b,'{"op":"roster"}'); assert false; exception when insufficient_privilege then null; end;
 begin perform directory_info(b); assert false; exception when insufficient_privilege then null; end;
 begin perform attendance_command(b,'{"op":"list"}','local',null); assert false;
 exception when insufficient_privilege then null; end;
end $$;
rollback;
