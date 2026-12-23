set local search_path=gymos,pg_catalog,pg_temp;
create index dashboard_registrations on members(tenant_id,branch_id,created_at);
create index dashboard_growth on tenants(created_at);
create index dashboard_conversions on sales_leads(converted_at) where converted_at is not null;
create index dashboard_failures on webhook_events(created_at) where data->>'kind'='payment.failed';
create index dashboard_expiry on memberships(tenant_id,branch_id,end_exclusive,id) where state in ('paid','credit');

create function dashboard(v text,b uuid,d1 date,d2 date,after_at timestamptz,after_id uuid)
returns jsonb language plpgsql security definer set search_path=gymos,pg_catalog,pg_temp as $$
declare
 g uuid:=scope(); z text:='Asia/Kolkata'; today date; lo timestamptz; hi timestamptz;
 metrics jsonb; rows_json jsonb; series jsonb:='[]'; rep jsonb; p date; m uuid; portal jsonb;
 due bigint; failures bigint; platform boolean:=coalesce(current_setting('gymos.host',true)='@platform',false);
begin
 if v is null or platform<>(v='platform') or (platform and b is not null) then raise insufficient_privilege; end if;
 if platform then
  metrics:=operations('{"op":"list","tab":"tenants","page":0}')->'summary';
 else
  if not exists(select from grants_for_actor() where branch=b and role_code=v and capability=case v
   when 'owner' then 'reports.read' when 'manager' then 'reports.branch' when 'reception' then 'member.write'
   when 'trainer' then 'fitness.coach' when 'member' then 'self.read' end)
   then raise insufficient_privilege; end if;
  select timezone into strict z from branches where tenant_id=g and id=b and active;
 end if;
 today:=(statement_timestamp() at time zone z)::date;
 if d1 is null and d2 is null then d1:=today-6; d2:=today; end if;
 if d1 is null or d2 is null or d1<date '2000-01-01' or d2>date '2099-12-31'
 or d2-d1 not between 0 and 365 or (after_at is null)<>(after_id is null)
 or (platform and after_id is not null) then raise sqlstate 'P0422'; end if;
 lo:=d1::timestamp at time zone z; hi:=(d2+1)::timestamp at time zone z;
 if platform then
  -- This source measures observed, signed, subscription-linked failures only.
  select count(distinct (w.account,w.data->>'invoice')) into failures
  from webhook_events w join billing_intents i on i.account=w.account and i.provider_ref=w.data->>'ref'
  where w.data->>'kind'='payment.failed' and w.data->>'invoice' like 'inv_%'
    and w.created_at>=lo and w.created_at<hi;
  metrics:=metrics||jsonb_build_object('openTickets',(select count(*) from support_tickets where not closed),
   'conversions',(select count(*) from sales_leads where converted_at>=lo and converted_at<hi),
   'observedFailedInvoices',nullif(failures,0),
   'registrations',(select count(*) from tenants where created_at>=lo and created_at<hi));
  select jsonb_agg(jsonb_build_object('day',d1+n,'registrations',coalesce(total,0)) order by n)
   into series from generate_series(0,d2-d1) n left join
   (select (created_at at time zone z)::date as day,count(*) total from tenants
    where created_at>=lo and created_at<hi group by 1) counts on day=d1+n;
 elsif v in ('owner','manager','reception') then
  if not directory_access(b) then raise insufficient_privilege; end if;
  if lead_access(b) then
   select count(*) into due from lead_followups f join leads l on l.tenant_id=f.tenant_id and l.id=f.lead
    where f.tenant_id=g and l.branch_id=b and f.closed_at is null and f.due_at<=statement_timestamp()
    and l.stage not in ('lost','converted');
  end if;
  metrics:=jsonb_build_object('followupsDue',due);
  if v<>'reception' then
   p:=d1;
   while p<=d2 loop
    rep:=branch_report(b,p,least(p+91,d2));
    series:=series||(rep->'days'); p:=p+92;
   end loop;
   select metrics||jsonb_build_object('members',(select count(*) from members where tenant_id=g and branch_id=b and status='active'),
    'registrations',(select count(*) from members where tenant_id=g and branch_id=b and created_at>=lo and created_at<hi),
    'eligible',rep->'eligible','dues',rep->'dues','ending',rep->'ending',
    'gross',sum(gross),'refunds',sum(refunds),'net',sum(net),'expenses',sum(expenses),
    'sales',sum(sales),'visits',sum(visits),'renewals',sum(renewals))
   into metrics from jsonb_to_recordset(series) x(gross bigint,refunds bigint,net bigint,expenses bigint,sales bigint,visits bigint,renewals bigint);
  end if;
  -- Open renewal work excludes a consecutive committed successor.
  select jsonb_agg(q order by q.at,q.id) into rows_json from (
   select x.end_exclusive::timestamp at time zone z as at,x.id,u.member_no as member,x.end_exclusive-1 as last
   from memberships x join members u on u.tenant_id=x.tenant_id and u.id=x.member_id and u.branch_id=b
   where x.tenant_id=g and x.branch_id=b and u.status='active' and x.state in ('paid','credit')
   and x.end_exclusive between today+1 and today+7
   and (after_id is null or (x.end_exclusive::timestamp at time zone z,x.id)>(after_at,after_id))
   and not exists(select from memberships s where s.tenant_id=g and s.branch_id=b and s.member_id=x.member_id
    and s.state in ('paid','credit') and s.start_date=x.end_exclusive)
   order by x.end_exclusive,x.id limit 21) q;
 elsif v='trainer' then
  if coalesce(trial_limit(g,'pwa'),0)<=0 then raise insufficient_privilege; end if;
  with roster as (
   select a.id,a.starts_on::timestamp at time zone z as at,u.member_no as member,a.end_exclusive-1 as last
   from trainer_assignments a join members u on u.tenant_id=g and u.branch_id=b and u.id=a.member_id
   join tenant_users t on t.tenant_id=g and t.id=a.trainer_id join roles r on r.id=t.role_id
   where a.tenant_id=g and a.branch_id=b and t.active and t.profile_id=actor() and r.code='trainer'
   and a.revoked_at is null and today>=a.starts_on and today<a.end_exclusive and u.status='active'
  ), latest as (
   select distinct on (f.assignment_id,f.kind) f.* from fitness_plans f join roster a on a.id=f.assignment_id
    where f.tenant_id=g and f.branch_id=b order by f.assignment_id,f.kind,f.revision desc
  )
  select jsonb_build_object('assigned',(select count(*) from roster),
   'drafts',(select count(*) from latest where not published),
   'scheduledWorkouts',(select count(*) from latest where published and kind='workout' and effective_on between d1 and d2),
   'workoutDays',(select count(distinct (e.assignment_id,e.recorded_on)) from fitness_entries e join roster a on a.id=e.assignment_id
    where e.tenant_id=g and e.branch_id=b and e.metric='workout' and e.recorded_on between d1 and d2)),
   (select jsonb_agg(q order by q.at,q.id) from (select * from roster where after_id is null or (at,id)>(after_at,after_id)
    order by at,id limit 21) q) into metrics,rows_json;
 else
  if portal_branch() is distinct from b then raise insufficient_privilege; end if;
  portal:=member_portal();
  select id into strict m from members where tenant_id=g and branch_id=b and profile_id=actor() and status='active';
  metrics:=jsonb_build_object('dues',portal->'dues','pass',portal->'pass','scan',portal->'scan',
   'remainingDates',case when portal#>>'{pass,status}'='active' then greatest(0,(portal#>>'{pass,last}')::date-today+1) else 0 end);
  select jsonb_agg(q order by q.at desc,q.id desc) into rows_json from (
   select * from (
    select in_at as at,id,'visit' as kind,out_at as departure,null::text receipt,null::bigint amount,null::numeric refunded
     from attendance_logs where tenant_id=g and branch_id=b and member_id=m and in_at>=lo and in_at<hi
    union all
    select t.created_at,t.id,'receipt',null,t.receipt_no::text,t.amount,
     (select coalesce(sum(r.amount),0) from payment_allocations a join refunds r on r.tenant_id=g and r.allocation=a.id and r.invoice=a.invoice
      where a.tenant_id=g and a.payment=t.id)
     from payments t where t.tenant_id=g and t.branch_id=b and t.member_id=m and t.created_at>=lo and t.created_at<hi
   ) history where after_id is null or (at,id)<(after_at,after_id)
   order by at desc,id desc limit 21) q;
 end if;
 rows_json:=coalesce(rows_json,'[]');
 return jsonb_build_object('view',v,'branch',b,'asOf',statement_timestamp(),'zone',z,'today',today,
 'from',d1,'to',d2,'unit','INR-paise','source','database','metrics',metrics,'days',series,
 'rows',rows_json-20,'next',case when jsonb_array_length(rows_json)>20 then
 jsonb_build_object('at',rows_json#>'{19,at}','id',rows_json#>'{19,id}') end);
end $$;
revoke all on function dashboard from public,anon,authenticated,gymos_mail,gymos_billing,gymos_monitor;
grant execute on function dashboard to gymos_runtime;
