-- A provider can collect the next cycle before its start. Never authorize
-- a future first cycle or bridge a gap in coverage.
set local search_path=gymos,pg_catalog,pg_temp;
do $$
declare src text; patched text;
begin
 src:=pg_get_functiondef('billing_post(text,jsonb)'::regprocedure);
 patched:=replace(src,'or first_at>now() or last_at<=first_at',
 $gate$or last_at<=first_at or (first_at>now() and not (
    exists(select from saas_invoices f where f.id=inv and f.intent=i.id)
    or (i.state='running' and s.status in ('active','past_due') and s.plan_id=i.plan_id
     and s.paid_until is not distinct from first_at
     and exists(select from saas_invoices f join saas_payments p
       on p.tenant_id=f.tenant_id and p.invoice=f.id
       where f.tenant_id=i.tenant_id and f.intent=i.id and f.ends=first_at
        and f.amount=i.amount and p.amount=f.amount
        and not exists(select from saas_reversals r where r.payment=p.id)))
   ))$gate$);
 if src=patched then raise exception 'Unexpected renewal period gate'; end if;
 execute patched;
end $$;
