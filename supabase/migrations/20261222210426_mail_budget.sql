set local search_path=gymos,pg_catalog,pg_temp;

-- Operator supplies the GYMOS allocation after reserving capacity for other senders.
create table mail_budget(
 singleton boolean primary key default true check(singleton),
 daily_cap integer not null default 0 check(daily_cap>=0),
 monthly_cap integer not null default 0 check(monthly_cap>=daily_cap),
 reviewed_at timestamptz, expires_at timestamptz,
 check((reviewed_at is null and expires_at is null) or
  (reviewed_at is not null and expires_at is not null and expires_at>reviewed_at
   and expires_at<=reviewed_at+interval '24 hours'))
);
insert into mail_budget default values;
create table mail_reservations(
 id bigint generated always as identity primary key,
 reserved_at timestamptz not null default clock_timestamp(),
 channel text not null check(channel in ('renewal','outbox'))
);
create index mail_reserved_time on mail_reservations(reserved_at);
alter table mail_budget enable row level security;
alter table mail_reservations enable row level security;
revoke all on mail_budget,mail_reservations from public,anon,authenticated,gymos_runtime,gymos_mail,gymos_monitor,gymos_receipts,gymos_billing;

-- Rolling windows deliberately avoid assumptions about provider reset time.
create view mail_capacity as
 select b.daily_cap,b.monthly_cap,b.expires_at,c.day_used,c.month_used,
 case when b.reviewed_at is null or b.reviewed_at>clock_timestamp() or b.daily_cap=0 then 'paused'
 when b.expires_at<=clock_timestamp() then 'expired'
 when c.day_used>=b.daily_cap or c.month_used>=b.monthly_cap then 'exhausted'
 when c.day_used*5>=b.daily_cap::bigint*4 or c.month_used*5>=b.monthly_cap::bigint*4 then 'low'
 else 'ready' end status
 from mail_budget b cross join lateral (
 select count(*) filter(where reserved_at>=statement_timestamp()-interval '24 hours') day_used,
 count(*) month_used from mail_reservations where reserved_at>=statement_timestamp()-interval '744 hours'
 ) c;
revoke all on mail_capacity from public,anon,authenticated,gymos_runtime,gymos_mail,gymos_monitor,gymos_receipts,gymos_billing;

-- Serialize only the short claim transaction. A committed attempt consumes a slot
-- even on crash, rejection or later cancellation. No provider IO holds this lock.
create function mail_slot() returns boolean language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
begin
 perform 1 from mail_budget where singleton for update;
 return found and exists(select from mail_capacity where status in ('ready','low'));
end $$;
revoke all on function mail_slot() from public,anon,authenticated,gymos_mail,gymos_runtime;

create or replace function email_claim() returns jsonb language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare j email_outbox;
begin
 with expired as (
 select id from email_outbox where state='sending' and lease_until<=clock_timestamp()
 order by lease_until limit 50 for update skip locked
 ), held as (
 update email_outbox o set state='uncertain',lease=null,lease_until=null
 from expired e where o.id=e.id returning o.id,o.attempt
 )
 update email_attempts a set outcome='uncertain',finished_at=clock_timestamp()
 from held h where (a.job,a.attempt)=(h.id,h.attempt);
 if not mail_slot() then return null; end if;
 select * into j from email_outbox where state='queued' and run_at<=clock_timestamp()
 order by run_at,id limit 1 for update skip locked;
 if not found then return null; end if;
 update email_outbox set state='sending',attempt=attempt+1,lease=gen_random_uuid(),
 lease_until=clock_timestamp()+interval '60 seconds' where id=j.id returning * into j;
 insert into mail_reservations(channel) values('outbox');
 insert into email_attempts(job,attempt) values(j.id,j.attempt);
 return jsonb_build_object('id',j.id,'lease',j.lease);
end $$;

create or replace function claim_renewal() returns uuid language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare target uuid;
begin
 if not mail_slot() then return null; end if;
 select id into target from notification_jobs where state='queued' and run_at<=now()
 order by run_at,id limit 1 for update skip locked;
 update notification_jobs set state='sending',attempt=attempt+1,lease_until=now()+interval '60 seconds' where id=target;
 if target is not null then insert into mail_reservations(channel) values('renewal'); end if;
 return target;
end $$;

create or replace function monitor_tick() returns jsonb language plpgsql security definer
set search_path=gymos,pg_catalog,pg_temp as $$
declare problems bigint; item automation_incidents;
begin
 perform pg_advisory_xact_lock(290031);
 select 3-count(*) into problems from automation_status where task<>'monitor' and issues=0
 and completed>now()-case when task='settlement' then interval '26 hours' else interval '15 minutes' end;
 problems:=problems+
 (select count(*) from mail_capacity where status in ('low','expired','exhausted'))+
 (select count(*) from email_outbox where state='uncertain' or
   (state='queued' and run_at<now()-interval '15 minutes') or
   (state='sending' and lease_until<now()) or
   (state='accepted' and delivery is null and run_at<now()-interval '24 hours') or
   (created_at>=now()-interval '24 hours' and (state='failed' or delivery in ('failed','complained','bounced','suppressed','delayed'))))+

 (select count(*) from webhook_events where state='review' or (state='pending' and created_at<now()-interval '15 minutes'))+
 (select count(*) from notification_jobs where state in ('uncertain','failed') or
 (state='sending' and lease_until<now()) or (state in ('queued','accepted') and run_at<now()-interval '15 minutes')
 or (state='accepted' and created_at<now()-interval '24 hours'))+
 (select count(*) from billing_outbox where disposition='review' or (disposition is null and created_at<now()-interval '15 minutes'))+
 (select count(*) from billing_intents where state in ('creating','queued') and created_at<now()-interval '15 minutes')+
 (select count(*) from saas_invoices i left join saas_payments p on p.invoice=i.id where p.amount is distinct from i.amount);
 insert into automation_status(task,issues) values('monitor',problems)
 on conflict(task) do update set completed=excluded.completed,issues=excluded.issues;
 if problems>0 then
 insert into automation_incidents default values on conflict do nothing;
 else
 update automation_incidents set closed=clock_timestamp() where closed is null;
 end if;
 select * into item from automation_incidents where acknowledged is null or (closed is not null and recovered is null)
 order by id limit 1;
 if found then return jsonb_build_object('incident',item.id::text,'event',
 case when item.acknowledged is null then 'open' else 'recovered' end); end if;
 return null;
end $$;

alter function email_center(text,text,boolean) rename to email_center_base;
revoke all on function email_center_base(text,text,boolean) from public,anon,authenticated,gymos_runtime;
create function email_center(audience text, operation text, choice boolean)
 returns jsonb language plpgsql security definer set search_path=gymos,pg_catalog,pg_temp as $$
declare summary jsonb;
begin
 summary:=email_center_base(audience,operation,choice);
 if audience='platform' then
  summary:=summary||jsonb_build_object('capacity',(select to_jsonb(c) from mail_capacity c),
   'incident',exists(select from automation_incidents where closed is null),
   'checked',(select completed from automation_status where task='monitor'));
 end if;
 return summary;
end $$;
revoke all on function email_center(text,text,boolean) from public,anon,authenticated;
grant execute on function email_center(text,text,boolean) to gymos_runtime;
