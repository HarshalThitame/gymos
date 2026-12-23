create extension pg_cron;
create extension pg_net;
create extension if not exists pgcrypto with schema extensions;
create schema vault;
create view vault.decrypted_secrets as select 'gymos_mail_tick' as name,repeat('a',48) as decrypted_secret;
set gymos.enable_staging_mail='rvgwcajtzkzjhgdzggum';
\i scripts/staging/mail-scheduler.sql
set plpgsql.check_asserts=on;
set search_path=gymos,pg_catalog;
do $$
declare t uuid:=gen_random_uuid(); p uuid:=gen_random_uuid();
begin
 assert (select count(*) from cron.job where jobname='gymos-staging-mail' and schedule='*/5 * * * *')=1;
 insert into auth.users(id,email,email_confirmed_at) values(p,'fixture@example.invalid',now());
 insert into profiles(id) values(p);
 insert into tenants(id,slug) values(t,'cronfixture');
 begin
   insert into email_outbox(tenant_id,recipient,address_hash,kind,source_id)
     values(t,p,sha256('fixture'::bytea),'invoice',gen_random_uuid());
   assert (select count(*) from net.http_request_queue)=1;
   raise exception 'rollback';
 exception when raise_exception then null; end;
 assert not exists(select from net.http_request_queue);
 insert into email_outbox(tenant_id,recipient,address_hash,kind,source_id)
   values(t,p,sha256('fixture'::bytea),'trial',gen_random_uuid());
 assert not exists(select from net.http_request_queue);
 insert into email_outbox(tenant_id,recipient,address_hash,kind,source_id)
   select t,p,sha256('fixture'::bytea),'receipt',gen_random_uuid() from generate_series(1,3);
 assert (select count(*) from net.http_request_queue where headers->>'x-gymos-scheduler'=
  encode(extensions.hmac('gymos:mail-tick:'||(headers->>'x-gymos-nonce'),repeat('a',48),'sha256'),'hex'))=1;
end $$;
\i scripts/staging/stop-mail-scheduler.sql
do $$ begin assert not exists(select from cron.job where jobname='gymos-staging-mail'); end $$;
select 'Verified cron registration, pg_net rollback, coalescing, stop';
-- Run a fast local tick only after removing the five-minute schedule.
-- The container has no external network. Assert pg_cron executed the same SQL.
select cron.schedule('mail-test-tick','1 second','select gymos.request_mail_tick()');
do $$
begin
 for i in 1..60 loop
  exit when exists(select from cron.job_run_details d join cron.job j using(jobid)
   where j.jobname='mail-test-tick' and d.status='succeeded');
  perform pg_sleep(0.1);
 end loop;
 assert exists(select from cron.job_run_details d join cron.job j using(jobid)
   where j.jobname='mail-test-tick' and d.status='succeeded');
end $$;
select cron.unschedule('mail-test-tick');
select 'Verified actual accelerated pg_cron tick';

create or replace view vault.decrypted_secrets as select 'gymos_watch_tick' as name,repeat('b',64) as decrypted_secret;
set gymos.enable_staging_monitor='rvgwcajtzkzjhgdzggum';
\i scripts/staging/ops-monitor.sql
\i scripts/staging/start-monitor.sql
begin;
select gymos_watch.wake();
do $$ declare n uuid; begin
 select nonce into strict n from gymos_watch.tickets;
 assert exists(select from net.http_request_queue where headers->>'x-gymos-scheduler'=
  encode(extensions.hmac('gymos:monitor-tick:'||n::text,repeat('b',64),'sha256'),'hex'));
 assert gymos_watch.consume(n) and not gymos_watch.consume(n);
 assert not has_function_privilege('gymos_watch_worker','gymos_watch.wake()','EXECUTE');
 assert not has_function_privilege('gymos_runtime','gymos_watch.poll()','EXECUTE');
end $$;
set local role gymos_watch_worker;
do $$ declare a jsonb:=gymos_watch.poll(); begin
 assert a#>>'{operations,event}'='open' and a#>>'{mail,event}'='open';
 perform gymos_watch.ack('operations',(a#>>'{operations,incident}')::bigint,'open');
 assert gymos_watch.poll()='{}'::jsonb;
end $$;
reset role;
update automation_status set completed=now()-interval '2 minutes' where task='monitor';
do $$ declare a jsonb:=gymos_watch.poll(); begin
 assert a->>'operations' is null and a#>>'{mail,event}'='open';
 perform gymos_watch.ack('mail',(a#>>'{mail,incident}')::bigint,'open');
 perform mail_completed();
 update automation_status set completed=now()-interval '2 minutes' where task='monitor';
 a:=gymos_watch.poll();
 assert a->>'operations' is null and a#>>'{mail,event}'='recovered';
 perform gymos_watch.ack('mail',(a#>>'{mail,incident}')::bigint,'recovered');
 update automation_status set completed=now()-interval '2 minutes' where task='monitor';
 assert gymos_watch.poll()->>'mail' is null;
end $$;
rollback;
\i scripts/staging/stop-monitor.sql
select 'Verified independent mail recovery, retry and monitor access';

create or replace view vault.decrypted_secrets as select 'gymos_verify_tick' as name,repeat('c',64) as decrypted_secret;
set gymos.enable_test_verification='rvgwcajtzkzjhgdzggum';
\i scripts/staging/verify-billing.sql
begin;
do $$
declare t uuid:=(select id from tenants where slug='cronfixture'); p uuid:=(select id from profiles limit 1);
 plan uuid:=(select id from saas_plans where available limit 1); n uuid; ticket jsonb; k text;
begin
 insert into saas_subscriptions(tenant_id,plan_id) values(t,plan);
 insert into billing_intents(tenant_id,owner_id,plan_id,cycle,amount,state,account,provider_plan,provider_ref)
 values(t,p,plan,'monthly',100,'checkout','fixture','plan_fixture','sub_fixture');
 assert not has_function_privilege('gymos_verify_worker','gymos_verify.wake(text)','EXECUTE');
 assert not has_function_privilege('gymos_verify_worker','gymos.billing_work(text)','EXECUTE');
 assert not has_function_privilege('gymos_runtime','gymos_verify.take(uuid,text)','EXECUTE');
 assert not has_table_privilege('gymos_verify_worker','gymos.saas_payments','UPDATE');
 foreach k in array array['billing','settlement'] loop
  assert gymos_verify.wake(k) is not null;
  assert gymos_verify.wake(k) is null;
  select nonce into strict n from gymos_verify.runs where task=k;
  assert exists(select from net.http_request_queue where headers->>'x-gymos-scheduler'=
   encode(extensions.hmac('gymos:verify-tick:'||n::text,repeat('c',64),'sha256'),'hex'));
  set local role gymos_verify_worker;
  ticket:=gymos_verify.take(n,'fixture');
  assert ticket->>'task'=k and ticket#>>'{records,0,ref}'='sub_fixture';
  assert gymos_verify.take(n,'fixture') is null;
  assert not gymos_verify.finish(n,gen_random_uuid(),0);
  assert gymos_verify.finish(n,(ticket->>'receipt')::uuid,case when k='billing' then 0 else 2 end);
  assert not gymos_verify.finish(n,(ticket->>'receipt')::uuid,0);
  reset role;
 end loop;
 assert (select issues=2 from automation_status where task='settlement');
end $$;
commit;
\i scripts/staging/start-verification.sql
select 'Verified restricted Test verification, nonce replay, mismatch and schedules';
\i scripts/staging/stop-verification.sql
