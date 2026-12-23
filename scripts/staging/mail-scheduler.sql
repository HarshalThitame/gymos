-- Explicitly authorized staging activation only. Never part of migration replay.
-- Install pg_cron and pg_net first. Vault must contain a dedicated random scheduler token.
begin;
do $$
begin
 if current_setting('gymos.enable_staging_mail',true) is distinct from 'rvgwcajtzkzjhgdzggum'
 or not exists(select from vault.decrypted_secrets where name='gymos_mail_tick'
   and decrypted_secret ~ '^[A-Za-z0-9_-]{43,128}$')
 then raise exception 'Staging scheduler not approved or configured'; end if;
end $$;
create or replace function gymos.request_mail_tick() returns bigint language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare secret text; nonce uuid:=gen_random_uuid(); signature text;
begin
 select decrypted_secret into strict secret from vault.decrypted_secrets where name='gymos_mail_tick';
 signature:=encode(extensions.hmac('gymos:mail-tick:'||nonce::text,secret,'sha256'),'hex');
 delete from limits where bucket like 'mail-tick:%' and until_at<=clock_timestamp();
 insert into limits values('mail-tick:'||nonce::text,1,clock_timestamp()+interval '60 seconds');
 return net.http_post(
  url:='https://rvgwcajtzkzjhgdzggum.supabase.co/functions/v1/mail-scheduler',
  headers:=jsonb_build_object('Content-Type','application/json','x-gymos-scheduler',signature,'x-gymos-nonce',nonce::text),
  body:='{}'::jsonb,timeout_milliseconds:=60000
 );
end $$;
create or replace function gymos.wake_mail_worker() returns trigger language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
begin
 -- pg_net dispatches on commit. Coalesce events from one business transaction.
 if current_setting('gymos.mail_woken',true) is distinct from 'yes' then
   perform request_mail_tick();
   perform set_config('gymos.mail_woken','yes',true);
 end if;
 return null;
exception when others then
 -- The durable outbox remains available to Cron even if immediate wake-up fails.
 raise warning 'Email wake-up unavailable. Awaiting scheduled dispatch.';
 return null;
end $$;
revoke all on function gymos.request_mail_tick(),gymos.wake_mail_worker()
 from public,anon,authenticated,gymos_runtime,gymos_mail,gymos_billing,gymos_receipts,gymos_monitor;
create or replace trigger immediate_mail after insert on gymos.email_outbox
 for each row when (new.kind not in ('dues','trial')) execute function gymos.wake_mail_worker();
select cron.schedule('gymos-staging-mail','*/5 * * * *','select gymos.request_mail_tick()');
commit;
