\set ON_ERROR_STOP on
begin;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
insert into auth.users(id,email,email_confirmed_at)
 select md5(n)::uuid,n||'@example.invalid',now() from unnest(array['catalog-owner','catalog-admin']) n;
insert into profiles(id) values(md5('catalog-owner')::uuid),(md5('catalog-admin')::uuid);
insert into platform_admins(profile_id) values(md5('catalog-admin')::uuid);
insert into tenants(id,slug) values(md5('commercial')::uuid,'commercial');
insert into branches(id,tenant_id,code) values(md5('commercial-hq')::uuid,md5('commercial')::uuid,'HQ');
insert into tenant_domains(tenant_id,normalized_host,verified) values(md5('commercial')::uuid,'commercial.localhost',true);
insert into tenant_users(tenant_id,profile_id,role_id)
 select md5('commercial')::uuid,md5('catalog-owner')::uuid,id from roles where code='owner';
insert into branch_grants(tenant_id,grant_id,branch_id)
 select tenant_id,id,md5('commercial-hq')::uuid from tenant_users where tenant_id=md5('commercial')::uuid;
insert into saas_subscriptions(id,tenant_id,plan_id)
 select md5('trial')::uuid,md5('commercial')::uuid,id from saas_plans where available and code='growth';
set local role gymos_runtime;
set local gymos.host='@marketing';
select request_demo('Commercial Demo','Pune','+919111000001','Trial request','demo');
select request_demo('Commercial Demo','Pune','+919111000001','Trial request','demo');
do $$
declare p jsonb; x jsonb; cmd jsonb; lead uuid; b uuid:=md5('commercial-hq')::uuid;
begin
 perform set_config('gymos.host','@platform',true);
 perform set_config('gymos.actor',md5('catalog-owner')::uuid::text,true);
 perform set_config('gymos.aal','aal2',true);
 begin perform operations('{"op":"catalog","tab":"catalog"}');assert false;
 exception when insufficient_privilege then null;end;
 perform set_config('gymos.actor',md5('catalog-admin')::uuid::text,true);
 perform set_config('gymos.aal','aal1',true);
 begin perform operations('{"op":"catalog","tab":"catalog"}');assert false;
 exception when insufficient_privilege then null;end;
 perform set_config('gymos.aal','aal2',true);
 select item into strict p from jsonb_array_elements(operations('{"op":"catalog","tab":"catalog"}')->'rows') item
  where item->>'code'='growth' and (item->>'available')::boolean;
 cmd:=jsonb_build_object('op','revisePlan','tab','catalog','id',p->>'id','revision',1,'monthly',89900,
   'annual',899900,'cap',325,'graceDays',3,'reason','Synthetic rates');
 x:=operations(cmd);
 assert jsonb_array_length(x->'rows')=4;
 begin perform operations(cmd);assert false;exception when sqlstate 'P0409' then null;end;
 select (item->>'id')::uuid into strict lead from jsonb_array_elements(
  operations('{"op":"list","tab":"sales"}')->'rows') item where item->>'gym'='Commercial Demo';
 cmd:=jsonb_build_object('op','advance','tab','sales','id',lead,'revision',1,'stage','conversation',
  'outcome','Verified contact','due',now()+interval '1 day');
 perform operations(cmd);
 perform operations(cmd||'{"revision":2,"stage":"demo"}');
 cmd:=cmd||jsonb_build_object('op','linkTrial','subscription',md5('trial')::uuid,'revision',3);
 perform operations(cmd);
 begin perform operations(cmd);assert false;exception when sqlstate 'P0409' then null;end;
 begin perform operations(cmd||'{"op":"advance","stage":"paid","revision":4,"due":null}');assert false;
 exception when sqlstate 'P0409' then null;end;
 perform set_config('gymos.host','@marketing',true);
 assert public_catalog()#>>'{growth,monthly}'='89900';
 perform set_config('gymos.host','commercial.localhost',true);
 perform set_config('gymos.actor',md5('catalog-owner')::uuid::text,true);
 assert public_catalog() is null;
 x:=subscription_command(b,'{"op":"read"}');
 assert x->>'cap'='300' and x->>'version'='1';
 cmd:='{"op":"checkout","plan":"growth","cycle":"monthly","account":"commercial","providerPlan":"plan_demo"}';
 begin perform subscription_command(b,cmd);assert false;exception when sqlstate 'P0409' then null;end;
 x:=subscription_command(b,cmd||'{"version":2}');
 assert x->>'amount'='89900' and x->>'cap'='300';
 perform set_config('gymos.intent',x->>'id',true);
end $$;
set local role gymos_billing;
do $$
declare ident uuid:=current_setting('gymos.intent')::uuid;
 cmd jsonb:=jsonb_build_object('id',ident,'ref','sub_demo'); epoch bigint:=floor(extract(epoch from now()));
begin
 assert billing_post('commercial',cmd||'{"op":"claim"}');
 assert billing_post('commercial',cmd||'{"op":"attach","url":"https://rzp.io/fixture"}');
 cmd:=cmd||jsonb_build_object('op','paid','start',epoch-10,'end',epoch+2591990,
  'invoice','inv_demo','payment','pay_demo','amount',89900);
 assert not billing_post('commercial',cmd||'{"amount":1}');
 assert billing_post('commercial',cmd);
 assert billing_post('commercial',cmd);
 assert billing_post('commercial',cmd||'{"op":"sync","status":"pending"}');
end $$;
reset role;
do $$ begin
 assert (select count(*)=1 from sales_leads where subscription_id=md5('trial')::uuid and stage='paid'
  and followup_at is null and converted_at is not null);
 assert (select count(*)=1 from sales_activities a join sales_leads l on l.id=a.lead
  where l.subscription_id=md5('trial')::uuid and a.stage='paid');
 assert (select count(*)=1 from platform_audit where action='catalog.revise' and reason='Synthetic rates');
end $$;
update saas_subscriptions set paid_until=now()-interval '4 days' where id=md5('trial')::uuid;
set local role gymos_runtime;
do $$ begin
 assert subscription_command(md5('commercial-hq')::uuid,'{"op":"read"}')->>'status'='restricted';
end $$;
reset role;
update saas_subscriptions set paid_until=now()-interval '1 day' where id=md5('trial')::uuid;
set local role gymos_runtime;
do $$
declare b uuid:=md5('commercial-hq')::uuid; x jsonb; cmd jsonb;
begin
 x:=subscription_command(b,'{"op":"read"}');
 assert x->>'inGrace'='true' and x->>'cap'='325' and website_access(b);
 cmd:=jsonb_build_object('op','change','id',x->>'id','plan','starter','version',1,
  'cycle','annual','reason','Change tier');
 x:=subscription_command(b,cmd);
 assert x#>>'{change,ready}'='false' and x->>'requested'='true' and x->>'cap'='0';
 begin perform subscription_command(b,cmd);assert false;exception when sqlstate 'P0409' then null;end;
end $$;
set local role gymos_billing;
do $$ begin
 assert billing_post('commercial',jsonb_build_object('op','sync','id',current_setting('gymos.intent'),
  'ref','sub_demo','status','cancelled'));
end $$;
set local role gymos_runtime;
do $$ declare b uuid:=md5('commercial-hq')::uuid; x jsonb; begin
 x:=subscription_command(b,'{"op":"read"}');
 assert x#>>'{change,ready}'='true' and x#>>'{change,plan}'='starter';
 x:=subscription_command(b,'{"op":"checkout","plan":"starter","version":1,"cycle":"annual","account":"commercial","providerPlan":"plan_new"}');
 assert x->>'amount'='499900' and x->>'cap'='0';
end $$;
rollback;
