-- Diagnostic only. A successful run prints whether a stale B save overwrites A.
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
 perform set_config('gymos.actor',u::text,true);
 perform set_config('gymos.host',h||'.localhost',true);
 perform set_config('gymos.aal','aal2',true);
 perform set_config('probe.a',a::text,true);
 perform set_config('probe.b',b::text,true);
end $$;
set local role gymos_runtime;
do $$
declare
 a uuid:=current_setting('probe.a'); b uuid:=current_setting('probe.b');
 initial jsonb:=desk_admin(b,'{"op":"settings"}'); saved jsonb;
begin
 assert initial->>'name'='Original Gym' and initial->>'revision'='0';
 saved:=desk_admin(a,'{"op":"save","name":"Updated Gym","address":"Address A","revision":0}');
 assert saved->>'name'='Updated Gym';
 begin
  perform desk_admin(b,jsonb_build_object('op','save','name',initial->>'name','address','Address B','revision',0));
 exception when sqlstate 'P0409' then raise notice 'Stale write rejected';
 end;
 raise notice 'A after rename = %, A after B address save = %',saved->>'name',desk_admin(a,'{"op":"settings"}')->>'name';
end $$;
rollback;
