-- Operator diagnostics. Run only with authorized, complete visibility.
-- Fail on RLS filtering. Never return contacts, provider IDs or payloads.
\set ON_ERROR_STOP on
begin isolation level repeatable read read only;
set local row_security=off;
set local statement_timeout='10s';
set local search_path=gymos,pg_catalog,pg_temp;
select state, count(*) as events,
 max(extract(epoch from now()-created_at))::bigint as oldest_seconds
 from webhook_events where state in ('pending','review') group by state;
select state,count(*) as jobs,
 count(*) filter(where state='sending' and lease_until<now()) as expired_leases,
 count(*) filter(where state in ('queued','accepted') and run_at<=now()) as due
 from notification_jobs where state in ('queued','accepted','sending','uncertain','failed','bounced')
 group by state;
select count(*) as unmatched_invoices from saas_invoices i
 left join saas_payments p on p.tenant_id=i.tenant_id and p.invoice=i.id
 where p.id is null or p.amount<>i.amount;
with periods as (
 select i.intent,i.starts,i.ends,
 lag(i.ends) over(partition by i.intent order by i.starts) as previous_end
 from saas_invoices i
 join saas_payments p on p.invoice=i.id and p.tenant_id=i.tenant_id and p.amount=i.amount
 join billing_intents b on b.id=i.intent and b.tenant_id=i.tenant_id and b.amount=i.amount
 where not exists(select from saas_reversals r where r.payment=p.id)
)
select count(distinct intent) as paid_mandates,
 count(distinct intent) filter(where previous_end=starts) as mandates_with_consecutive_periods
 from periods;
select count(*) as payment_allocation_mismatches from (
 select p.id from payments p left join payment_allocations a
 on a.tenant_id=p.tenant_id and a.payment=p.id
 group by p.id,p.amount having p.amount<>coalesce(sum(a.amount),0)
) mismatches;
select status,day_used,daily_cap,month_used,monthly_cap,expires_at from mail_capacity;
select state,delivery,count(*) as jobs, count(*) filter(where state='queued' and run_at<=now()) as due
 from email_outbox group by state,delivery;
select task,completed,issues from automation_status order by task;
select disposition,count(*) from billing_outbox group by disposition;
select count(*) as pending_alerts from automation_incidents where acknowledged is null or (closed is not null and recovered is null);
rollback;
