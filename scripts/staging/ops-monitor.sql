-- Install once, before deploying the worker. Activation is separate.
begin;
do $$
begin
 if current_setting('gymos.enable_staging_monitor',true) is distinct from 'rvgwcajtzkzjhgdzggum'
 or not exists(select from vault.decrypted_secrets where name='gymos_watch_tick'
    and decrypted_secret ~ '^[a-f0-9]{64}$') then raise exception 'Missing staging prerequisites'; end if;
end $$;
create schema gymos_watch;
revoke all on schema gymos_watch from public,anon,authenticated;
create role gymos_watch_worker login noinherit nobypassrls;
grant usage on schema gymos_watch to gymos_watch_worker;
create table gymos_watch.tickets(nonce uuid primary key, expires timestamptz not null);
create table gymos_watch.mail_incidents(
 id bigint generated always as identity primary key, opened timestamptz default now(),
 acknowledged timestamptz, closed timestamptz, recovered timestamptz
);
create unique index one_mail_incident on gymos_watch.mail_incidents((true)) where closed is null;
alter table gymos_watch.tickets enable row level security;
alter table gymos_watch.mail_incidents enable row level security;

create function gymos_watch.wake() returns bigint language plpgsql security definer
 set search_path=pg_catalog,pg_temp as $$
declare n uuid:=gen_random_uuid(); secret text;
begin
 select decrypted_secret into strict secret from vault.decrypted_secrets where name='gymos_watch_tick';
 delete from gymos_watch.tickets where expires<=clock_timestamp();
 if exists(select from gymos_watch.tickets) then return null; end if;
 insert into gymos_watch.tickets values(n,clock_timestamp()+interval '60 seconds');
 return net.http_post(url:='https://rvgwcajtzkzjhgdzggum.supabase.co/functions/v1/ops-monitor',
 headers:=jsonb_build_object('Content-Type','application/json','x-gymos-nonce',n::text,
 'x-gymos-scheduler',encode(extensions.hmac('gymos:monitor-tick:'||n::text,secret,'sha256'),'hex')),
 body:='{}'::jsonb,timeout_milliseconds:=45000);
end $$;

create function gymos_watch.consume(n uuid) returns boolean language plpgsql security definer
 set search_path=pg_catalog,pg_temp as $$
begin
 delete from gymos_watch.tickets where nonce=n and expires>clock_timestamp();
 return found;
end $$;

create function gymos_watch.poll() returns jsonb language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare ops jsonb; mail jsonb;
begin
 perform pg_advisory_xact_lock(290032);
 if exists(select from automation_status where task='monitor' and completed>clock_timestamp()-interval '60 seconds')
 then return '{}'::jsonb; end if;
 ops:=monitor_tick();
 if not exists(select from automation_status where task='mail' and issues=0 and completed>now()-interval '15 minutes')
 or exists(select from mail_capacity where status in ('low','expired','exhausted'))
 or exists(select from email_outbox where state='uncertain' or
   (state='queued' and run_at<now()-interval '15 minutes') or
   (state='sending' and lease_until<now()) or
   (state='accepted' and delivery is null and run_at<now()-interval '24 hours') or
   (created_at>=now()-interval '24 hours' and (state='failed' or delivery in ('failed','complained','bounced','suppressed','delayed'))))
 or exists(select from notification_jobs where state in ('uncertain','failed') or
   (state='sending' and lease_until<now()) or (state in ('queued','accepted') and run_at<now()-interval '15 minutes')
   or (state='accepted' and created_at<now()-interval '24 hours')) then
   insert into gymos_watch.mail_incidents default values on conflict do nothing;
 else
   update gymos_watch.mail_incidents set closed=clock_timestamp() where closed is null;
 end if;
 select jsonb_build_object('incident',id::text,'event',case when acknowledged is null then 'open' else 'recovered' end)
 into mail from gymos_watch.mail_incidents where acknowledged is null or (closed is not null and recovered is null)
 order by id limit 1;
 return jsonb_build_object('operations',ops,'mail',mail);
end $$;

create function gymos_watch.ack(channel text,target bigint,kind text) returns void language plpgsql security definer
 set search_path=pg_catalog,pg_temp as $$
begin
 if channel='operations' then perform gymos.monitor_ack(target,kind);
 elsif channel='mail' then
  update gymos_watch.mail_incidents set acknowledged=coalesce(acknowledged,clock_timestamp()),
    recovered=case when kind='recovered' then clock_timestamp() else recovered end
  where id=target and ((kind='open' and acknowledged is null) or
   (kind='recovered' and acknowledged is not null and closed is not null and recovered is null));
 end if;
end $$;
revoke all on all functions in schema gymos_watch from public,anon,authenticated;
grant execute on function gymos_watch.consume(uuid),gymos_watch.poll(),gymos_watch.ack(text,bigint,text) to gymos_watch_worker;
commit;
