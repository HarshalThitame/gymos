\set ON_ERROR_STOP on
begin;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
insert into auth.users(id,email,email_confirmed_at) values(md5('sa5-filter')::uuid,'sa5-filter@example.invalid',now());
insert into profiles(id) values(md5('sa5-filter')::uuid);
insert into platform_admins(profile_id) values(md5('sa5-filter')::uuid);
insert into tenants(slug) select 'sa5-filter-'||lpad(n::text,2,'0') from generate_series(1,23)n;
insert into saas_subscriptions(tenant_id,plan_id,status,paid_until)
 select t.id,p.id,'past_due',now()-interval '1 day' from tenants t,saas_plans p
 where t.slug like 'sa5-filter-%' and p.code='starter' and p.available;
insert into billing_intents(tenant_id,owner_id,plan_id,cycle,amount,state,account,provider_plan)
 select t.id,md5('sa5-filter')::uuid,s.plan_id,case when t.slug='sa5-filter-23' then 'monthly' else 'annual' end,
  case when t.slug='sa5-filter-23' then 49900 else 499900 end,'running','fixture','fixture'
 from tenants t join saas_subscriptions s on s.tenant_id=t.id where t.slug like 'sa5-filter-%';
select set_config('test.expected',(select count(*)::text from saas_subscriptions s join billing_intents i using(tenant_id)
 where s.status='past_due' and i.state='running' and i.cycle='annual'),true);
set local role gymos_runtime;
set local gymos.host='@platform';
set local gymos.aal='aal1';
do $$
declare c jsonb:='{"op":"subscriptions","tab":"tenants","status":"past_due","cycle":"annual","page":0}';
 x jsonb; y jsonb;
begin
 perform set_config('gymos.actor',md5('sa5-filter')::uuid::text,true);
 begin perform platform_subscriptions(c);assert false;exception when insufficient_privilege then null;end;
 perform set_config('gymos.aal','aal2',true);
 perform set_config('gymos.host','wrong.localhost',true);
 begin perform platform_subscriptions(c);assert false;exception when insufficient_privilege then null;end;
 perform set_config('gymos.host','@platform',true);
 begin perform platform_subscriptions(c||'{"cycle":"weekly"}');assert false;exception when sqlstate 'P0422' then null;end;
 x:=platform_subscriptions(c);
 assert x->>'matched'=current_setting('test.expected');
 assert x->'summary'=operations('{"op":"list","tab":"tenants","page":0}')->'summary';
 assert jsonb_array_length(x->'rows')=21;
 y:=platform_subscriptions(c||'{"page":1}');
 assert x#>>'{rows,20,id}'=y#>>'{rows,0,id}';
 assert not exists(select from jsonb_array_elements(y->'rows') r where r->>'cycle'<>'annual' or r->>'status'<>'past_due');
 assert platform_subscriptions(c||'{"status":"none"}')->>'matched'='0';
 assert jsonb_array_length(platform_subscriptions(c||'{"page":100000}')->'rows')=0;
end $$;
reset role;
delete from platform_admins where profile_id=md5('sa5-filter')::uuid;
set local role gymos_runtime;
do $$ begin
 perform platform_subscriptions('{"op":"subscriptions","tab":"tenants","status":"all","cycle":"monthly","page":0}');
 assert false;
exception when insufficient_privilege then raise notice 'SA5 status, cycle, count, page boundary, snapshot, host, MFA and revocation passed'; end $$;
rollback;
