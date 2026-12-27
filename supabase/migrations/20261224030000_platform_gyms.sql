set local search_path=gymos,pg_catalog,pg_temp;

create index platform_access_history on platform_audit(target,created_at desc,id desc)
 where action in ('tenants.suspend','tenants.restore');

create function platform_gyms(c jsonb) returns jsonb
language plpgsql security definer set search_path=gymos,pg_catalog,pg_temp as $$
declare
 k uuid; result jsonb; page_no integer; term text; access_filter text; ordering text; trials_only boolean;
begin
 if current_setting('gymos.host',true) is distinct from '@platform'
    or elevated() is not true or not exists(select from auth.users where id=actor()
       and deleted_at is null and email_confirmed_at is not null)
 then raise insufficient_privilege; end if;
 perform 1 from platform_admins where profile_id=actor() for share;
 if not found then raise insufficient_privilege; end if;
 if c->>'tab' is distinct from 'gyms' then raise insufficient_privilege; end if;
 if c->>'op'='gymDetail' then
   k:=(c->>'id')::uuid;
   if k is null then raise sqlstate 'P0422'; end if;
 elsif c->>'op'='gymDirectory' then
   page_no:=(c->>'page')::int; term:=lower(btrim(c->>'search'));
   access_filter:=c->>'access'; ordering:=c->>'sort'; trials_only:=(c->>'trials')::boolean;
   if (page_no between 0 and 100000 and length(term)<=80
       and access_filter in ('all','enabled','suspended')
       and ordering in ('newest','oldest','name','slug')
       and trials_only is not null) is not true then raise sqlstate 'P0422'; end if;
 else raise sqlstate 'P0422'; end if;

 insert into platform_audit(actor,action,target)
 values(actor(),case when k is null then 'gyms.directory' else 'gyms.details' end,k);

 -- Only page-sized records cross the service boundary. No private columns in the list.
 with base as not materialized (
   select t.id,t.revision,t.slug,t.active,t.created_at,nullif(trim(b.display_name),'') as name,
    s.status,s.trial_end,s.paid_until,s.plan_id,
    coalesce(s.status='trialing' and s.trial_end>now(),false) as trial
   from tenants t left join tenant_settings b on b.tenant_id=t.id
   left join saas_subscriptions s on s.tenant_id=t.id
 ), matches as (
   select * from base where case when k is not null then id=k else
    (access_filter='all' or active=(access_filter='enabled'))
    and (not trials_only or trial)
    and (term='' or strpos(lower(slug),term)>0 or strpos(lower(name),term)>0) end
 ), page_rows as (
   select * from matches order by
    case when ordering='newest' then created_at end desc,
    case when ordering='oldest' then created_at end,
    case when ordering='name' then lower(coalesce(name,slug)) end,slug
    limit 20 offset coalesce(page_no,0)*20
 ), projected as (
   select r.*,p.code,i.cycle from page_rows r
   left join saas_plans p on p.id=r.plan_id
   left join billing_intents i on i.tenant_id=r.id and i.state='running'
 )
 select case when k is null then jsonb_build_object(
  'counts',(select jsonb_build_object('total',count(*),'enabled',count(*) filter(where active),
   'suspended',count(*) filter(where not active),'trials',count(*) filter(where trial)) from base),
  'matched',(select count(*) from matches),
  'rows',coalesce((select jsonb_agg(to_jsonb(r)-'plan_id' order by
    case when ordering='newest' then created_at end desc,
    case when ordering='oldest' then created_at end,
    case when ordering='name' then lower(coalesce(name,slug)) end,slug) from projected r),'[]'::jsonb))
 else jsonb_build_object('gym',(select to_jsonb(r)-'plan_id' from projected r)) end into result;

 if k is not null and result->'gym'<>'null'::jsonb then
   result:=result||jsonb_build_object(
    'owners',coalesce((select jsonb_agg(email order by email) from (
      select u.email from tenant_users tu join roles ro on ro.id=tu.role_id
      join auth.users u on u.id=tu.profile_id where tu.tenant_id=k and tu.active and ro.code='owner'
       and u.deleted_at is null and u.email_confirmed_at is not null and u.email is not null
       order by u.email limit 10) contacts),'[]'::jsonb),
    'branches',(select count(*) from branches where tenant_id=k and active),
    'members',(select count(*) from members where tenant_id=k and status='active'),
    'history',coalesce((select jsonb_agg(to_jsonb(h)-'id' order by created_at desc,id desc) from (
      select id,created_at,action,reason,actor from platform_audit
       where target=k and action in ('tenants.suspend','tenants.restore')
       order by created_at desc,id desc limit 10) h),'[]'::jsonb));
 end if;
 return result;
end $$;
revoke all on function platform_gyms(jsonb) from public,anon,authenticated;
grant execute on function platform_gyms(jsonb) to gymos_runtime;
