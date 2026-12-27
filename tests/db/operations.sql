\set ON_ERROR_STOP on
begin;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
insert into auth.users(id,email,email_confirmed_at) values
 ('11111111-1111-4111-8111-111111111111','owner14@example.invalid',now()),
 ('22222222-2222-4222-8222-222222222222','operator14@example.invalid',now());
insert into profiles(id) select id from auth.users where email in ('owner14@example.invalid','operator14@example.invalid');
insert into platform_admins(profile_id) values('22222222-2222-4222-8222-222222222222');
insert into tenants(slug) values('ops-a'),('ops-b');
-- Midnight IST belongs to the following day.
insert into tenants(slug,created_at) values
 ('ops-before','2005-12-31 18:29:59.999+00'),('ops-after','2005-12-31 18:30:00+00');
insert into tenant_domains(tenant_id,normalized_host,verified) select id,slug||'.localhost',true from tenants where slug in ('ops-a','ops-b');
insert into branches(tenant_id,code) select id,'HQ' from tenants where slug in ('ops-a','ops-b');
insert into tenant_users(tenant_id,profile_id,role_id)
 select a.id,'11111111-1111-4111-8111-111111111111',r.id from tenants a,roles r where a.slug in ('ops-a','ops-b') and r.code='owner';
insert into branch_grants(tenant_id,grant_id,branch_id) select u.tenant_id,u.id,b.id from tenant_users u join branches b using(tenant_id) where u.profile_id='11111111-1111-4111-8111-111111111111';
insert into saas_subscriptions(tenant_id,plan_id,status,paid_until)
 select a.id,p.id,'active',now()+interval '1 day' from tenants a,saas_plans p where a.slug in ('ops-a','ops-b') and p.code='starter' and p.available;
insert into billing_intents(tenant_id,owner_id,plan_id,cycle,amount,state,account,provider_plan)
 select s.tenant_id,'11111111-1111-4111-8111-111111111111',s.plan_id,
 case a.slug when 'ops-a' then 'monthly' else 'annual' end,case a.slug when 'ops-a' then 49900 else 499900 end,'running','fixture','fixture'
 from saas_subscriptions s join tenants a on a.id=s.tenant_id where a.slug in ('ops-a','ops-b');
insert into members(tenant_id,branch_id,member_no,name,normalized_phone)
 select a.id,b.id,'P14','Private member','+919000000022' from tenants a join branches b on b.tenant_id=a.id where a.slug='ops-a';
update billing_intents set provider_ref='sub_Dashboard' where tenant_id=(select id from tenants where slug='ops-a');
insert into webhook_events(account,event_id,digest,data)
 select 'fixture','dash'||n,'test','{"kind":"payment.failed","invoice":"inv_1","ref":"sub_Dashboard"}'::jsonb
 from generate_series(1,2) n;
-- Capture independent source counts before dropping privileges. The owner opens one ticket below.
do $$
declare d date:=(now() at time zone 'Asia/Kolkata')::date;
begin
 perform set_config('test.platform_expected',jsonb_build_object(
  'gyms',(select count(*) from tenants),
  'suspended',(select count(*) from tenants where not active),
  'trials',(select count(*) from saas_subscriptions where status='trialing' and trial_end>now()),
  'pastDue',(select count(*) from saas_subscriptions where status='past_due'),
  'recurring',2,'mrr',91558,
  'openTickets',(select count(*)+1 from support_tickets where not closed),
  'conversions',(select count(*) from sales_leads where (converted_at at time zone 'Asia/Kolkata')::date between d-6 and d),
  'registrations',(select count(*) from tenants where (created_at at time zone 'Asia/Kolkata')::date between d-6 and d)
 )::text,true);
end $$;
set local role gymos_runtime;
set local gymos.actor='11111111-1111-4111-8111-111111111111';
set local gymos.host='ops-a.localhost';
set local gymos.aal='aal2';
do $$
declare fixture_name text:='Fixture-'||gen_random_uuid(); fixture jsonb; page_no int;
 a uuid:=scope(); k uuid; x jsonb; change jsonb; dashboard jsonb:='{"op":"list","tab":"tenants"}';
begin
 assert a is not null;
 assert exists(select from members where name='Private member');
 begin perform operations(dashboard); assert false; exception when insufficient_privilege then null; end;
 begin perform gymos.dashboard('platform',null,null,null,null,null); assert false; exception when insufficient_privilege then null; end;
 x:=operations('{"op":"open","tab":"support","subject":"Question","body":"Private issue"}');
 k:=(x#>>'{rows,0,id}')::uuid;
 assert k is not null;
 assert email_center('owner','reply',true)->>'reply'='owner14@example.invalid';
 assert email_center('owner','consent',true)->>'enabled'='true';
 assert jsonb_path_exists(email_center('owner','read',null),'$.history[*] ? (@.kind == "ticket_opened")');
 perform set_config('gymos.host','ops-b.localhost',true);
 assert email_center('owner','read',null)->>'reply' is null;
 assert email_center('owner','read',null)->>'enabled'='false';
 assert email_center('owner','read',null)->'history'='[]'::jsonb;
 assert operations('{"op":"list","tab":"support"}')->'rows'='[]';
 change:=jsonb_build_object('op','reply','tab','support','id',k,'revision',1,'body','Answered');
 begin perform operations(change); assert false; exception when sqlstate 'P0409' then null; end;
 begin perform operations((change-'body')||'{"op":"close"}'); assert false; exception when sqlstate 'P0409' then null; end;
 perform set_config('gymos.host','@platform',true);
 begin perform operations(dashboard); assert false; exception when insufficient_privilege then null; end;
 begin perform gymos.dashboard('platform',null,null,null,null,null); assert false; exception when insufficient_privilege then null; end;
 perform set_config('gymos.actor','22222222-2222-4222-8222-222222222222',true);
 perform set_config('gymos.aal','aal1',true);
 begin perform operations(dashboard); assert false; exception when insufficient_privilege then null; end;
 begin perform gymos.dashboard('platform',null,null,null,null,null); assert false; exception when insufficient_privilege then null; end;
 perform set_config('gymos.aal','aal2',true);
 assert email_center('platform','read',null)->'history'='[]'::jsonb;
 assert not exists(select from members);
 begin perform 1 from support_messages; assert false; exception when insufficient_privilege then null; end;
 x:=operations(dashboard);
 assert x#>>'{summary,mrr}'='91558',x;
 assert (gymos.dashboard('platform',null,null,null,null,null)->'metrics') - 'observedFailedInvoices'
   =current_setting('test.platform_expected')::jsonb;
 assert gymos.dashboard('platform',null,null,null,null,null)#>>'{metrics,observedFailedInvoices}'='1';
 declare snapshot jsonb:=gymos.dashboard('platform',null,'2005-12-31','2006-01-29',null,null);
 begin
 assert jsonb_array_length(snapshot->'days')=30;
 assert snapshot#>>'{days,0,registrations}'='1' and snapshot#>>'{days,1,registrations}'='1';
 assert snapshot#>>'{metrics,registrations}'='2' and snapshot#>'{metrics,observedFailedInvoices}'='null'::jsonb;
 assert (snapshot->'metrics')-array['registrations','conversions','observedFailedInvoices']=
  current_setting('test.platform_expected')::jsonb-array['registrations','conversions'];
 end;
 assert x::text not like '%Private issue%' and x::text not like '%Private member%';
 perform operations(change);
 begin perform operations(change); assert false; exception when sqlstate 'P0409' then null; end;
 perform operations(jsonb_build_object('op','close','tab','support','id',k,'revision',2));
 begin perform operations((change-'body')||'{"op":"close","revision":3}'); assert false; exception when sqlstate 'P0409' then null; end;
 raise notice 'SA7 foreign reply and close, stale reply and repeated closure denied';
 begin perform operations(change||'{"revision":3}'); assert false; exception when sqlstate 'P0409' then null; end;
 change:=jsonb_build_object('op','status','tab','tenants','id',a,'revision',1,'active',false,'reason','Manual review');
 perform operations(change);
 assert resolve_host('ops-a.localhost') is null;
 begin perform operations(change); assert false; exception when sqlstate 'P0409' then null; end;
 perform operations(change||'{"revision":2,"active":true}');
 assert resolve_host('ops-a.localhost')=a;
 x:=operations('{"op":"list","tab":"audit"}');
 assert x::text like '%tenants.restore%' and x::text like '%Manual review%';
 x:=operations(jsonb_build_object('op','lead','tab','sales','gym',fixture_name,'source','call','city','Pune','contact','+919000000000','due',now()+interval '1 day'));
 -- Follow-up order can change on advance. Select our own lead on both reads.
 for step in 1..2 loop
  page_no:=0;
  loop
   select row_data into fixture from jsonb_array_elements(x->'rows') row_data
    where row_data->>'gym'=fixture_name;
   exit when fixture is not null or jsonb_array_length(x->'rows')<=20;
   page_no:=page_no+1;
   x:=operations(jsonb_build_object('op','list','tab','sales','page',page_no));
  end loop;
  assert fixture is not null;
  if step=1 then
   assert fixture->>'stage'='qualified';
   change:=jsonb_build_object('op','advance','tab','sales','id',fixture->>'id','revision',1,'stage','paid','outcome','Call');
   begin perform operations(change); assert false; exception when sqlstate 'P0409' then null; end;
   x:=operations(change||jsonb_build_object('stage','conversation','due',now()+interval '2 days'));
  else
   assert fixture->>'id'=change->>'id' and fixture->>'stage'='conversation';
   assert fixture#>>'{history,0,outcome}'='Call';
  end if;
 end loop;
end $$;
reset role;
do $$ begin
 assert (select count(distinct a.action) from platform_audit a join support_tickets t on t.id=a.target
  join tenants g on g.id=t.tenant_id where g.slug='ops-a' and a.actor='22222222-2222-4222-8222-222222222222'
  and a.action in ('support.reply','support.close'))=2;
 assert not exists(select from support_messages where body='Answered' and not staff);
end $$;
update billing_intents set cancel_reason='Owner request' where tenant_id=(select id from tenants where slug='ops-a');
update saas_subscriptions set status='past_due' where tenant_id=(select id from tenants where slug='ops-b');
set local role gymos_runtime;
do $$ begin
 assert operations('{"op":"list","tab":"tenants"}')#>>'{summary,mrr}'='0';
end $$;
reset role;
delete from platform_admins where profile_id='22222222-2222-4222-8222-222222222222';
set local role gymos_runtime;
do $$ begin
 perform operations('{"op":"list","tab":"support"}');
 assert false;
exception when insufficient_privilege then null;
end $$;
rollback;
