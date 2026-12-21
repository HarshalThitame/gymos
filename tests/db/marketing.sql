\set ON_ERROR_STOP on
begin;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
do $$ begin
 assert (select jsonb_agg(jsonb_build_array(p.code,p.monthly_paise,p.annual_paise,pf.quota) order by p.monthly_paise)
 from saas_plans p join saas_plan_features pf on p.id=pf.plan_id join saas_features f on f.id=pf.feature_id
 where p.available and f.key='members')='[["starter",49900,499900,100],["growth",79900,799900,300],["professional",149900,1499900,750]]'::jsonb;
 assert not has_function_privilege('anon','gymos.request_demo(text,text,text,text,text)','execute');
end $$;
set local role gymos_runtime;
do $$ begin
 begin perform request_demo('Test gym','Pune','+919000000012','Demo please','demo');assert false;
 exception when insufficient_privilege then null;end;
 perform set_config('gymos.host','@marketing',true);
 begin perform 1 from sales_leads;assert false;
 exception when insufficient_privilege then null;end;
 perform request_demo('Test gym','Pune','+919000000012','Demo please','demo');
 perform request_demo('Test gym','Pune','+919000000012','Demo please','demo');
end $$;
reset role;
do $$ begin
 assert (select count(*) from sales_leads where gym='Test gym' and contact='+919000000012' and stage='qualified'
 and callback_consent_at=now() and source='web-demo' and followup_at>now())=1;
end $$;
rollback;
