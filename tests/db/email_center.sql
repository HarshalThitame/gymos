\set ON_ERROR_STOP on
begin;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
do $$
declare
 t uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); m uuid:=gen_random_uuid();
 p uuid:=gen_random_uuid(); g uuid:=gen_random_uuid(); owner_grant uuid:=gen_random_uuid();
 plan uuid; contract_id uuid; bill uuid; other_branch uuid; z text; today date;
 addr bytea:=sha256(convert_to('scheduler@example.invalid','UTF8'));
begin
 -- Choose a deterministic daytime zone even if CI runs before the IST dispatch window.
 select name into strict z from pg_timezone_names where name like 'Etc/GMT%'
 and extract(hour from statement_timestamp() at time zone name)=12 limit 1;
 today:=(statement_timestamp() at time zone z)::date;
 insert into auth.users(id,email,email_confirmed_at) values(p,'scheduler@example.invalid',now());
 insert into profiles(id) values(p);
 insert into tenants(id,slug) values(t,'schedulerfixture');
 insert into tenant_settings(tenant_id,timezone) values(t,z);
 insert into branches(id,tenant_id,code) values(b,t,'A');
 insert into tenant_users(id,tenant_id,profile_id,role_id)
 select case when code='member' then g else owner_grant end,t,p,id from roles where code in ('owner','member');
 insert into branch_grants(tenant_id,grant_id,branch_id) values(t,g,b);
 insert into members(id,tenant_id,branch_id,profile_id,member_no,name,normalized_phone)
 values(m,t,b,p,'M1','Scheduler test','+919000000001');
 insert into saas_subscriptions(tenant_id,plan_id,trial_end)
 select t,id,((today+7)+time '13:00') at time zone z from saas_plans where code='growth' and available;
 insert into membership_plans(tenant_id,branch_id,code,revision,unit,duration,price)
 values(t,b,'PASS',1,'months',1,100) returning id into plan;
 insert into memberships(tenant_id,branch_id,member_id,plan_id,terms_snapshot,zone,anchor,start_date,end_exclusive,state)
 values(t,b,m,plan,'{}',z,1,today-10,today+7,'credit') returning id into contract_id;
 insert into invoices(tenant_id,branch_id,member_id,contract,total,due_date,member_snapshot)
 values(t,b,m,contract_id,100,today,'{}') returning id into bill;
 insert into tenant_domains(tenant_id,normalized_host,verified) values(t,'email-center.localhost',true);
 insert into branch_grants(tenant_id,grant_id,branch_id) values(t,owner_grant,b);
 perform set_config('gymos.host','email-center.localhost',true);
 perform set_config('gymos.actor',p::text,true);
 perform set_config('gymos.aal','aal1',true);
 begin perform email_center('member','read',null); assert false; exception when insufficient_privilege then null; end;
 begin perform email_center('owner','read',null); assert false; exception when insufficient_privilege then null; end;
 perform set_config('gymos.aal','aal2',true);
 assert email_center('member','read',null)->>'enabled'='false';
 begin perform email_center('member','reply',true); assert false; exception when insufficient_privilege then null; end;
 assert email_center('member','consent',true)->>'enabled'='true';
 assert reminder_preference(null)->>'enabled'='false';
 assert reminder_preference(true)->>'enabled'='true';
 perform set_config('gymos.aal','aal2',true);
 assert email_center('owner','read',null)->>'enabled'='false';
 assert email_center('owner','consent',true)->>'enabled'='true';
 assert email_center('owner','reply',true)->>'reply'='scheduler@example.invalid';
 update auth.users set email='changed@example.invalid' where id=p;
 assert not exists(select from active_reply_addresses where tenant_id=t);
 assert email_center('member','read',null)->>'enabled'='false';
 update auth.users set email='scheduler@example.invalid' where id=p;
 assert email_center('owner','reply',false)->>'reply' is null;
 perform queue_scheduled_email();
 assert exists(select from email_targets where tenant_id=t and kind='dues');
 assert email_center('member','consent',false)->>'enabled'='false';
 assert not exists(select from email_targets where tenant_id=t and kind='dues');
 assert (select state='cancelled' from email_outbox where tenant_id=t and kind='dues');
 assert reminder_preference(null)->>'enabled'='true';
 assert email_center('owner','read',null)->>'enabled'='true';
 assert email_center('owner','consent',false)->>'enabled'='false';
 assert not exists(select from email_targets where tenant_id=t and kind='trial');
 insert into email_receipts values('blocked-e6','fixture',gen_random_uuid(),'bounced',now(),true,addr);
 assert reminder_preference(null)->>'consented'='true';
 assert reminder_preference(null)->>'enabled'='false';
 begin perform email_center('member','consent',true); assert false; exception when sqlstate 'P0422' then null; end;
 assert reminder_preference(false)->>'enabled'='false';
 assert (email_center('owner','read',null)->'outcomes'->>'cancelled')::int>=2;
 update branches set active=false where tenant_id=t and id=b;
 insert into branches(tenant_id,code) values(t,'B') returning id into other_branch;
 insert into branch_grants(tenant_id,grant_id,branch_id) values(t,owner_grant,other_branch);
 delete from branch_grants where tenant_id=t and grant_id=owner_grant and branch_id=b;
 assert not jsonb_path_exists(email_center('owner','read',null),'$.history[*] ? (@.kind == "dues")');
 assert jsonb_path_exists(email_center('owner','read',null),'$.history[*] ? (@.kind == "trial")');
 perform set_config('gymos.host','unknown.localhost',true);
 begin perform email_center('owner','read',null); assert false; exception when insufficient_privilege then null; end;
 perform set_config('gymos.host','email-center.localhost',true);
 delete from branch_grants where tenant_id=t and grant_id=owner_grant;
 begin perform email_center('owner','read',null); assert false; exception when insufficient_privilege then null; end;
 perform set_config('gymos.host','@platform',true);
 begin perform email_center('platform','read',null); assert false; exception when insufficient_privilege then null; end;
 insert into platform_admins(profile_id) values(p);
 assert email_center('platform','read',null)->'history'='[]'::jsonb;
 assert not (email_center('platform','read',null) ?| array['account','reply']);
 begin perform email_center('platform','consent',true); assert false; exception when insufficient_privilege then null; end;
end $$;
rollback;
