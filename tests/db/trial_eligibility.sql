\set ON_ERROR_STOP on
begin;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
insert into auth.users(id,email,email_confirmed_at)
 values(md5('sa10-admin')::uuid,'sa10-admin@example.invalid',now());
insert into profiles(id) values(md5('sa10-admin')::uuid);
insert into platform_admins(profile_id) values(md5('sa10-admin')::uuid);
insert into tenants(slug,active) values
 ('sa10-expired',true),('sa10-disabled',false),('sa10-ended',true),('sa10-during',true);
insert into saas_subscriptions(id,tenant_id,plan_id,status,created_at,trial_end)
 select md5(t.slug)::uuid,t.id,p.id,
  case when t.slug='sa10-ended' then 'expired' else 'trialing' end,
  now()-interval '2 days',now()+case t.slug
   when 'sa10-expired' then interval '-1 day'
   when 'sa10-during' then interval '1 millisecond'
   else interval '1 day' end
 from tenants t,saas_plans p where t.slug like 'sa10-%' and p.code='starter' and p.available;
insert into sales_leads(id,gym,city,source,contact,stage,followup_at)
 values(md5('sa10-lead')::uuid,'Fixture','Pune','SA10','+919111000002','demo',now());
do $$ begin
 assert (select count(*) from saas_subscriptions s join tenants t on t.id=s.tenant_id
   where t.slug like 'sa10-%')=4;
end $$;
-- The fourth trial expires after the transaction starts. now() alone would accept it.
select pg_sleep(0.01);
set local role gymos_runtime;
set local gymos.host='@platform';
set local gymos.aal='aal2';
do $$
declare slug text;
begin
 perform set_config('gymos.actor',md5('sa10-admin')::uuid::text,true);
 foreach slug in array array['sa10-expired','sa10-disabled','sa10-ended','sa10-during'] loop
  begin
   perform operations(jsonb_build_object('op','linkTrial','tab','sales','id',md5('sa10-lead')::uuid,
    'revision',1,'subscription',md5(slug)::uuid,'outcome','Review','due',now()+interval '1 day'));
   raise exception 'Unexpected link for %',slug;
  exception when sqlstate 'P0409' then raise notice 'PASS % denied',slug;
  end;
 end loop;
end $$;
reset role;
do $$ begin
 assert not exists(select from sales_activities where operator=md5('sa10-admin')::uuid);
 assert (select revision=1 and subscription_id is null and stage='demo' from sales_leads where id=md5('sa10-lead')::uuid);
 assert not exists(select from platform_audit where actor=md5('sa10-admin')::uuid);
end $$;
rollback;
