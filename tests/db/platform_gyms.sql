\set ON_ERROR_STOP on
begin;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
insert into auth.users(id,email,email_confirmed_at) values
 ('11111111-1111-4111-8111-111111111111','sa4-owner@example.invalid',now()),
 ('22222222-2222-4222-8222-222222222222','sa4-admin@example.invalid',now());
insert into profiles(id) select id from auth.users where email in ('sa4-owner@example.invalid','sa4-admin@example.invalid');
insert into platform_admins(profile_id) values('22222222-2222-4222-8222-222222222222');
set local gymos.actor='22222222-2222-4222-8222-222222222222';
set local gymos.host='@platform';
set local gymos.aal='aal2';
set local role gymos_runtime;
do $$
declare cmd jsonb:='{"op":"gymDirectory","tab":"gyms","page":0,"search":"","access":"all","trials":false,"sort":"slug"}'; x jsonb;
begin
 x:=platform_gyms(cmd);
 if x#>>'{counts,total}'='0' then
   assert x->'rows'='[]' and x->>'matched'='0';
   raise notice 'Empty directory passed';
 end if;
end $$;
reset role;
insert into tenants(slug) values('sa4-sql-01');
set local role gymos_runtime;
do $$
declare x jsonb:=platform_gyms('{"op":"gymDirectory","tab":"gyms","page":0,"search":"","access":"all","trials":false,"sort":"slug"}');
begin
 if x#>>'{counts,total}'='1' then
  assert jsonb_array_length(x->'rows')=1 and x#>>'{rows,0,slug}'='sa4-sql-01';
  raise notice 'Single gym directory passed';
 end if;
end $$;
reset role;
insert into tenants(slug,active) select 'sa4-sql-'||lpad(n::text,2,'0'),n<>22 from generate_series(2,23) n;
insert into tenant_settings(tenant_id,display_name) select id,'SA4 Unique Club' from tenants where slug='sa4-sql-23';
insert into tenant_users(tenant_id,profile_id,role_id) select t.id,'11111111-1111-4111-8111-111111111111',r.id
 from tenants t,roles r where t.slug='sa4-sql-23' and r.code='owner';
insert into saas_subscriptions(tenant_id,plan_id) select t.id,p.id from tenants t,saas_plans p
 where t.slug in ('sa4-sql-22','sa4-sql-23') and p.code='starter' and p.available;
select set_config('test.sa4totals',(select jsonb_build_object('total',count(*),'enabled',count(*) filter(where active),
 'suspended',count(*) filter(where not active),'trials',(select count(*) from saas_subscriptions where status='trialing' and trial_end>now())) from tenants)::text,true);
set local role gymos_runtime;
do $$
declare cmd jsonb:='{"op":"gymDirectory","tab":"gyms","page":0,"search":"sa4-sql-","access":"all","trials":false,"sort":"slug"}';
 x jsonb; k uuid; d jsonb; change jsonb; before_row jsonb;
begin
 x:=platform_gyms(cmd);
 assert x->'counts'=current_setting('test.sa4totals')::jsonb;
 assert jsonb_array_length(x->'rows')=20 and x->>'matched'='23';
 assert x#>'{rows,0,name}'='null' and x#>'{rows,0,code}'='null';
 assert jsonb_array_length(platform_gyms(cmd||'{"page":1}')->'rows')=3;
 assert platform_gyms(cmd||'{"search":"sa4-sql-23"}')->>'matched'='1';
 assert platform_gyms(cmd||'{"search":"sa4-sql-%"}')->>'matched'='0';
 assert platform_gyms(cmd||'{"access":"suspended","trials":true}')->>'matched'='1';
 assert platform_gyms(cmd||'{"access":"enabled","trials":true}')->>'matched'='1';
 x:=platform_gyms(cmd||'{"search":"sa4 unique CLUB"}');
 assert x->>'matched'='1' and x::text not like '%@example%';
 k:=(x#>>'{rows,0,id}')::uuid;
 d:=jsonb_build_object('op','gymDetail','tab','gyms','id',k);
 x:=platform_gyms(d);
 assert x->'owners'='["sa4-owner@example.invalid"]' and x->>'members'='0' and x->>'branches'='0';
 assert x->'history'='[]';
 before_row:=x->'gym';
 change:=jsonb_build_object('op','status','tab','tenants','id',k,'revision',1,'active',false,'reason','SA4 suspension');
 perform operations(change);
 begin perform operations(change); assert false; exception when sqlstate 'P0409' then null; end;
 x:=platform_gyms(d);
 assert x#>>'{gym,active}'='false' and x#>>'{history,0,reason}'='SA4 suspension';
 assert (x->'gym')-array['revision','active']=before_row-array['revision','active'];
 perform operations(change||'{"revision":2,"active":true,"reason":"SA4 restoration"}');
 x:=platform_gyms(d);
 assert x#>>'{gym,active}'='true' and jsonb_array_length(x->'history')=2;
 assert x->'history' @> '[{"action":"tenants.restore","reason":"SA4 restoration"}]';
 assert platform_gyms(d||jsonb_build_object('id',gen_random_uuid()))->'gym'='null';
 begin perform platform_gyms(cmd||'{"page":-1}'); assert false; exception when sqlstate 'P0422' then null; end;
 perform set_config('gymos.aal','aal1',true);
 begin perform platform_gyms(cmd); assert false; exception when insufficient_privilege then null; end;
 perform set_config('gymos.aal','aal2',true);
 perform set_config('gymos.host','gym.localhost',true);
 begin perform platform_gyms(d); assert false; exception when insufficient_privilege then null; end;
 perform set_config('gymos.host','@platform',true);
 perform set_config('gymos.actor','11111111-1111-4111-8111-111111111111',true);
 begin perform platform_gyms(cmd); assert false; exception when insufficient_privilege then null; end;
 raise notice '23 gyms, global search, combined filters, aggregate counts, detail, denial, duplicate, restore and history passed';
end $$;
rollback;
