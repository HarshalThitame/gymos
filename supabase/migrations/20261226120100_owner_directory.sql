set local search_path=gymos,pg_catalog,pg_temp;

-- Optional owner projection. Keep ordinary staff on the existing RLS directory.
create function owner_directory(b uuid, q text, state_filter text, task text, ordering text,
  cursor_no text, exporting boolean) returns jsonb language plpgsql stable security definer
  set search_path=gymos,pg_catalog,pg_temp as $$
declare
  g uuid:=scope(); zone_name text; today date; result jsonb;
begin
  if not exists(select from grants_for_actor() where branch=b and role_code='owner' and capability='reports.read')
    or directory_access(b) is not true or (exporting and allowed(b,'data.export') is not true)
    then raise insufficient_privilege; end if;
  if (length(q)<=100 and state_filter in ('active','archived','all')
      and task in ('all','eligible','ending','expired','dues','visited','ready')
      and ordering in ('number','name','end','dues') and exporting is not null
      and (cursor_no is null or (not exporting and cursor_no ~ '^[A-Z0-9][A-Z0-9_-]{0,31}$'))) is not true
    then raise sqlstate 'P0422'; end if;
  select timezone into strict zone_name from branches where tenant_id=g and id=b and active;
  today:=(statement_timestamp() at time zone zone_name)::date;

  with periods as (
    select m.member_id, m.start_date, m.end_exclusive-1 as last_day, m.terms_snapshot->>'code' as plan,
      contract_status(m,statement_timestamp()) as phase, m.id
    from memberships m where m.tenant_id=g and m.branch_id=b and m.state in ('paid','credit')
  ), chosen as (
    select distinct on (member_id) member_id, last_day, plan, phase
    from periods order by member_id,
      case phase when 'active' then 0 when 'frozen' then 1 when 'scheduled' then 2 else 3 end,
      case when phase='scheduled' then start_date end, last_day desc, id
  ), balances as (
    select i.member_id, sum(s.due) as due from invoices i cross join lateral invoice_balance(i) s
    where i.tenant_id=g and i.branch_id=b group by i.member_id
  ), visits as (
    select a.member_id, count(*) as visits from attendance_logs a
    where a.tenant_id=g and a.branch_id=b and a.in_at>=today::timestamp at time zone zone_name
      and a.in_at<(today+1)::timestamp at time zone zone_name group by a.member_id
  ), records as (
    select m.id,m.member_no,m.name,m.normalized_phone as phone,m.status,m.revision,
      p.last_day,p.phase,p.plan,coalesce(v.visits,0) as visits,coalesce(d.due,0) as due
    from members m left join chosen p on p.member_id=m.id
      left join balances d on d.member_id=m.id left join visits v on v.member_id=m.id
    where m.tenant_id=g and m.branch_id=b and (state_filter='all' or m.status=state_filter)
      and (strpos(lower(m.name),lower(q))>0 or strpos(m.member_no,upper(q))>0
        or strpos(m.normalized_phone,coalesce(nullif(translate(q,' ()-',''),''),q))>0)
  ), matches as (
    select *,row_number() over(order by
      case when ordering='name' then lower(name) end,
      case when ordering='end' then last_day end nulls last,
      case when ordering='dues' then due end desc,member_no) as pos
    from records where case task
      when 'eligible' then status='active' and phase='active'
      when 'ending' then last_day between today and today+6
      when 'expired' then phase='expired'
      when 'dues' then due>0
      when 'visited' then visits>0
      when 'ready' then status='active' and phase='active' and visits=0
      else true end
  ), boundary as (
    select case when cursor_no is null then 0 else
      (select pos from matches where member_no=cursor_no) end as start_at
  ), batch as (
    select * from matches where pos>(select start_at from boundary)
    order by pos limit case when exporting then 1001 else 26 end
  )
  select jsonb_build_object('today',today,'zone',zone_name,'total',(select count(*) from matches),
    'rows',coalesce(jsonb_agg(to_jsonb(batch)-'pos' order by pos),'[]'),
    'valid',(select start_at is not null from boundary)) into result from batch;
  if result->>'valid'='false' then raise sqlstate 'P0409'; end if;
  return result-'valid';
end $$;
revoke all on function owner_directory from public,anon,authenticated;
grant execute on function owner_directory to gymos_runtime;
