set local search_path=gymos,pg_catalog,pg_temp;
alter table saas_subscriptions drop constraint saas_subscriptions_status_check,
 add check(status in ('trialing','expired','active','past_due','review')),
 add column paid_until timestamptz;

create or replace function trial_limit(gym uuid,feature text) returns int language sql stable security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
 select coalesce((select pf.quota from saas_subscriptions s join tenants t on t.id=s.tenant_id
 join saas_plan_features pf on pf.plan_id=s.plan_id join saas_features f on f.id=pf.feature_id
 where s.tenant_id=gym and f.key=feature and t.active and
 ((s.status='trialing' and s.trial_end>statement_timestamp()) or
 (s.status in ('active','past_due') and s.paid_until>statement_timestamp()))),0)
$$;

-- Keep the original precise scan deadline and site revocation semantics.
do $$
declare src text;
begin
 src:=pg_get_functiondef('attendance_command(uuid,jsonb,text,uuid)'::regprocedure);
 if strpos(src,'and status=''trialing'' and trial_end>instant')=0 then raise exception 'unexpected attendance gate'; end if;
 execute replace(src,'and status=''trialing'' and trial_end>instant',
 'and ((status=''trialing'' and trial_end>instant) or (status in (''active'',''past_due'') and paid_until>instant))');
 execute replace(pg_get_functiondef('sync_site()'::regprocedure),'old.trial_end<=','coalesce(old.paid_until,old.trial_end)<=');
end $$;

create table billing_intents(
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references saas_subscriptions(tenant_id),
 owner_id uuid not null references profiles, plan_id uuid not null references saas_plans,
 cycle text not null check(cycle in ('monthly','annual')), amount bigint not null check(amount>0),
 state text not null default 'queued' check(state in ('queued','creating','checkout','running','ended')),
 account text not null, provider_plan text not null, provider_ref text unique, checkout text,
 cancel_reason text, cancel_sent boolean not null default false,
 created_at timestamptz not null default now(), unique(tenant_id,id)
);
create unique index one_mandate on billing_intents(tenant_id) where state<>'ended';
create table webhook_events(
 account text not null,event_id text not null,digest text not null,data jsonb not null,
 state text not null default 'pending' check(state in ('pending','processed','review')),
 created_at timestamptz not null default now(),primary key(account,event_id)
);
alter table webhook_events add column attempts integer not null default 0,
 add column retry_at timestamptz not null default now();
create index billing_retry on webhook_events(account,retry_at) where state='pending';

create table saas_invoices(
 id text primary key,tenant_id uuid not null,intent uuid not null, starts timestamptz not null,
 ends timestamptz not null,amount bigint not null check(amount>0),check(ends>starts),
 foreign key(tenant_id,intent) references billing_intents(tenant_id,id),unique(tenant_id,starts),unique(tenant_id,id)
);
create table saas_payments(
 id text primary key, tenant_id uuid not null,invoice text unique not null,amount bigint not null check(amount>0),
 foreign key(tenant_id,invoice) references saas_invoices(tenant_id,id),unique(tenant_id,id)
);
create table saas_reversals(
 id text primary key, tenant_id uuid not null,payment text not null,kind text not null check(kind in ('refund','dispute')),
 amount bigint not null check(amount>0),created_at timestamptz not null default now(),
 foreign key(tenant_id,payment) references saas_payments(tenant_id,id)
);
create index on saas_reversals(tenant_id,payment);
create table billing_outbox(
 id bigint generated always as identity primary key,tenant_id uuid not null,intent uuid not null,
 action text not null,reference text not null,created_at timestamptz not null default now(),
 foreign key(tenant_id,intent) references billing_intents(tenant_id,id),unique(intent,action,reference)
);
do $$
declare n text;
begin
 if not exists(select from pg_roles where rolname='gymos_billing') then
  create role gymos_billing login noinherit nobypassrls;
 end if;
 foreach n in array array['billing_intents','webhook_events','saas_invoices','saas_payments','saas_reversals','billing_outbox'] loop
  execute format('alter table %I enable row level security',n);
  execute format('revoke all on %I from public,anon,authenticated,gymos_runtime,gymos_billing',n);
 end loop;
end $$;
grant usage on schema gymos to gymos_billing;

create function subscription_command(b uuid,c jsonb) returns jsonb language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare g uuid:=scope(); s saas_subscriptions; i billing_intents; p saas_plans; op text:=c->>'op';
begin
 if not allowed(b,'subscription.manage') then raise insufficient_privilege; end if;
 select * into strict s from saas_subscriptions where tenant_id=g for update;
 select * into i from billing_intents where tenant_id=g and state<>'ended' for update;
 if op='export' and allowed(b,'data.export') then
  insert into audit_logs(tenant_id,actor,action,target) values(g,actor(),'subscription.export',b);
  return coalesce((select jsonb_agg(jsonb_build_array(member_no,name,normalized_phone,status) order by member_no)
   from members where tenant_id=g and branch_id=b),'[]');
 elsif op='checkout' then
  if i.id is not null or s.status='review' or s.paid_until>now() then raise sqlstate 'P0409'; end if;
  select * into strict p from saas_plans where available and code=c->>'plan' and version=1;
  insert into billing_intents(tenant_id,owner_id,plan_id,cycle,amount,account,provider_plan)
   values(g,actor(),p.id,c->>'cycle',case when c->>'cycle'='annual' then p.annual_paise else p.monthly_paise end,
    c->>'account',c->>'providerPlan') returning * into i;
 elsif op='cancel' then
  if i.state is distinct from 'running' or i.id::text is distinct from c->>'id' or i.cancel_reason is not null
   or length(trim(coalesce(c->>'reason',''))) not between 1 and 160 then raise sqlstate 'P0409'; end if;
  update billing_intents set cancel_reason=c->>'reason' where id=i.id returning * into i;
 elsif op is distinct from 'read' then raise insufficient_privilege;
 end if;
 if op<>'read' then insert into audit_logs(tenant_id,actor,action,target) values(g,actor(),'subscription.'||op,i.id); end if;
 return jsonb_build_object('plan',(select code from saas_plans where id=s.plan_id),
 'status',case when s.status='review' then 'review' when trial_limit(g,'members')=0 then 'restricted' else s.status end,
 'until',coalesce(s.paid_until,s.trial_end),'used',(select count(*) from members where tenant_id=g and status='active'),
 'cap',trial_limit(g,'members'),'id',i.id,'state',i.state,'checkout',case when i.state='checkout' then i.checkout end,
 'cycle',i.cycle,'amount',i.amount,'requested',i.cancel_reason is not null,'scheduled',i.cancel_sent,
 'plans',(select jsonb_agg(jsonb_build_object('code',code,'monthly',monthly_paise,'annual',annual_paise) order by monthly_paise)
 from saas_plans where available and version=1));
end $$;
revoke all on function subscription_command from public,anon,authenticated;
grant execute on function subscription_command to gymos_runtime;

create function billing_receive(a text,e text,d text,v jsonb) returns boolean language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
begin
 insert into webhook_events(account,event_id,digest,data) values(a,e,d,v) on conflict do nothing;
 return exists(select from webhook_events where account=a and event_id=e and digest=d);
end $$;
revoke all on function billing_receive from public,anon,authenticated;
grant execute on function billing_receive to gymos_runtime;

-- Only the isolated worker may attach provider references or post verified facts.
create or replace function billing_work(a text) returns jsonb language sql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
 select jsonb_build_object('intents',coalesce((select jsonb_agg(jsonb_build_object(
 'id',id,'ref',provider_ref,'state',state,'plan',provider_plan,'amount',amount,'cycle',cycle,
 'cancel',cancel_reason is not null and not cancel_sent)) from billing_intents where account=a and state<>'ended'),'[]'),
 'events',coalesce((select jsonb_agg(data||jsonb_build_object('event',event_id)) from
 (select data,event_id from webhook_events where account=a and state='pending' and retry_at<=now() order by retry_at limit 100) q),'[]'))
$$;

create or replace function billing_post(a text,c jsonb) returns boolean language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare i billing_intents; s saas_subscriptions; ev webhook_events; op text:=c->>'op';
 pay text:=c->>'payment'; inv text:=c->>'invoice'; amount_in bigint:=(c->>'amount')::bigint;
 first_at timestamptz:=to_timestamp((c->>'start')::bigint); last_at timestamptz:=to_timestamp((c->>'end')::bigint);
 ref text:=c->>'ref'; reversal text:=c->>'reversal'; result text:='processed';
begin
 if c->>'event' is not null then
  select * into strict ev from webhook_events where account=a and event_id=c->>'event' for update;
  if ev.state<>'pending' then return ev.state='processed'; end if;
 end if;
 if op='retry' then
  update webhook_events set attempts=attempts+1,
   retry_at=now()+make_interval(mins=>least(60,1<<least(attempts,6))),
   state=case when attempts>=7 then 'review' else 'pending' end
   where account=a and event_id=ev.event_id;
  return false;
 end if;
 if op='review' then
  update webhook_events set state='review' where account=a and event_id=ev.event_id;
  return false;
 end if;
 if op in ('refund','dispute') then
  select f.intent into i.id from saas_payments p join saas_invoices f on f.id=p.invoice where p.id=pay;
  if not found then return false; end if;
 else i.id:=(c->>'id')::uuid;
 end if;
 -- Use the same lock order as directory quota changes.
 perform 1 from tenants where id=(select tenant_id from billing_intents where id=i.id and account=a) for update;
 if not found then return false; end if;
 select * into strict s from saas_subscriptions where tenant_id=(select tenant_id from billing_intents where id=i.id and account=a) for update;
 select * into strict i from billing_intents where id=i.id for update;
 if op='claim' then
  if i.state<>'queued' then return false; end if;
  update billing_intents set state='creating' where id=i.id;
  return true;
 elsif op='attach' and i.state='creating' and ref ~ '^sub_[A-Za-z0-9]+$' and c->>'url' ~ '^https://rzp[.]io/' then
  update billing_intents set state='checkout',provider_ref=ref,checkout=c->>'url' where id=i.id;
 elsif op in ('refund','dispute') then
  if not exists(select from saas_payments where id=pay and amount>=amount_in)
   or (op='refund' and (select coalesce(sum(amount),0) from saas_reversals where payment=pay and kind=op and id<>reversal)
     +amount_in>i.amount) then result:='review';
  else
   insert into saas_reversals values(reversal,i.tenant_id,pay,op,amount_in,now()) on conflict do nothing;
   if found then update saas_subscriptions set status='review' where id=s.id; end if;
  end if;
 elsif i.provider_ref is null or i.provider_ref is distinct from ref then return false;
 elsif op='cancelled' and i.cancel_reason is not null then
  update billing_intents set cancel_sent=true where id=i.id;
 elsif op='paid' then
  if amount_in is distinct from i.amount or first_at>now() or last_at<=first_at or
    exists(select from saas_payments where id=pay and invoice<>inv) or
    exists(select from saas_invoices where tenant_id=i.tenant_id and starts<last_at and ends>first_at and id<>inv)
    then result:='review';
  elsif exists(select from saas_invoices where id=inv) then
   if c->>'reversed'='yes' and s.status<>'review' and exists(
     select from saas_invoices f join saas_payments p on p.invoice=f.id
     where f.id=inv and f.intent=i.id and p.id=pay) then
    update saas_subscriptions set status='review' where id=s.id;
   end if;
   if not exists(select from saas_invoices f join saas_payments p on p.invoice=f.id
     where f.id=inv and f.intent=i.id and p.id=pay and f.starts=first_at and f.ends=last_at) then result:='review'; end if;
  else
   insert into saas_invoices values(inv,i.tenant_id,i.id,first_at,last_at,i.amount);
   insert into saas_payments values(pay,i.tenant_id,inv,i.amount);
   if c->>'reversed'='yes' then
    update saas_subscriptions set status='review' where id=s.id;
   elsif i.state<>'ended' and last_at>now() and (s.paid_until is null or last_at>s.paid_until) and s.status<>'review' then
    update saas_subscriptions set plan_id=i.plan_id,status='active',paid_until=last_at where id=s.id;
    update billing_intents set state='running',checkout=null where id=i.id;
   end if;
  end if;
 elsif op='sync' then
  if c->>'status' in ('cancelled','completed','expired') then
   update billing_intents set state='ended',checkout=null where id=i.id;
  elsif i.state='running' and c->>'status' in ('pending','halted') and s.status='active' then
   update saas_subscriptions set status='past_due' where id=s.id;
  end if;
 else return false;
 end if;
 if result='processed' then
  insert into billing_outbox(tenant_id,intent,action,reference)
   values(i.tenant_id,i.id,op,coalesce(reversal,pay,c->>'status',ref)) on conflict do nothing;
  if found then insert into audit_logs(tenant_id,actor,action,target)
   values(i.tenant_id,i.owner_id,'billing.worker.'||op,i.id); end if;
 end if;
 update webhook_events set state=result where account=a and event_id=ev.event_id;
 return result='processed';
end $$;
revoke all on function billing_work,billing_post from public,anon,authenticated,gymos_runtime;
grant execute on function billing_work,billing_post to gymos_billing;
set local search_path=gymos,pg_catalog,pg_temp;
do $$
begin
 execute replace(pg_get_functiondef('owner_setup(text,jsonb,text)'::regprocedure),
 '''expires'',sub.trial_end','''expires'',coalesce(sub.paid_until,sub.trial_end),''paid'',sub.paid_until is not null');
end $$;
