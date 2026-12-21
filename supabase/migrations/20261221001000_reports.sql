set local search_path=gymos,pg_catalog,pg_temp;

create index on refunds(tenant_id,created_at,invoice);
create index on invoices(tenant_id,branch_id,created_at);
create index on memberships(tenant_id,branch_id,start_date,member_id)
 where state in ('paid','credit');

-- Stable gives the daily series and current balances one statement snapshot.
create function branch_report(b uuid,first_day date,last_day date)
 returns jsonb language plpgsql stable security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare
 g uuid:=scope(); z text; today date; lo timestamptz; hi timestamptz;
 days jsonb; eligible bigint; ending bigint; dues numeric;
begin
 if not directory_access(b) or not (allowed(b,'reports.read') or allowed(b,'reports.branch'))
 then raise insufficient_privilege; end if;
 select timezone into strict z from branches where tenant_id=g and id=b and active;
 today:=(statement_timestamp() at time zone z)::date;
 if first_day is null and last_day is null then
  first_day:=today-6; last_day:=today;
 end if;
 if first_day is null or last_day is null or first_day<date '2000-01-01'
  or last_day>date '2099-12-31' or last_day-first_day not between 0 and 91
 then raise sqlstate 'P0422'; end if;
 lo:=first_day::timestamp at time zone z;
 hi:=(last_day+1)::timestamp at time zone z;

 -- Count each receipt once, independent of how it was allocated.
 with facts(d,gross,refunds,expenses,sales,visits,renewals) as (
  select (created_at at time zone z)::date,amount,0,0,0,0,0
  from payments where tenant_id=g and branch_id=b and created_at>=lo and created_at<hi
  union all
  select (r.created_at at time zone z)::date,0,r.amount,0,0,0,0
  from refunds r join invoices i on i.tenant_id=r.tenant_id and i.id=r.invoice
  where r.tenant_id=g and i.branch_id=b and r.created_at>=lo and r.created_at<hi
  union all
  select incurred_on,0,0,amount,0,0,0 from expenses
  where tenant_id=g and branch_id=b and incurred_on between first_day and last_day
  union all
  select (created_at at time zone z)::date,0,0,0,total,0,0 from invoices
  where tenant_id=g and branch_id=b and created_at>=lo and created_at<hi
  union all
  select (in_at at time zone z)::date,0,0,0,0,1,0 from attendance_logs
  where tenant_id=g and branch_id=b and in_at>=lo and in_at<hi
  union all
  select m.start_date,0,0,0,0,0,1 from memberships m
  where m.tenant_id=g and m.branch_id=b and m.state in ('paid','credit')
   and m.start_date between first_day and last_day and exists(
    select from memberships prior where prior.tenant_id=g and prior.branch_id=b
     and prior.member_id=m.member_id and prior.state in ('paid','credit')
     and prior.end_exclusive<=m.start_date)
 ), daily as (
  select first_day+n as day,coalesce(sum(gross),0) gross,coalesce(sum(refunds),0) refunds,
   coalesce(sum(expenses),0) expenses,coalesce(sum(sales),0) sales,
   coalesce(sum(visits),0) visits,coalesce(sum(renewals),0) renewals
  from generate_series(0,last_day-first_day) n left join facts on d=first_day+n
  group by n
 )
 select jsonb_agg(to_jsonb(daily)||jsonb_build_object('net',gross-refunds) order by day)
 into days from daily;

 select count(distinct m.member_id) filter(where contract_status(m,statement_timestamp())='active'),
  count(*) filter(where m.end_exclusive between today+1 and today+7)
 into eligible,ending from memberships m join members u on u.tenant_id=m.tenant_id and u.id=m.member_id
 where m.tenant_id=g and m.branch_id=b and u.status='active' and m.state in ('paid','credit')
  and m.end_exclusive>today;
 select coalesce(sum(s.due),0) into dues from invoices i cross join lateral invoice_balance(i) s
 where i.tenant_id=g and i.branch_id=b;
 return jsonb_build_object('zone',z,'today',today,'days',days,'eligible',eligible,'ending',ending,'dues',dues);
end $$;
revoke all on function branch_report from public,anon,authenticated;
grant execute on function branch_report to gymos_runtime;
