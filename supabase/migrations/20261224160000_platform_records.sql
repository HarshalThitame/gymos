set local search_path=gymos,pg_catalog,pg_temp;

create index platform_ticket_status on support_tickets(closed,updated desc,id);
create index platform_lead_history on sales_activities(lead,occurred_at desc,id desc);
create index platform_thread_history on support_messages(tenant_id,ticket,sent_at desc,id desc);

create function platform_records(c jsonb) returns jsonb language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare
 op text:=c->>'op'; kind text:=c->>'kind'; k uuid; n integer; result jsonb;
 term text:=lower(trim(c->>'search')); state_filter text:=c->>'status';
 start_day date; end_day date; who uuid; action_term text:=lower(trim(c->>'action'));
 stamp timestamptz; last_id uuid;
begin
 if current_setting('gymos.host',true) is distinct from '@platform' or elevated() is not true
  or not exists(select from auth.users where id=actor() and deleted_at is null and email_confirmed_at is not null
   and (banned_until is null or banned_until<=now())) then raise insufficient_privilege; end if;
 perform 1 from platform_admins where profile_id=actor() for share;
 if not found or c->>'tab' is distinct from 'records' then raise insufficient_privilege; end if;

 if op='history' then
  k:=(c->>'id')::uuid;
  stamp:=(c#>>'{before,at}')::timestamptz;
  last_id:=(c#>>'{before,id}')::uuid;
  if k is null or (stamp is null)<>(last_id is null) or kind is null or kind not in ('gym','lead','ticket')
   then raise sqlstate 'P0422'; end if;
  insert into platform_audit(actor,action,target) values(actor(),kind||'.history',k);
  with events as (
   select id,created_at as at,action as label,reason as body,actor as operator from platform_audit
    where kind='gym' and target=k and action in ('tenants.suspend','tenants.restore')
     and (stamp is null or (created_at,id)<(stamp,last_id))
   union all
   select id,occurred_at,stage,outcome,null::uuid from sales_activities
    where kind='lead' and lead=k and (stamp is null or (occurred_at,id)<(stamp,last_id))
   union all
   select m.id,m.sent_at,case when m.staff then 'GYMOS' else 'Gym' end,m.body,null::uuid
    from support_messages m join support_tickets t on (t.tenant_id,t.id)=(m.tenant_id,m.ticket)
    where kind='ticket' and t.id=k and (stamp is null or (m.sent_at,m.id)<(stamp,last_id))
   order by at desc,id desc limit 21
  ) select jsonb_build_object('rows',coalesce(jsonb_agg(e order by e.at desc,e.id desc),'[]'::jsonb))
    into result from events e;
  return result;
 end if;
 n:=(c->>'page')::integer;
 if (n between 0 and 100000 and length(term)<=100) is not true then raise sqlstate 'P0422'; end if;
 if op='ticketSearch' and state_filter in ('all','open','closed') then
  insert into platform_audit(actor,action) values(actor(),'support.list');
  with matches as (
   select a.id,a.tenant_id,b.slug,a.subject,a.closed,a.revision,a.updated
   from support_tickets a join tenants b on b.id=a.tenant_id
   where (state_filter='all' or a.closed=(state_filter='closed'))
    and (term='' or strpos(lower(a.subject),term)>0 or strpos(lower(b.slug),term)>0 or strpos(a.id::text,term)>0)
  ), page_rows as (select * from matches order by updated desc,id limit 21 offset n*20)
  select jsonb_build_object('matched',(select count(*) from matches),'rows',coalesce(jsonb_agg(
   (to_jsonb(p)-'tenant_id')||jsonb_build_object('messages',coalesce((select jsonb_agg(to_jsonb(m)-'id' order by sent_at,id)
    from (select staff,body,sent_at,id from support_messages where tenant_id=p.tenant_id and ticket=p.id
     order by sent_at desc,id desc limit 30)m),'[]'::jsonb)) order by updated desc,id),'[]'::jsonb))
   into result from page_rows p;
 elsif op='auditSearch' then
  start_day:=nullif(c->>'from','')::date; end_day:=nullif(c->>'to','')::date;
  who:=nullif(c->>'operator','')::uuid;
  if action_term is null or length(action_term)>80 or start_day>end_day then raise sqlstate 'P0422'; end if;
  if n=0 then insert into platform_audit(actor,action) values(actor(),'audit.list'); end if;
  with matches as (
   select id,actor,action,target,reason,created_at from platform_audit
   where (start_day is null or created_at>=start_day::timestamp at time zone 'Asia/Kolkata')
    and (end_day is null or created_at<(end_day+1)::timestamp at time zone 'Asia/Kolkata')
    and (who is null or actor=who) and (action_term='' or strpos(lower(action),action_term)>0)
    and (term='' or strpos(target::text,term)>0 or strpos(lower(reason),term)>0 or strpos(id::text,term)>0)
  )
  select jsonb_build_object('matched',(select count(*) from matches),
   'rows',coalesce(jsonb_agg(p order by created_at desc,id desc),'[]'::jsonb))
   into result from (select * from matches order by created_at desc,id desc limit 21 offset n*20)p;
 else raise sqlstate 'P0422'; end if;
 return result;
end $$;
revoke all on function platform_records(jsonb) from public,anon,authenticated;
grant execute on function platform_records(jsonb) to gymos_runtime;
