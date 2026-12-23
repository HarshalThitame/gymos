set local search_path=gymos,pg_catalog,pg_temp;
create role gymos_monitor login noinherit nobypassrls;
grant usage on schema gymos to gymos_monitor;

alter table billing_outbox add column disposition text check(disposition in ('matched','review')),
 add column checked_at timestamptz;
create index billing_unchecked on billing_outbox(id) where disposition is null;
create table automation_status(
 task text primary key check(task in ('billing','mail','settlement','monitor')),
 completed timestamptz not null default clock_timestamp(), issues bigint not null default 0
);
create table automation_incidents(
 id bigint generated always as identity primary key,
 opened timestamptz not null default clock_timestamp(), closed timestamptz,
 acknowledged timestamptz, recovered timestamptz
);
create unique index one_open_incident on automation_incidents((true)) where closed is null;
alter table automation_status enable row level security;
alter table automation_incidents enable row level security;
revoke all on automation_status,automation_incidents from public,anon,authenticated,gymos_runtime,gymos_mail,gymos_billing,gymos_monitor;

create function mail_completed() returns void language sql security definer
set search_path=gymos,pg_catalog,pg_temp as $$
 insert into automation_status(task) values('mail') on conflict(task) do update set completed=excluded.completed
$$;

create function billing_completed(acct text) returns integer language plpgsql security definer
set search_path=gymos,pg_catalog,pg_temp as $$
declare n integer;
begin
 with batch as (
 select o.id,case
 when o.action='attach' then o.reference=b.provider_ref
 when o.action in ('sync','cancelled') then length(o.reference)>0
 when o.action in ('paid','refund','dispute') then exists(
 select from saas_invoices i join saas_payments p on p.invoice=i.id and p.tenant_id=i.tenant_id
 where i.tenant_id=o.tenant_id and i.intent=o.intent and i.amount=p.amount and i.amount=b.amount
 and ((o.action='paid' and p.id=o.reference) or exists(
 select from saas_reversals r where r.tenant_id=p.tenant_id and r.payment=p.id
 and r.id=o.reference and r.kind=o.action and r.amount<=p.amount)))
 else false end ok
 from billing_outbox o join billing_intents b on b.tenant_id=o.tenant_id and b.id=o.intent
 where b.account=acct and o.disposition is null order by o.id limit 200 for update of o skip locked)
 update billing_outbox o set disposition=case when batch.ok then 'matched' else 'review' end,
 checked_at=clock_timestamp() from batch where batch.id=o.id;
 get diagnostics n=row_count;
 insert into automation_status(task) values('billing') on conflict(task) do update set completed=excluded.completed;
 return n;
end $$;

-- Restricted operator supplies a complete cumulative signed gross INR ledger.
create function reconcile_settlement(acct text, report_day date, entries jsonb) returns bigint
language plpgsql security definer set search_path=gymos,pg_catalog,pg_temp as $$
declare n bigint;
begin
 if report_day is distinct from (now() at time zone 'Asia/Kolkata')::date
 or jsonb_typeof(entries) is distinct from 'array' or jsonb_array_length(entries)>100000
 or not exists(select from billing_intents where account=acct)
 then raise sqlstate '22023'; end if;
 if exists(select from jsonb_to_recordset(entries) e(id text,paise text,currency text)
 group by id having count(*)>1 or id is null or not bool_and(coalesce(currency='INR' and paise ~ '^-?[1-9][0-9]{0,15}$',false)))
 then raise sqlstate '22023'; end if;
 with ledger as (
 select p.id,p.amount from billing_intents b join saas_invoices i on i.intent=b.id
 join saas_payments p on p.invoice=i.id where b.account=acct
 union all
 select r.id,-r.amount from billing_intents b join saas_invoices i on i.intent=b.id
 join saas_payments p on p.invoice=i.id join saas_reversals r on r.payment=p.id where b.account=acct)
 select count(*) into n from ledger l full join jsonb_to_recordset(entries) e(id text,paise bigint)
 on e.id=l.id where l.amount is distinct from e.paise;
 insert into automation_status(task,issues) values('settlement',n)
 on conflict(task) do update set completed=excluded.completed,issues=n;
 return n;
end $$;

create function monitor_tick() returns jsonb language plpgsql security definer
set search_path=gymos,pg_catalog,pg_temp as $$
declare problems bigint; item automation_incidents;
begin
 perform pg_advisory_xact_lock(290031);
 select 3-count(*) into problems from automation_status where task<>'monitor' and issues=0
 and completed>now()-case when task='settlement' then interval '26 hours' else interval '15 minutes' end;
 problems:=problems+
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

create function monitor_ack(target bigint,kind text) returns void language sql security definer
set search_path=gymos,pg_catalog,pg_temp as $$
 update automation_incidents set acknowledged=coalesce(acknowledged,clock_timestamp()),
 recovered=case when kind='recovered' then clock_timestamp() else recovered end
 where id=target and ((kind='open' and acknowledged is null) or
 (kind='recovered' and acknowledged is not null and closed is not null and recovered is null))
$$;
revoke all on function monitor_tick(),monitor_ack(bigint,text),billing_completed(text),mail_completed(),reconcile_settlement(text,date,jsonb)
 from public,anon,authenticated,gymos_runtime,gymos_mail,gymos_billing,gymos_monitor;
grant execute on function monitor_tick(),monitor_ack(bigint,text) to gymos_monitor;
grant execute on function billing_completed(text),reconcile_settlement(text,date,jsonb) to gymos_billing;
grant execute on function mail_completed() to gymos_mail;
