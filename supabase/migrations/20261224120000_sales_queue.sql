set local search_path=gymos,pg_catalog,pg_temp;

create function platform_sales(c jsonb) returns jsonb language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare
 n int:=(c->>'page')::int; term text:=lower(trim(c->>'search'));
 step text:=c->>'stage'; totals jsonb; result jsonb;
begin
 if current_setting('gymos.host',true) is distinct from '@platform' then raise insufficient_privilege; end if;
 if (c->>'tab'='sales' and n between 0 and 100000 and length(term)<=80 and
   (c->>'op'='trialLookup' or (c->>'op'='salesQueue' and
    step in ('all','qualified','conversation','demo','trial','paid','lost')
    and jsonb_typeof(c->'dueOnly')='boolean'))) is not true then raise sqlstate 'P0422'; end if;
 -- Reuse the live sales grant, audit and global funnel.
 totals:=operations('{"op":"list","tab":"sales","page":0}')->'summary';
 if c->>'op'='trialLookup' then
  select jsonb_build_object('rows',coalesce(jsonb_agg(r order by r.slug),'[]'::jsonb)) into result from (
   select t.slug,s.id as subscription,s.trial_end,p.code from saas_subscriptions s
   join tenants t on t.id=s.tenant_id join saas_plans p on p.id=s.plan_id
   where t.active and s.status='trialing' and s.trial_end>now() and strpos(lower(t.slug),term)>0
    and not exists(select from sales_leads l where l.subscription_id=s.id)
   order by t.slug limit 21 offset n*20
  ) r;
 else
  with matches as (
   select id,followup_at from sales_leads where (step='all' or stage=step)
    and (term='' or strpos(lower(source),term)>0)
    and (not (c->>'dueOnly')::boolean or (followup_at<=now() and stage not in ('paid','lost')))
  ), page_rows as (
   select * from matches order by followup_at,id limit 21 offset n*20
  )
  select jsonb_build_object('summary',totals,'matched',(select count(*) from matches),
   'rows',coalesce((select jsonb_agg(r order by r.followup_at,r.id) from (
    select a.id,a.gym,a.city,a.source,a.contact,a.website,a.requirements,a.stage,a.followup_at,
     a.revision,a.subscription_id,a.converted_at,a.followup_at<=now() as due_now,
     (select jsonb_agg(h order by h.occurred_at desc) from (select stage,outcome,occurred_at
      from sales_activities where lead=a.id order by occurred_at desc limit 10) h) history
    from page_rows join sales_leads a using(id)
   ) r),'[]'::jsonb)) into result;
 end if;
 return result;
end $$;
revoke all on function platform_sales(jsonb) from public,anon,authenticated;
grant execute on function platform_sales(jsonb) to gymos_runtime;
