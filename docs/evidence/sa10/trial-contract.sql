\set ON_ERROR_STOP on
begin;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
insert into auth.users(id,email,email_confirmed_at) values(md5('sa6-admin')::uuid,'sa6-admin@example.invalid',now());
insert into profiles(id) values(md5('sa6-admin')::uuid);
insert into platform_admins(profile_id) values(md5('sa6-admin')::uuid);
insert into tenants(slug) values('sa6-open'),('sa6-expired'),('sa6-disabled');
update tenants set active=false where slug='sa6-disabled';
insert into saas_subscriptions(tenant_id,plan_id,status,created_at,trial_end)
 select t.id,p.id,'trialing',now()-interval '2 days',now()+case when t.slug='sa6-expired' then interval '-1 day' else interval '1 day' end
 from tenants t,saas_plans p where t.slug like 'sa6-%' and p.code='starter' and p.available;
insert into sales_leads(gym,city,source,contact,stage,followup_at)
 select 'Fixture '||n,'Pune','SA6 campaign','+919111000002',case when n=24 then 'qualified' else 'demo' end,
 now()+(n-23)*interval '1 hour' from generate_series(1,24)n;
select set_config('test.expired', s.id::text,true) from saas_subscriptions s join tenants t on t.id=s.tenant_id where slug='sa6-expired';
select set_config('test.disabled', s.id::text,true) from saas_subscriptions s join tenants t on t.id=s.tenant_id where slug='sa6-disabled';
set local role gymos_runtime;
set local gymos.host='@platform';
set local gymos.aal='aal1';
do $$
declare c jsonb:='{"op":"salesQueue","tab":"sales","stage":"demo","search":"sa6","dueOnly":true,"page":0}';
 q jsonb:='{"op":"trialLookup","tab":"sales","search":"SA6-","page":0}';
 x jsonb; y jsonb; cmd jsonb;
begin
 perform set_config('gymos.actor',md5('sa6-admin')::uuid::text,true);
 begin perform platform_sales(q);assert false;exception when insufficient_privilege then null;end;
 perform set_config('gymos.aal','aal2',true);
 perform set_config('gymos.host','wrong.localhost',true);
 begin perform platform_sales(c);assert false;exception when insufficient_privilege then null;end;
 perform set_config('gymos.host','@platform',true);
 x:=platform_sales(c);
 assert x->>'matched'='23' and jsonb_array_length(x->'rows')=21;
 assert x#>>'{rows,20,id}'=platform_sales(c||'{"page":1}')#>>'{rows,0,id}';
 assert platform_sales(c||'{"stage":"all","dueOnly":false}')->>'matched'='24';
 assert platform_sales(c||'{"search":"sa6%"}')->>'matched'='0';
 y:=platform_sales(q);
 assert jsonb_array_length(y->'rows')=1 and y#>>'{rows,0,slug}'='sa6-open';
 cmd:=jsonb_build_object('op','linkTrial','tab','sales','id',x#>>'{rows,0,id}','revision',1,
  'subscription',y#>>'{rows,0,subscription}','outcome','Verified','due',now()+interval '1 day');

 begin
   perform operations(cmd||jsonb_build_object('subscription',current_setting('test.expired')));
   raise notice 'FAIL expired trial accepted';
 exception when sqlstate 'P0409' then raise notice 'PASS expired trial denied'; end;
 begin
   perform operations(cmd||jsonb_build_object('id',x#>>'{rows,1,id}','subscription',current_setting('test.disabled')));
   raise notice 'FAIL suspended gym trial accepted';
 exception when sqlstate 'P0409' then raise notice 'PASS suspended gym denied'; end;
end $$;
rollback;
