\set ON_ERROR_STOP on
begin;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
do $$ begin
 assert not exists(select from pg_tables where schemaname='gymos' and not rowsecurity);
 assert not exists(select from pg_roles where rolname='gymos_runtime' and (rolsuper or rolbypassrls));
 assert not has_schema_privilege('authenticated','gymos','usage');
 assert not has_schema_privilege('anon','gymos','usage');
 assert not has_table_privilege('gymos_runtime','gymos.audit_logs','update,delete,insert');
 assert not has_table_privilege('gymos_runtime','gymos.platform_admins','select,insert,update,delete');
end $$;
insert into auth.users(id,email,email_confirmed_at) values
 ('11111111-1111-4111-8111-111111111111','one@example.invalid',now()),
 ('22222222-2222-4222-8222-222222222222','two@example.invalid',now());
insert into profiles(id) select id from auth.users where email in ('one@example.invalid','two@example.invalid');
insert into platform_admins(profile_id) values('22222222-2222-4222-8222-222222222222');
insert into tenants(slug) values('fixture-a'),('fixture-b');
insert into tenant_domains(tenant_id,normalized_host,verified)
 select id,slug||'.localhost',true from tenants where slug in ('fixture-a','fixture-b');
insert into tenant_domains(tenant_id,normalized_host)
 select id,'pending.localhost' from tenants where slug='fixture-a';
insert into branches(tenant_id,code) select id,slug from tenants where slug in ('fixture-a','fixture-b');
insert into branches(tenant_id,code) select id,'second' from tenants where slug='fixture-a';
insert into tenant_users(tenant_id,profile_id,role_id)
 select t.id,'11111111-1111-4111-8111-111111111111',r.id from tenants t cross join roles r
 where (slug='fixture-a' and code in ('owner','reception')) or (slug='fixture-b' and code='reception');
insert into branch_grants(tenant_id,grant_id,branch_id)
 select u.tenant_id,u.id,b.id from tenant_users u join roles r on r.id=u.role_id join branches b on b.tenant_id=u.tenant_id
 where u.profile_id='11111111-1111-4111-8111-111111111111' and ((r.code='owner')=(b.code='fixture-a'));
do $$ begin
 begin
  insert into branch_grants(tenant_id,grant_id,branch_id)
   select u.tenant_id,u.id,b.id from tenant_users u join tenants t on t.id=u.tenant_id cross join branches b
   where t.slug='fixture-a' and b.code='fixture-b';
  raise exception 'cross-tenant foreign key accepted';
 exception when foreign_key_violation then null; end;
end $$;
set local role gymos_runtime;
do $$ begin
 assert not exists(select from branches);
 assert resolve_host('pending.localhost') is null;
 assert resolve_host('unknown.localhost') is null;
 perform set_config('gymos.actor','11111111-1111-4111-8111-111111111111',true);
 perform set_config('gymos.host','fixture-a.localhost',true);
 perform set_config('gymos.aal','aal1',true);
 assert access_info()='mfa';
 assert not exists(select from grants_for_actor()),'mixed role must complete MFA';
 assert not exists(select from grants_for_actor() where capability='staff.invite');
 perform set_config('gymos.aal','aal2',true);
 assert access_info()='gym';
 assert (select count(*) from branches)=2;
 assert (select count(*) from tenants)=1;
 assert allowed((select id from branches where code='fixture-a'),'staff.invite');
 assert not allowed((select id from branches where code='second'),'staff.invite');
 assert not exists(select from branches where code='fixture-b');
 begin
  update tenant_users set active=false;
  raise exception 'runtime could modify grants';
 exception when insufficient_privilege then null; end;
 begin
  insert into branches(tenant_id,code) values(scope(),'forged');
  raise exception 'runtime could create branches';
 exception when insufficient_privilege then null; end;
 perform set_config('gymos.host','fixture-b.localhost',true);
 assert (select count(*) from branches)=1;
 assert not exists(select from grants_for_actor() where capability='staff.invite');
 assert not exists(select from tenants where slug='fixture-a');
 perform set_config('gymos.actor','22222222-2222-4222-8222-222222222222',true);
 assert not exists(select from branches);
 assert not exists(select from profiles);
 assert not exists(select from grants_for_actor());
 perform set_config('gymos.host','@platform',true);
 assert access_info()='platform';
 assert not exists(select from tenants);
 assert not exists(select from branches);
 assert throttle('fixture',1) and not throttle('fixture',1);
end $$;
rollback;
begin;
set local role gymos_runtime;
do $$ begin
 assert gymos.actor() is null and gymos.scope() is null and not gymos.elevated();
end $$;
rollback;
