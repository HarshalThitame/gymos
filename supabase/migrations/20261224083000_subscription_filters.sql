set local search_path=gymos,pg_catalog,pg_temp;

-- The caller needs exactly the tenant list grant. Delegate its live check,
-- audit and unfiltered totals to the existing operation.
create function platform_subscriptions(c jsonb) returns jsonb
language plpgsql security definer set search_path=gymos,pg_catalog,pg_temp as $$
declare
 state_filter text:=c->>'status'; cycle_filter text:=c->>'cycle';
 n int:=(c->>'page')::int; snapshot jsonb; result jsonb;
begin
 if current_setting('gymos.host',true) is distinct from '@platform' then raise insufficient_privilege; end if;
 if (c->>'op'='subscriptions' and c->>'tab'='tenants' and n between 0 and 100000
  and state_filter in ('all','trialing','active','past_due','review','expired','none')
  and cycle_filter in ('all','monthly','annual','none')) is not true then raise sqlstate 'P0422'; end if;
 snapshot:=operations('{"op":"list","tab":"tenants","page":0}')->'summary';
 with matches as (
  select a.id,a.slug,a.active,a.revision,p.code,s.id as subscription,s.status,s.trial_end,s.paid_until,i.cycle
  from tenants a left join saas_subscriptions s on s.tenant_id=a.id
  left join saas_plans p on p.id=s.plan_id
  left join billing_intents i on i.tenant_id=a.id and i.state='running'
  where (state_filter='all' or coalesce(s.status,'none')=state_filter)
    and (cycle_filter='all' or coalesce(i.cycle,'none')=cycle_filter)
 )
 select jsonb_build_object('summary',snapshot,'matched',(select count(*) from matches),
  'rows',coalesce((select jsonb_agg(r order by r.slug) from
   (select * from matches order by slug limit 21 offset n*20) r),'[]'::jsonb))
 into result;
 return result;
end $$;
revoke all on function platform_subscriptions(jsonb) from public,anon,authenticated;
grant execute on function platform_subscriptions(jsonb) to gymos_runtime;
