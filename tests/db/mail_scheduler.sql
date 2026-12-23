\set ON_ERROR_STOP on
begin;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
do $$
declare
 t uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); m uuid:=gen_random_uuid();
 p uuid:=gen_random_uuid(); g uuid:=gen_random_uuid(); owner_grant uuid:=gen_random_uuid();
 plan uuid; contract_id uuid; bill uuid; pay uuid; ticket uuid; z text; today date;
 addr bytea:=sha256(convert_to('scheduler@example.invalid','UTF8'));
begin
 assert not consume_mail_tick(t);
 insert into limits values('mail-tick:'||t::text,1,now()+interval '1 minute');
 assert consume_mail_tick(t);
 assert not consume_mail_tick(t);
 insert into limits values('mail-tick:'||t::text,1,now()-interval '1 second');
 assert not consume_mail_tick(t);
 ticket:=mail_begin();
 assert ticket is not null and mail_begin() is null;
 update mail_scheduler set deadline=now()-interval '1 second';
 assert mail_begin()<>ticket;
 begin perform mail_end(ticket,true); assert false; exception when invalid_parameter_value then null; end;
 perform mail_end((select token from mail_scheduler),false);
 ticket:=mail_begin();
 perform mail_end(ticket,true);
 assert (select completed_at is not null from mail_scheduler);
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
 assert not exists(select from scheduled_email_targets where tenant_id=t);
 insert into email_schedule_consents(tenant_id,grant_id,category,address_hash)
 values(t,g,'dues',addr),(t,owner_grant,'trial',addr);
 assert queue_scheduled_email()=2;
 assert queue_scheduled_email()=0;
 assert (select count(*) from email_outbox where tenant_id=t and kind in ('trial','dues')
 and run_at=(today+time '09:00') at time zone z)=2;
 insert into notification_jobs(tenant_id,branch_id,member_id,contract,expiry,days_before,address_hash,run_at)
 values(t,b,m,contract_id,today+7,7,addr,now()-interval '1 day');
 assert (select run_at=(today+time '09:00') at time zone z from notification_jobs where tenant_id=t);
 -- Both queues share one allocation. Paused and exhausted claims leave jobs queued.
 assert (select status='paused' from mail_capacity);
 assert email_claim() is null and claim_renewal() is null;
 update mail_budget set daily_cap=1,monthly_cap=2,reviewed_at=now(),expires_at=now()+interval '1 hour';
 assert claim_renewal() is not null;
 assert email_claim() is null and (select status='exhausted' from mail_capacity);
 update mail_reservations set reserved_at=now()-interval '25 hours';
 assert email_claim() is not null;
 update mail_reservations set reserved_at=now()-interval '25 hours';
 assert email_claim() is null and (select month_used=2 and day_used=0 from mail_capacity);
 update mail_reservations set reserved_at=now()-interval '32 days';
 update mail_budget set reviewed_at=now()-interval '2 hours',expires_at=now()-interval '1 hour';
 assert (select status='expired' from mail_capacity) and email_claim() is null;
 update email_schedule_consents set revoked_at=now() where tenant_id=t and category='trial';
 assert not exists(select from email_targets where tenant_id=t and kind='trial');
 insert into payments(tenant_id,branch_id,member_id,method,reference,amount)
 values(t,b,m,'cash','scheduler-test',100) returning id into pay;
 insert into payment_allocations(tenant_id,branch_id,member_id,payment,invoice,amount)
 values(t,b,m,pay,bill,100);
 assert not exists(select from email_targets where tenant_id=t and kind='dues');
end $$;
rollback;
