set local search_path=gymos,pg_catalog,pg_temp;

-- Existing agreements keep their plan UUID, quotas and price. Only the
-- available pointer changes when an administrator publishes a successor.
alter table saas_plans add column grace_days integer not null default 0 check(grace_days between 0 and 30);
alter table billing_intents
 add column next_plan uuid references saas_plans,
 add column next_cycle text check(next_cycle in ('monthly','annual')),
 add check((next_plan is null)=(next_cycle is null));
create index on billing_intents(next_plan) where next_plan is not null;

-- Grace is measured from the paid boundary, never the callback time.
-- An ended or cancelled mandate cannot extend access through grace.
create function service_deadline(s saas_subscriptions) returns timestamptz language sql stable
 security definer set search_path=gymos,pg_catalog,pg_temp as $$
 select case when s.status='trialing' then s.trial_end
  when s.status='past_due' and exists(select from billing_intents i where i.tenant_id=s.tenant_id
    and i.plan_id=s.plan_id and i.state='running' and i.cancel_reason is null)
   then s.paid_until+(select grace_days from saas_plans where id=s.plan_id)*interval '24 hours'
  when s.status in ('active','past_due') then s.paid_until end
$$;
revoke all on function service_deadline from public,anon,authenticated,gymos_runtime,gymos_billing;

create or replace function trial_limit(gym uuid,feature text) returns int language sql stable security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
 select coalesce((select pf.quota from saas_subscriptions s join tenants t on t.id=s.tenant_id
 join saas_plan_features pf on pf.plan_id=s.plan_id join saas_features f on f.id=pf.feature_id
 where s.tenant_id=gym and f.key=feature and t.active and service_deadline(s)>statement_timestamp()),0)
$$;

do $$
declare src text; patched text;
begin
 src:=pg_get_functiondef('attendance_command(uuid,jsonb,text,uuid)'::regprocedure);
 patched:=replace(src,
  $old$((status='trialing' and trial_end>instant) or (status in ('active','past_due') and paid_until>instant))$old$,
  'service_deadline(saas_subscriptions)>instant');
 if patched=src then raise exception 'Unexpected attendance deadline'; end if;
 execute patched;
 src:=pg_get_functiondef('sync_site()'::regprocedure);
 patched:=replace(src,'coalesce(old.paid_until,old.trial_end)<=statement_timestamp()',
  'coalesce(service_deadline(old),old.paid_until,old.trial_end)<=statement_timestamp()');
 if patched=src then raise exception 'Unexpected website deadline'; end if;
 execute patched;
end $$;

-- Keep v1 export, checkout locking, cancellation and audit semantics.
-- Omitted checkout versions are legacy requests for version one only.
do $$
declare src text; patched text;
begin
 src:=pg_get_functiondef('subscription_command(uuid,jsonb)'::regprocedure);
 patched:=replace(src,
  $old$select * into strict p from saas_plans where available and code=c->>'plan' and version=1;$old$,
  $new$select * into p from saas_plans where available and code=c->>'plan'
    and version=coalesce((c->>'version')::int,1) for share;
  if not found then raise sqlstate 'P0409'; end if;$new$);
 if src=patched then raise exception 'Unexpected checkout'; end if;
 src:=patched;
 patched:=replace(src,$old$elsif op='cancel' then$old$,
  $new$elsif op='change' then
   if i.state is distinct from 'running' or i.id::text is distinct from c->>'id'
    or i.cancel_reason is not null or s.status not in ('active','past_due')
    or s.plan_id<>i.plan_id or coalesce(c->>'cycle','') not in ('monthly','annual')
    or length(trim(coalesce(c->>'reason',''))) not between 1 and 160 then raise sqlstate 'P0409'; end if;
   select * into p from saas_plans where code=c->>'plan' and version=(c->>'version')::int
    and available for share;
   if not found or (p.id=i.plan_id and i.cycle=c->>'cycle') then raise sqlstate 'P0409'; end if;
   update billing_intents set next_plan=p.id,next_cycle=c->>'cycle',cancel_reason=c->>'reason'
    where id=i.id returning * into i;
 elsif op='cancel' then$new$);
 if src=patched then raise exception 'Unexpected cancellation'; end if;
 src:=patched;
 patched:=replace(src,$old$'plans',(select jsonb_agg(jsonb_build_object('code',code,$old$,
  $new$'version',(select version from saas_plans where id=s.plan_id),
 'accessUntil',service_deadline(s),
 'inGrace',coalesce(s.paid_until<=statement_timestamp() and service_deadline(s)>statement_timestamp(),false),
 'change',(select jsonb_build_object('plan',p2.code,'version',p2.version,'cycle',i2.next_cycle,
    'available',p2.available,'ready',i2.state='ended' and s.paid_until<=statement_timestamp()
      and s.status<>'review' and p2.available)
   from billing_intents i2 join saas_plans p2 on p2.id=i2.next_plan where i2.tenant_id=g
    and i2.id=(select id from billing_intents where tenant_id=g order by created_at desc,id desc limit 1)),
 'plans',(select jsonb_agg(jsonb_build_object('code',code,'version',version,'graceDays',grace_days,
 'cap',(select quota from saas_plan_features pf join saas_features f on f.id=pf.feature_id
  where pf.plan_id=saas_plans.id and f.key='members'),$new$);
 if src=patched then raise exception 'Unexpected plan projection'; end if;
 src:=replace(patched,'from saas_plans where available and version=1','from saas_plans where available');
 if src=patched then raise exception 'Unexpected catalog'; end if;
 execute src;
end $$;

-- One explicit platform attribution per gym, independent of contact reuse.
alter table sales_leads add column subscription_id uuid unique references saas_subscriptions,
 add column converted_at timestamptz;
create function record_conversion(sid uuid) returns void language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare lead_id uuid;
begin
 update sales_leads l set stage='paid',followup_at=null,converted_at=clock_timestamp(),revision=revision+1
  from saas_subscriptions s where s.id=sid and l.subscription_id=s.id and l.stage='trial'
   and s.status='active' and s.paid_until>statement_timestamp() and exists(
    select from saas_invoices f join saas_payments p on p.tenant_id=f.tenant_id and p.invoice=f.id
     join billing_intents i on i.tenant_id=f.tenant_id and i.id=f.intent
     where f.tenant_id=s.tenant_id and i.plan_id=s.plan_id and f.ends=s.paid_until
      and f.starts<=statement_timestamp() and f.amount=p.amount and i.amount=f.amount
      and not exists(select from saas_reversals r where r.payment=p.id))
  returning l.id into lead_id;
 if found then
  insert into sales_activities(lead,operator,stage,outcome)
   select lead_id,null,'paid','Verified subscription payment';
 end if;
end $$;
-- System conversions have no human operator. Preserve the invariant for staff entries.
alter table sales_activities alter column operator drop not null,
 add constraint sales_activity_operator check(operator is not null or
  (stage='paid' and outcome='Verified subscription payment'));
create function paid_conversion() returns trigger language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
begin
 perform record_conversion(new.id);
 return null;
end $$;
revoke all on function record_conversion,paid_conversion from public,anon,authenticated,gymos_runtime,gymos_billing;
create trigger paid_conversion after update of paid_until,status on saas_subscriptions
 for each row when(new.status='active' and new.paid_until is not null) execute function paid_conversion();

-- Retain the existing platform-host, confirmed identity, AAL2 and live grant
-- checks for all new operations. Never mark a lead paid on a manual request.
do $$
declare src text; patched text;
begin
 src:=pg_get_functiondef('operations(jsonb)'::regprocedure);
 patched:=replace(src,$old$if op='status' and platform and tab='tenants' then$old$,
 $new$if platform and tab='catalog' and op in ('catalog','revisePlan') then
  if op='revisePlan' then
   declare prior saas_plans; successor uuid; price bigint:=(c->>'monthly')::bigint;
    yearly bigint:=(c->>'annual')::bigint; cap int:=(c->>'cap')::int; days int:=(c->>'graceDays')::int;
   begin
    if coalesce(price,0) not between 100 and 100000000 or coalesce(yearly,0) not between 100 and 100000000
     or coalesce(cap,0) not between 1 and 1000000 or coalesce(days,-1) not between 0 and 30
     or length(trim(coalesce(c->>'reason',''))) not between 5 and 200 then raise sqlstate 'P0422'; end if;
    select * into prior from saas_plans where id=key_id and version=rev and available
     and code in ('starter','growth','professional') for update;
    if not found then raise sqlstate 'P0409'; end if;
    update saas_plans set available=false where id=prior.id;
    insert into saas_plans(code,version,monthly_paise,annual_paise,grace_days)
     values(prior.code,prior.version+1,price,yearly,days) returning id into successor;
    insert into saas_plan_features(plan_id,feature_id,quota)
     select successor,pf.feature_id,case when f.key='members' then cap else pf.quota end
      from saas_plan_features pf join saas_features f on f.id=pf.feature_id where pf.plan_id=prior.id;
    if not exists(select from saas_plan_features pf join saas_features f on f.id=pf.feature_id
     where pf.plan_id=successor and f.key='members') then raise sqlstate 'P0422'; end if;
    insert into platform_audit(actor,action,target,reason) values(actor(),'catalog.revise',successor,c->>'reason');
   end;
  else
   insert into platform_audit(actor,action) values(actor(),'catalog.read');
  end if;
  return jsonb_build_object('rows',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'code',p.code,
   'revision',p.version,'monthly',p.monthly_paise,'annual',p.annual_paise,'available',p.available,
   'graceDays',p.grace_days,'cap',pf.quota) order by p.code,p.version desc)
   from saas_plans p join saas_plan_features pf on pf.plan_id=p.id join saas_features f on f.id=pf.feature_id
   where f.key='members'),'[]'::jsonb));
 elsif op='linkTrial' and platform and tab='sales' then
  if due is null or due<=now() or length(trim(coalesce(c->>'outcome',''))) not between 1 and 400
   then raise sqlstate 'P0422'; end if;
  perform 1 from saas_subscriptions where id=(c->>'subscription')::uuid for update;
  if not found then raise sqlstate 'P0409'; end if;
  begin
   update sales_leads set subscription_id=(c->>'subscription')::uuid,stage='trial',revision=revision+1,followup_at=due
    where id=key_id and revision=rev and stage in ('demo','trial') and subscription_id is null returning * into l;
   if not found then raise sqlstate 'P0409'; end if;
  exception when unique_violation then raise sqlstate 'P0409'; end;
  insert into sales_activities(lead,operator,stage,outcome) values(l.id,actor(),'trial',c->>'outcome');
  perform record_conversion(l.subscription_id);
 elsif op='advance' and platform and tab='sales' and next_stage='paid' then
  raise sqlstate 'P0409';
 elsif op='status' and platform and tab='tenants' then$new$);
 if patched=src then raise exception 'Unexpected platform dispatcher'; end if;
 src:=replace(patched,'a.slug,a.active,a.revision,p.code,s.status','a.slug,a.active,a.revision,p.code,s.id as subscription,s.status');
 if src=patched then raise exception 'Unexpected tenant projection'; end if;
 patched:=replace(src,'a.requirements,a.stage,a.followup_at,a.revision,',
  'a.requirements,a.stage,a.followup_at,a.revision,a.subscription_id,a.converted_at,');
 if src=patched then raise exception 'Unexpected sales projection'; end if;
 execute patched;
end $$;

-- Public marketing receives no plan IDs, staff fields or historical prices.
create function public_catalog() returns jsonb language sql stable security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
 select jsonb_object_agg(p.code,jsonb_build_object('monthly',p.monthly_paise,'annual',p.annual_paise,'cap',pf.quota))
 from saas_plans p join saas_plan_features pf on pf.plan_id=p.id join saas_features f on f.id=pf.feature_id
 where current_setting('gymos.host',true)='@marketing' and p.available and f.key='members'
  and p.code in ('starter','growth','professional')
$$;
revoke all on function public_catalog from public,anon,authenticated;
grant execute on function public_catalog to gymos_runtime;
