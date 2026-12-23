set local search_path=gymos,pg_catalog,pg_temp;
alter table branches add column closed_before date;
alter table expenses add column paid_on date check(paid_on>=incurred_on);
create index on expenses(tenant_id,branch_id,paid_on) where paid_on is not null;
create index on invoices(tenant_id,branch_id,created_at);

-- Half-open branch calendar months. Reconstruct historical dues from dated entries.
create function period_totals(g uuid,b uuid,first_day date,zone_name text,only_invoice uuid)
 returns jsonb language sql stable set search_path=gymos,pg_catalog,pg_temp as $$
 with bounds as (
  select first_day::timestamp at time zone zone_name lo,
   (first_day+interval '1 month') at time zone zone_name hi
 ), bills as (
  select i.id,i.total,i.created_at from invoices i,bounds
  where i.tenant_id=g and i.branch_id=b and i.created_at<hi and (only_invoice is null or i.id=only_invoice)
 ), entries as (
  select id,created_at t,'issued' kind,total delta from bills
  union all select a.invoice,a.created_at,'adjusted',a.signed_delta from financial_adjustments a
    join bills i on i.id=a.invoice where a.tenant_id=g
  union all select a.invoice,p.created_at,'received',-a.amount from payment_allocations a
    join bills i on i.id=a.invoice join payments p on p.tenant_id=g and p.id=a.payment where a.tenant_id=g
  union all select r.invoice,r.created_at,'refunded',r.amount from refunds r
    join bills i on i.id=r.invoice where r.tenant_id=g
 ), balances as (
  select id,coalesce(sum(delta) filter(where t<lo),0) opening,
   coalesce(sum(delta) filter(where t>=lo and kind='issued'),0) issued,
   coalesce(sum(delta) filter(where t>=lo and kind='adjusted'),0) adjusted,
   coalesce(-sum(delta) filter(where t>=lo and kind='received'),0) received,
   coalesce(sum(delta) filter(where t>=lo and kind='refunded'),0) refunded,
   sum(delta) closing
  from entries,bounds where t<hi group by id
 ), amounts as (
  select coalesce(sum(opening),0) opening,coalesce(sum(issued),0) issued,
   coalesce(sum(adjusted),0) adjusted,coalesce(sum(received),0) received,
   coalesce(sum(refunded),0) refunded,coalesce(sum(closing),0) closing,
   count(*) filter(where closing<0 or opening+issued+adjusted-received+refunded<>closing) discrepancies
  from balances
 ), costs as (
  select coalesce(sum(amount) filter(where incurred_on>=first_day and incurred_on<first_day+interval '1 month'),0) incurred,
   coalesce(sum(amount) filter(where paid_on>=first_day and paid_on<first_day+interval '1 month'),0) paid
  from expenses where tenant_id=g and branch_id=b and only_invoice is null
 )
 select to_jsonb(a)||case when only_invoice is null then to_jsonb(c)||
  jsonb_build_object('netCash',received-refunded-paid) else '{}'::jsonb end from amounts a,costs c
$$;

alter function finance_command rename to finance_command_v8;
revoke execute on function finance_command_v8,period_totals from public,anon,authenticated,gymos_runtime;
create function finance_command(b uuid,c jsonb,request_id uuid) returns jsonb language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare g uuid:=scope(); op text:=c->>'op'; cutoff date; zone_name text; today date;
 first_day date; next_month date; result jsonb; prior finance_commands; fingerprint bytea;
 paid date; target uuid; bill uuid;
begin
 if op='list' then return finance_command_v8(b,c,request_id); end if;
 if (directory_access(b) and allowed(b,'payment.collect') and allowed(b,'contract.write')) is not true
  then raise insufficient_privilege; end if;
 if op in ('expense','payExpense','close') and allowed(b,'finance.write') is not true
  then raise insufficient_privilege; end if;
 if op='period' and (allowed(b,'finance.write') or allowed(b,'reports.branch')) is not true
  then raise insufficient_privilege; end if;
 -- A close waits for existing postings. Ordinary writers may run concurrently.
 if op='close' then perform pg_advisory_xact_lock(hashtextextended(b::text,24));
 else perform pg_advisory_xact_lock_shared(hashtextextended(b::text,24)); end if;
 select timezone,closed_before into strict zone_name,cutoff from branches where id=b and tenant_id=g and active;
 today:=(now() at time zone zone_name)::date;
 if op in ('expense','payExpense','close') then
  if request_id is null then raise invalid_parameter_value; end if;
  perform pg_advisory_xact_lock(hashtextextended(g::text||actor()::text||op||request_id::text,0));
  fingerprint:=sha256(convert_to(b::text||c::text,'UTF8'));
  select * into prior from finance_commands where tenant_id=g and actor_id=actor() and operation=op and request_key=request_id;
  if found then
   if prior.digest<>fingerprint then raise sqlstate 'P0409'; end if;
   return prior.outcome;
  end if;
 end if;
 if op in ('period','close') then
  first_day:=(c->>'month')::date;
  next_month:=(first_day+interval '1 month')::date;
  bill:=(c->>'invoice')::uuid;
  if first_day is null or extract(day from first_day)<>1 or first_day>today or
    (op='close' and (bill is not null or next_month>today or first_day<>cutoff))
   then raise sqlstate 'P0409'; end if;
  if bill is not null and not exists(select from invoices where tenant_id=g and branch_id=b and id=bill)
   then raise sqlstate 'P0404'; end if;
  result:=period_totals(g,b,first_day,zone_name,bill)||jsonb_build_object('month',first_day,
   'closed',op='close' or coalesce(next_month<=cutoff,false));
  if op='period' then return result; end if;
  if result->>'discrepancies'<>'0' or (result->>'received')::numeric<>(
   select coalesce(sum(amount),0) from payments where tenant_id=g and branch_id=b
    and created_at>=first_day::timestamp at time zone zone_name
    and created_at<next_month::timestamp at time zone zone_name)
   then raise sqlstate 'P0409'; end if;
  update branches set closed_before=next_month where tenant_id=g and id=b;
  target:=b;
 elsif op in ('expense','payExpense') then
  paid:=(c->>'paidOn')::date;
  if paid>today or paid<cutoff or (op='expense' and (c->>'date')::date<cutoff)
   then raise sqlstate 'P0409'; end if;
  if op='expense' then
   result:=finance_command_v8(b,c,request_id);
   if paid is not null then
    update expenses set paid_on=paid where tenant_id=g and branch_id=b and id=(result->>'id')::uuid;
   end if;
   return result;
  end if;
  update expenses set paid_on=paid where tenant_id=g and branch_id=b and id=(c->>'expense')::uuid
   and paid_on is null and paid is not null returning id into target;
  if not found then raise sqlstate 'P0409'; end if;
  result:=jsonb_build_object('id',target,'paidOn',paid);
 else
  if today<cutoff then raise sqlstate 'P0409'; end if;
  return finance_command_v8(b,c,request_id);
 end if;
 insert into audit_logs(tenant_id,actor,action,target) values(g,actor(),'finance.'||op,target);
 insert into finance_commands(tenant_id,branch_id,actor_id,operation,request_key,digest,outcome)
  values(g,b,actor(),op,request_id,fingerprint,result);
 return result;
exception when check_violation then raise sqlstate 'P0409';
end $$;
revoke execute on function finance_command from public,anon,authenticated;
grant execute on function finance_command to gymos_runtime;
create or replace function finance_view(b uuid,c jsonb) returns jsonb language plpgsql
 set search_path=gymos,pg_catalog,pg_temp as $$
declare g uuid:=scope(); who members; pending jsonb; rows_out jsonb; spending jsonb; summary jsonb;
 owner_access boolean:=allowed(b,'finance.write'); today date; outstanding numeric;
begin
 select (now() at time zone timezone)::date into strict today from branches where tenant_id=g and id=b;
 if owner_access or allowed(b,'reports.branch') then
  select jsonb_build_object(
   'collected',coalesce((select sum(amount) from payments where tenant_id=g and branch_id=b),0),
   'refunded',coalesce((select sum(r.amount) from refunds r join invoices i on i.tenant_id=r.tenant_id
      and i.id=r.invoice where i.tenant_id=g and i.branch_id=b),0),
   'spent',coalesce((select sum(amount) from expenses where tenant_id=g and branch_id=b),0)
  ) into summary;
 end if;
 if owner_access then
  select coalesce(jsonb_agg(q),'[]') into spending from (
   select e.id,e.paid_on,e.incurred_on,e.amount,e.reason,e.evidence,k.name from expenses e join expense_categories k
    on k.tenant_id=e.tenant_id and k.id=e.category where e.tenant_id=g and e.branch_id=b
    order by e.incurred_on desc,e.created_at desc limit 25) q;
 end if;
 if c?'number' then
  select * into who from members where tenant_id=g and branch_id=b and member_no=c->>'number';
  if not found then raise sqlstate 'P0404'; end if;
  select jsonb_build_object('id',m.id,'revision',m.revision,'terms',m.terms_snapshot,'start',m.start_date)
   into pending from memberships m where m.tenant_id=g and m.member_id=who.id and m.state='pending'
   and not exists(select from invoices where tenant_id=g and contract=m.id);
  select coalesce(sum(s.due),0) into outstanding from invoices i cross join lateral invoice_balance(i) s
   where i.tenant_id=g and i.branch_id=b and i.member_id=who.id;
  select coalesce(jsonb_agg(q),'[]') into rows_out from (
   select i.id,i.number,i.total,i.created_at,i.member_snapshot,k.description,k.tax,
    coalesce(cr.due_date,i.due_date) due_date,cr.id is not null as credited,
    case when s.due>0 then greatest(today-coalesce(cr.due_date,i.due_date),0) else 0 end overdue_days,
    contract_status(m,now()) status,s.due,s.net,s.revision,
    (select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'amount',a.amount,'receipt',p.receipt_no,
       'total',p.amount,'method',p.method,'reference',p.reference,'at',p.created_at,
       'refundable',a.amount-coalesce((select sum(amount) from refunds where tenant_id=g and allocation=a.id),0))
       order by p.receipt_no desc),'[]')
     from payment_allocations a join payments p on p.tenant_id=a.tenant_id and p.id=a.payment
     where a.tenant_id=g and a.invoice=i.id) payments,
    (select coalesce(jsonb_agg(jsonb_build_object('amount',amount,'reference',external_ref,
      'reason',reason,'at',created_at,'allocation',allocation) order by created_at desc),'[]')
     from refunds where tenant_id=g and invoice=i.id) refunds,
    (select coalesce(jsonb_agg(jsonb_build_object('amount',signed_delta,'reason',reason,'at',created_at)
       order by created_at desc),'[]') from financial_adjustments where tenant_id=g and invoice=i.id) adjustments
   from invoices i join memberships m on m.tenant_id=i.tenant_id and m.id=i.contract
   join invoice_items k on k.tenant_id=i.tenant_id and k.invoice=i.id
   left join invoice_credit cr on cr.tenant_id=i.tenant_id and cr.invoice=i.id
   cross join lateral invoice_balance(i) s
   where i.tenant_id=g and i.branch_id=b and i.member_id=who.id
   and (not(c?'before') or i.number<(c->>'before')::bigint)
   order by i.number desc limit 25) q;
 end if;
 return jsonb_build_object('today',today,'owner',owner_access,'summary',summary,'expenses',spending,
  'member',who.id,'name',who.name,'archived',who.status='archived','pending',pending,
  'outstanding',outstanding,'invoices',rows_out);
end $$;
