-- Restricted database operator only. Record the incident and independent
-- verification in the operator log before running. Preserve original attempts.
\set ON_ERROR_STOP on
begin;
set local search_path=gymos,pg_catalog,pg_temp;
set local lock_timeout='3s';
with selected as (
 update webhook_events w set state='pending',retry_at=clock_timestamp()
 where w.account=:'account' and w.event_id=:'receipt' and w.digest=:'digest'
 and w.state='review' and (
 (w.data->>'kind' like 'subscription.%' and exists (
 select from billing_intents b where b.account=w.account
 and b.provider_ref=w.data->>'ref' and b.state<>'ended'))
 or (w.data->>'kind' in ('refund','dispute') and exists (
 select from saas_payments p join saas_invoices i on i.id=p.invoice
 join billing_intents b on b.id=i.intent where b.account=w.account and p.id=w.data->>'payment')))
 returning 1)
select count(*) as receipts_requeued from selected;
commit;
