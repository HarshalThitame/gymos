\set ON_ERROR_STOP on
begin;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
insert into auth.users(id,email,email_confirmed_at) values(md5('sa5-test')::uuid,'sa5@example.invalid',now());
insert into profiles(id) values(md5('sa5-test')::uuid);
insert into platform_admins(profile_id) values(md5('sa5-test')::uuid);
insert into tenants(id,slug) values(md5('sa5-gym')::uuid,'sa5-gym');
insert into saas_subscriptions(tenant_id,plan_id,status,paid_until)
 select md5('sa5-gym')::uuid,id,'active',now()+interval '30 days' from saas_plans where available and code='growth';
insert into billing_intents(tenant_id,plan_id,owner_id,cycle,amount,state,account,provider_plan)
 select md5('sa5-gym')::uuid,id,md5('sa5-test')::uuid,'monthly',monthly_paise,'running','fixture','fixture'
 from saas_plans where available and code='growth';
select set_config('test.sa5', (select md5((to_jsonb(s)||jsonb_build_object('intent',to_jsonb(i)))::text)
 from saas_subscriptions s join billing_intents i using(tenant_id) where s.tenant_id=md5('sa5-gym')::uuid),true);
set local role gymos_runtime;
set local gymos.host='@platform';
set local gymos.aal='aal2';
do $$
declare old_plan jsonb; cmd jsonb; newer jsonb; rows_json jsonb; prior jsonb;
begin
 perform set_config('gymos.actor',md5('sa5-test')::uuid::text,true);
 select p into strict old_plan from jsonb_array_elements(operations('{"op":"catalog","tab":"catalog"}')->'rows') p
 where p->>'code'='growth' and (p->>'available')::boolean;
 prior:=operations('{"op":"list","tab":"tenants"}')->'summary';
 cmd:=jsonb_build_object('op','revisePlan','tab','catalog','id',old_plan->>'id','revision',old_plan->'revision',
 'monthly',80101,'annual',810090,'cap',308,'graceDays',4,'reason','SA5 isolated change');
 begin perform operations(cmd||'{"reason":"  "}');assert false;exception when sqlstate 'P0422' then null;end;
 rows_json:=operations(cmd)->'rows';
 select p into strict newer from jsonb_array_elements(rows_json) p where p->>'code'='growth' and (p->>'available')::boolean;
 assert newer @> '{"monthly":80101,"annual":810090,"cap":308,"graceDays":4}';
 assert (newer->>'revision')::int=(old_plan->>'revision')::int+1;
 assert rows_json @> jsonb_build_array(old_plan||'{"available":false}');
 assert operations('{"op":"list","tab":"tenants"}')->'summary'=prior;
 begin perform operations(cmd);assert false;exception when sqlstate 'P0409' then null;end;
end $$;
reset role;
do $$ begin
 assert current_setting('test.sa5')=(select md5((to_jsonb(s)||jsonb_build_object('intent',to_jsonb(i)))::text)
 from saas_subscriptions s join billing_intents i using(tenant_id) where s.tenant_id=md5('sa5-gym')::uuid);
 assert (select count(*)=1 from platform_audit where actor=md5('sa5-test')::uuid and action='catalog.revise' and reason='SA5 isolated change');
 raise notice 'SA5 paise, version retirement, audit, stale write denial, MRR and mandate preservation passed';
end $$;
rollback;
