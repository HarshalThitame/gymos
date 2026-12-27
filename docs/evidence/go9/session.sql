-- Scoped session grant query from server/access.ts on a disposable 1002-member branch.
\set ON_ERROR_STOP on
begin;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
do $$
declare
 u uuid:=gen_random_uuid(); t uuid:=gen_random_uuid(); a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid();
 h text:='probe-'||left(t::text,8);
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,h||'@example.invalid',now());
 insert into profiles(id) values(u);
 insert into tenants(id,slug) values(t,h);
 insert into tenant_domains(tenant_id,normalized_host,verified) values(t,h||'.localhost',true);
 insert into tenant_settings(tenant_id,display_name) values(t,'Original Gym');
 insert into branches(id,tenant_id,code) values(a,t,'A'),(b,t,'B');
 insert into tenant_users(tenant_id,profile_id,role_id) select t,u,id from roles where code='owner';
 insert into branch_grants(tenant_id,grant_id,branch_id)
 select t,id,x from tenant_users cross join unnest(array[a,b]) x where tenant_id=t;
 insert into saas_subscriptions(tenant_id,plan_id) select t,id from saas_plans where available and code='growth';
 insert into members(tenant_id,branch_id,member_no,name,normalized_phone)
 select t,a,'Z'||n,'Synthetic member','+919000000003' from generate_series(1,1002) n;
 perform set_config('gymos.actor',u::text,true);
 perform set_config('gymos.host',h||'.localhost',true);
 perform set_config('gymos.aal','aal2',true);
 perform set_config('probe.a',a::text,true);
 perform set_config('probe.b',b::text,true);
end $$;
set local role gymos_runtime;
set local statement_timeout='25s';
\timing on
explain (analyze,buffers,summary) select distinct b.id,b.code,g.role_code as role,gymos.allowed(b.id,'staff.invite') as invite,gymos.directory_access(b.id) as directory,
      (gymos.allowed(b.id,'reports.read') or gymos.allowed(b.id,'reports.branch')) as reports,gymos.website_access(b.id) as website, (gymos.portal_branch()=b.id) as portal,gymos.lead_access(b.id) as leads
      from gymos.branches b join gymos.grants_for_actor() g on g.branch=b.id order by b.code;
rollback;
