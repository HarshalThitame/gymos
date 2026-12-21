set local search_path=gymos,pg_catalog,pg_temp;
alter table tenants add column revision integer not null default 1;
alter table platform_audit add column target uuid, add column reason text;
create index on platform_audit(created_at desc,id desc);

create table support_tickets(
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references tenants,
 opened_by uuid not null, subject text not null check(length(trim(subject)) between 3 and 120),
 closed boolean not null default false, revision int not null default 1,
 opened_at timestamptz not null default now(), updated timestamptz not null default now(),
 unique(tenant_id,id),foreign key(tenant_id,opened_by) references tenant_users(tenant_id,id)
);
create index on support_tickets(tenant_id,opened_by);
create index on support_tickets(tenant_id,updated desc,id);
create index on support_tickets(updated desc,id);
create table support_messages(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,ticket uuid not null,
 sender uuid not null references profiles, staff boolean not null,
 body text not null check(length(trim(body)) between 1 and 800),
 sent_at timestamptz not null default clock_timestamp(), unique(tenant_id,id),
 foreign key(tenant_id,ticket) references support_tickets(tenant_id,id)
);
create index on support_messages(tenant_id,ticket,sent_at);
create index on support_messages(sender);
create table sales_leads(
 id uuid primary key default gen_random_uuid(), gym text not null,city text not null,
 source text not null,contact text not null,website text,requirements text,
 stage text not null default 'qualified' check(stage in ('qualified','conversation','demo','trial','paid','lost')),
 followup_at timestamptz,revision int not null default 1,created_at timestamptz not null default now()
);
create index on sales_leads(followup_at,id);
create index on sales_leads(stage);
create table sales_activities(
 id uuid primary key default gen_random_uuid(),lead uuid not null references sales_leads,
 operator uuid not null references profiles,stage text not null,outcome text not null,
 occurred_at timestamptz not null default clock_timestamp()
);
create index on sales_activities(lead,occurred_at);
create index on sales_activities(operator);
alter table sales_leads enable row level security;
alter table sales_activities enable row level security;
alter table support_tickets enable row level security;
alter table support_messages enable row level security;
revoke all on sales_leads,sales_activities,support_tickets,support_messages from public,anon,authenticated,gymos_runtime;

create function operations(c jsonb) returns jsonb language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare
 op text:=c->>'op'; tab text:=c->>'tab'; key_id uuid:=(c->>'id')::uuid;
 rev int:=(c->>'revision')::int; skip int:=coalesce((c->>'page')::int,0)*20;
 platform boolean:=coalesce(current_setting('gymos.host',true)='@platform',false);
 g uuid:=scope(); owner_grant uuid; t support_tickets; l sales_leads;
 rows_json jsonb; summary jsonb; next_stage text:=c->>'stage'; due timestamptz:=(c->>'due')::timestamptz;
begin
 if not elevated() or not exists(select from auth.users where id=actor() and deleted_at is null and email_confirmed_at is not null)
 then raise insufficient_privilege; end if;
 if platform then
  perform 1 from platform_admins where profile_id=actor() for share;
  if not found then raise insufficient_privilege; end if;
 else
  if tab is distinct from 'support' or op not in ('list','open','reply','close') or
     not exists(select from grants_for_actor() where role_code='owner' and capability='support.write')
  then raise insufficient_privilege; end if;
  select u.id into strict owner_grant from tenant_users u join roles r on r.id=u.role_id
   where u.profile_id=actor() and u.tenant_id=g and u.active and r.code='owner' for share of u;
 end if;

 if op='status' and platform and tab='tenants' then
  if coalesce(length(trim(c->>'reason')),0) not between 5 and 200 then raise insufficient_privilege; end if;
  update tenants set active=(c->>'active')::boolean,revision=revision+1
   where id=key_id and revision=rev and active<>(c->>'active')::boolean;
  if not found then raise sqlstate 'P0409'; end if;
 elsif op='open' and not platform then
  insert into support_tickets(tenant_id,opened_by,subject) values(g,owner_grant,c->>'subject') returning * into t;
  key_id:=t.id;
 elsif op in ('reply','close') and tab='support' then
  update support_tickets set updated=clock_timestamp(),revision=revision+1,closed=op='close'
   where id=key_id and revision=rev and not closed and (platform or tenant_id=g) returning * into t;
  if not found then raise sqlstate 'P0409'; end if;
 elsif op='lead' and platform and tab='sales' and due>now() then
  insert into sales_leads(gym,city,source,contact,website,requirements,followup_at)
   values(c->>'gym',c->>'city',c->>'source',c->>'contact',c->>'website',c->>'requirements',due)
   returning id into key_id;
 elsif op='advance' and platform and tab='sales' then
  update sales_leads set stage=next_stage,revision=revision+1,followup_at=due
   where id=key_id and revision=rev and stage not in ('paid','lost')
   and (next_stage in (stage,'lost') or next_stage=case stage when 'qualified' then 'conversation'
      when 'conversation' then 'demo' when 'demo' then 'trial' when 'trial' then 'paid' end)
   and case when next_stage in ('paid','lost') then due is null else due>now() end returning * into l;
  if not found then raise sqlstate 'P0409'; end if;
  insert into sales_activities(lead,operator,stage,outcome) values(l.id,actor(),l.stage,c->>'outcome');
 elsif op is distinct from 'list' then raise insufficient_privilege;
 end if;
 if op in ('open','reply') then
  insert into support_messages(tenant_id,ticket,sender,staff,body) values(t.tenant_id,t.id,actor(),platform,c->>'body');
 end if;
 -- Record opening the audit view once so paging does not shift its own results.
 if platform and (tab<>'audit' or skip=0) then
  insert into platform_audit(actor,action,target,reason)
   values(actor(),tab||'.'||case when op='status' then case when (c->>'active')::boolean then 'restore' else 'suspend' end else op end,
          key_id,case when op='status' then c->>'reason' end);
 elsif op<>'list' then
  insert into audit_logs(tenant_id,actor,action,target) values(g,actor(),'support.'||op,key_id);
 end if;
 if tab='support' then
  select jsonb_agg(q) into rows_json from (
   select a.id,b.slug,a.subject,a.closed,a.revision,a.updated,
    (select jsonb_agg(m order by m.sent_at) from
     (select staff,body,sent_at from support_messages where tenant_id=a.tenant_id and ticket=a.id
      order by sent_at desc limit 30) m) messages
   from support_tickets a join tenants b on b.id=a.tenant_id where platform or a.tenant_id=g
   order by a.updated desc,a.id limit 21 offset skip) q;
 elsif platform and tab='tenants' then
  select jsonb_agg(q) into rows_json from (
   select a.id,a.slug,a.active,a.revision,p.code,s.status,s.trial_end,s.paid_until,i.cycle
   from tenants a left join saas_subscriptions s on s.tenant_id=a.id left join saas_plans p on p.id=s.plan_id
   left join billing_intents i on i.tenant_id=a.id and i.state='running'
   order by a.slug limit 21 offset skip) q;
  select jsonb_build_object('gyms',count(*),'suspended',count(*) filter(where not a.active),
    'trials',count(*) filter(where s.status='trialing' and s.trial_end>now()),
    'pastDue',count(*) filter(where s.status='past_due'),
    'recurring',count(i.id),'mrr',coalesce(round(sum(case i.cycle when 'annual' then i.amount/12.0 else i.amount end)),0))
   into summary from tenants a left join saas_subscriptions s on s.tenant_id=a.id
   left join billing_intents i on i.tenant_id=a.id and i.state='running' and i.cancel_reason is null
    and s.status='active' and s.paid_until>now() and s.plan_id=i.plan_id;
 elsif platform and tab='sales' then
  select jsonb_object_agg(stage,n) into summary from (select stage,count(*) n from sales_leads group by stage) f;
  select jsonb_agg(q) into rows_json from (
   select a.id,a.gym,a.city,a.source,a.contact,a.website,a.requirements,a.stage,a.followup_at,a.revision,
    (select jsonb_agg(h) from (select stage,outcome,occurred_at from sales_activities where lead=a.id
    order by occurred_at desc limit 10) h) history from sales_leads a order by followup_at,id limit 21 offset skip) q;
 elsif platform and tab='audit' then
  select jsonb_agg(q) into rows_json from (select actor,action,target,reason,created_at from platform_audit
   order by created_at desc,id desc limit 21 offset skip) q;
 else raise insufficient_privilege; end if;
 return jsonb_build_object('rows',coalesce(rows_json,'[]'),'summary',summary);
end $$;
revoke all on function operations(jsonb) from public,anon,authenticated;
grant execute on function operations(jsonb) to gymos_runtime;
