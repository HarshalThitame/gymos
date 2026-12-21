set local search_path=gymos,pg_catalog,pg_temp;
insert into saas_features(key) values ('crm'),('reminders');
insert into saas_plan_features(plan_id,feature_id,quota)
 select p.id,f.id,1 from saas_plans p cross join saas_features f
 where f.key in ('crm','reminders') and p.code in ('growth','professional');

alter table website_enquiries add unique(tenant_id,id);
create table leads(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,branch_id uuid not null,
 enquiry uuid not null,stage text not null default 'new' check(stage in ('new','contacted','visit','converted','lost')),
 revision int not null default 1,created_at timestamptz not null default now(),
 unique(tenant_id,id),unique(tenant_id,enquiry),
 foreign key(tenant_id,branch_id) references branches(tenant_id,id),
 foreign key(tenant_id,enquiry) references website_enquiries(tenant_id,id) on delete cascade
);
create index on leads(tenant_id,branch_id,stage,created_at desc);
create table lead_activities(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,lead uuid not null,
 actor uuid not null references profiles,stage text not null,note text not null check(length(trim(note)) between 1 and 300),
 created_at timestamptz not null default now(),
 foreign key(tenant_id,lead) references leads(tenant_id,id) on delete cascade
);
create index on lead_activities(tenant_id,lead,created_at desc);
create index on lead_activities(actor);
create table lead_followups(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,lead uuid not null,assignee uuid not null,
 due_at timestamptz not null,created_at timestamptz not null default now(),closed_at timestamptz,
 foreign key(tenant_id,lead) references leads(tenant_id,id) on delete cascade,
 foreign key(tenant_id,assignee) references tenant_users(tenant_id,id)
);
create unique index on lead_followups(tenant_id,lead) where closed_at is null;
create index on lead_followups(tenant_id,lead);
create index on lead_followups(tenant_id,assignee,due_at);

create function route_enquiry() returns trigger language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
begin
 insert into leads(tenant_id,branch_id,enquiry)
 select tenant_id,branch_id,new.id from gym_websites
 where tenant_id=new.tenant_id and trial_limit(new.tenant_id,'crm')>0
 on conflict do nothing;
 return new;
end $$;
create trigger route_enquiry after insert on website_enquiries for each row execute function route_enquiry();
insert into leads(tenant_id,branch_id,enquiry,created_at)
 select e.tenant_id,w.branch_id,e.id,e.submitted_at from website_enquiries e
 join gym_websites w on w.tenant_id=e.tenant_id where trial_limit(e.tenant_id,'crm')>0
 on conflict do nothing;

create function lead_access(b uuid) returns boolean language sql stable security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
 select allowed(b,'leads.write') and directory_access(b) and trial_limit(scope(),'crm')>0
$$;
create function lead_command(b uuid,c jsonb) returns jsonb language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare g uuid:=scope(); l leads; assigned uuid; due timestamptz; dest text:=c->>'stage';
 items jsonb; staff jsonb; skip_count int:=coalesce((c->>'skip')::int,0);
begin
 if lead_access(b) is not true then raise insufficient_privilege; end if;
 select jsonb_agg(jsonb_build_object('id',u.id,'label',r.code||' · '||a.email,'me',u.profile_id=actor()) order by r.code,a.email)
 into staff from tenant_users u join roles r on r.id=u.role_id
 join branch_grants bg on bg.tenant_id=u.tenant_id and bg.grant_id=u.id
 join auth.users a on a.id=u.profile_id and a.deleted_at is null
 where u.tenant_id=g and bg.branch_id=b and u.active and r.code in ('owner','manager','reception');
 if c->>'op'='update' then
  select * into strict l from leads where tenant_id=g and branch_id=b and id=(c->>'id')::uuid for update;
  if l.revision is distinct from (c->>'revision')::int or l.stage in ('converted','lost') then raise sqlstate 'P0409'; end if;
  if dest not in (l.stage,'lost') and not ((l.stage='new' and dest='contacted') or
    (l.stage='contacted' and dest='visit') or (l.stage='visit' and dest='converted')) then raise sqlstate 'P0422'; end if;
  update lead_followups set closed_at=now() where tenant_id=g and lead=l.id and closed_at is null;
  if dest not in ('converted','lost') then
   assigned:=(c->>'assignee')::uuid; due:=(c->>'due')::timestamptz;
   if due is null or due<=clock_timestamp() or due>now()+interval '366 days' or
     not exists(select from jsonb_array_elements(staff) x where x->>'id'=assigned::text) then raise sqlstate 'P0422'; end if;
   insert into lead_followups(tenant_id,lead,assignee,due_at) values(g,l.id,assigned,due);
  end if;
  update leads set stage=dest,revision=revision+1 where id=l.id;
  insert into lead_activities(tenant_id,lead,actor,stage,note) values(g,l.id,actor(),dest,c->>'note');
  insert into audit_logs(tenant_id,actor,action,target) values(g,actor(),'lead.updated',l.id);
 elsif c->>'op'<>'list' then raise insufficient_privilege; end if;
 select jsonb_agg(x) into items from (
  select d.id,d.stage,d.revision,e.phone,e.message,e.submitted_at,f.assignee,f.due_at,
   (select jsonb_agg(z) from (select h.created_at,h.note,h.stage from lead_activities h
    where h.tenant_id=g and h.lead=d.id order by h.created_at desc limit 10) z) history
  from leads d join website_enquiries e on e.tenant_id=g and e.id=d.enquiry
  left join lead_followups f on f.tenant_id=g and f.lead=d.id and f.closed_at is null
  where d.tenant_id=g and d.branch_id=b and
   (c->>'filter' is null or d.stage=c->>'filter' or (c->>'filter'='due' and f.due_at<=now()))
  order by (d.stage in ('converted','lost')),f.due_at asc nulls last,d.created_at desc,d.id
  limit 26 offset skip_count
 ) x;
 return jsonb_build_object('items',coalesce(items,'[]'),'staff',coalesce(staff,'[]'));
end $$;

create table notification_preferences(
 tenant_id uuid not null,member_id uuid not null,enabled boolean not null,
 address_hash bytea not null,updated_at timestamptz not null default now(),
 primary key(tenant_id,member_id),foreign key(tenant_id,member_id) references members(tenant_id,id) on delete cascade
);
create table communication_consents(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,member_id uuid not null,
 actor uuid not null references profiles,decision boolean not null,notice int not null default 1,
 purpose text not null default 'renewal.email' check(purpose='renewal.email'),created_at timestamptz not null default now(),
 foreign key(tenant_id,member_id) references members(tenant_id,id) on delete cascade
);
create index on communication_consents(tenant_id,member_id,created_at);
create index on communication_consents(actor);
create table notification_jobs(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,branch_id uuid not null,member_id uuid not null,
 contract uuid not null,expiry date not null,days_before int not null check(days_before in (1,7)),
 address_hash bytea not null,attempt int not null default 0,run_at timestamptz not null default now(),
 state text not null default 'queued' check(state in ('queued','sending','accepted','delivered','bounced','cancelled','failed','uncertain')),
 lease_until timestamptz,provider_id uuid unique,created_at timestamptz not null default now(),
 unique(tenant_id,id),unique(tenant_id,contract,expiry,days_before),
 foreign key(tenant_id,branch_id,member_id,contract) references memberships(tenant_id,branch_id,member_id,id) on delete cascade
);
create index on notification_jobs(tenant_id,branch_id,member_id,contract);
create index on notification_jobs(state,run_at);
create index on notification_jobs(address_hash) where state='bounced';
create table notification_logs(
 tenant_id uuid not null,job uuid not null,attempt int not null,state text not null,
 created_at timestamptz not null default now(),primary key(tenant_id,job,attempt),
 foreign key(tenant_id,job) references notification_jobs(tenant_id,id) on delete cascade
);
do $$ declare t text; begin
 foreach t in array array['leads','lead_activities','lead_followups','notification_preferences',
 'communication_consents','notification_jobs','notification_logs'] loop
  execute format('alter table gymos.%I enable row level security',t);
  execute format('revoke all on gymos.%I from public,anon,authenticated,gymos_runtime',t);
 end loop;
end $$;

create function reminder_preference(choice boolean) returns jsonb language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare g uuid:=scope(); m uuid; fingerprint bytea; blocked boolean; opted boolean;
begin
 select x.id,sha256(convert_to(lower(a.email),'UTF8')) into strict m,fingerprint
 from members x join auth.users a on a.id=x.profile_id
 where x.tenant_id=g and x.profile_id=actor() and x.status='active' and allowed(x.branch_id,'self.read')
 and a.email_confirmed_at is not null and a.deleted_at is null for update of x;
 select exists(select from notification_jobs where address_hash=fingerprint and state='bounced') into blocked;
 if choice is true and (blocked or trial_limit(g,'reminders')=0) then raise sqlstate 'P0422'; end if;
 if choice is not null then
  insert into notification_preferences(tenant_id,member_id,enabled,address_hash) values(g,m,choice,fingerprint)
  on conflict(tenant_id,member_id) do update set enabled=choice,address_hash=fingerprint,updated_at=now();
  insert into communication_consents(tenant_id,member_id,actor,decision) values(g,m,actor(),choice);
  if not choice then update notification_jobs set state='cancelled' where tenant_id=g and member_id=m and state='queued'; end if;
 end if;
 select enabled into opted from notification_preferences where tenant_id=g and member_id=m and address_hash=fingerprint;
 return jsonb_build_object('enabled',coalesce(opted,false) and not blocked,'blocked',blocked);
end $$;
revoke all on function route_enquiry(),lead_access(uuid),lead_command(uuid,jsonb),reminder_preference(boolean)
 from public,anon,authenticated,gymos_runtime;
grant execute on function lead_access(uuid),lead_command(uuid,jsonb),reminder_preference(boolean) to gymos_runtime;

-- Fixed V1 channel and template. No recipient addresses in jobs or logs.
create view renewal_candidates as
 select c.tenant_id,c.branch_id,c.member_id,c.id as contract,c.end_exclusive as expiry,
 c.end_exclusive-(statement_timestamp() at time zone c.zone)::date as days_before,
 p.address_hash,a.email,coalesce(s.display_name,t.slug) as gym
 from memberships c join members m on m.tenant_id=c.tenant_id and m.branch_id=c.branch_id and m.id=c.member_id
 join branches b on b.tenant_id=c.tenant_id and b.id=c.branch_id and b.active
 join tenants t on t.id=c.tenant_id and t.active
 left join tenant_settings s on s.tenant_id=t.id
 join auth.users a on a.id=m.profile_id and a.email_confirmed_at is not null and a.deleted_at is null
 join notification_preferences p on p.tenant_id=m.tenant_id and p.member_id=m.id and p.enabled
 and p.address_hash=sha256(convert_to(lower(a.email),'UTF8'))
 where m.status='active' and c.state in ('paid','credit') and c.end_exclusive between current_date and current_date+9
 and c.end_exclusive-(statement_timestamp() at time zone c.zone)::date in (1,7)
 and contract_status(c,statement_timestamp())='active' and trial_limit(c.tenant_id,'reminders')>0
 and exists(select from tenant_users u join branch_grants bg on bg.tenant_id=u.tenant_id and bg.grant_id=u.id
 join roles r on r.id=u.role_id where u.tenant_id=m.tenant_id and u.profile_id=m.profile_id
 and u.active and bg.branch_id=m.branch_id and r.code='member')
 and not exists(select from memberships n where n.tenant_id=c.tenant_id and n.member_id=c.member_id
 and n.state in ('paid','credit') and n.start_date>=c.end_exclusive)
 and not exists(select from notification_jobs j where j.address_hash=p.address_hash and j.state='bounced');
revoke all on renewal_candidates from public,anon,authenticated,gymos_runtime;

create function queue_renewals() returns int language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare n int;
begin
 with expired as (
  update notification_jobs set state='uncertain',lease_until=null
  where state='sending' and lease_until<=now() returning *
 ) insert into notification_logs(tenant_id,job,attempt,state) select tenant_id,id,attempt,state from expired;
 insert into notification_jobs(tenant_id,branch_id,member_id,contract,expiry,days_before,address_hash)
 select c.tenant_id,c.branch_id,c.member_id,c.contract,c.expiry,c.days_before,c.address_hash
 from renewal_candidates c where not exists(select from notification_jobs j where j.tenant_id=c.tenant_id
 and j.contract=c.contract and j.expiry=c.expiry and j.days_before=c.days_before)
 order by c.expiry,c.contract limit 500 on conflict do nothing;
 get diagnostics n=row_count;
 return n;
end $$;

create function claim_renewal() returns uuid language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare target uuid;
begin
 select id into target from notification_jobs where state='queued' and run_at<=now()
 order by run_at,id limit 1 for update skip locked;
 update notification_jobs set state='sending',attempt=attempt+1,lease_until=now()+interval '60 seconds' where id=target;
 return target;
end $$;

-- Call inside the same transaction as the bounded provider request and result.
create function prepare_renewal(target uuid) returns jsonb language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare j notification_jobs; payload jsonb;
begin
 select * into strict j from notification_jobs where id=target and state='sending' and lease_until>clock_timestamp() for update;
 perform 1 from members where tenant_id=j.tenant_id and id=j.member_id for update;
 select jsonb_build_object('email',c.email,'gym',c.gym,'last',c.expiry-1,'days',c.days_before)
 into payload from renewal_candidates c where c.tenant_id=j.tenant_id and c.contract=j.contract
 and c.expiry=j.expiry and c.days_before=j.days_before and c.address_hash=j.address_hash;
 if payload is null then
  update notification_jobs set state='cancelled',lease_until=null where id=j.id;
  insert into notification_logs(tenant_id,job,attempt,state) values(j.tenant_id,j.id,j.attempt,'cancelled');
 end if;
 return payload;
end $$;

create function finish_renewal(target uuid,outcome text,provider uuid) returns void language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare j notification_jobs;
begin
 if outcome not in ('accepted','retry','failed','uncertain') or (outcome='accepted')<>(provider is not null)
 then raise insufficient_privilege; end if;
 update notification_jobs set state=case when outcome='retry' then case when attempt>=4 then 'failed' else 'queued' end else outcome end,
 run_at=now()+interval '1 minute'*(power(4,attempt-1)),lease_until=null,provider_id=provider
 where id=target and state='sending' returning * into strict j;
 insert into notification_logs(tenant_id,job,attempt,state) values(j.tenant_id,j.id,j.attempt,j.state);
end $$;
create function delivery_poll() returns uuid language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare target uuid; provider uuid;
begin
 select id into target from notification_jobs where state='accepted' and run_at<=now()
 order by run_at limit 1 for update skip locked;
 update notification_jobs set run_at=now()+interval '10 minutes' where id=target returning provider_id into provider;
 return provider;
end $$;
create function delivery_result(provider uuid,outcome text) returns void language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare j notification_jobs;
begin
 if outcome not in ('delivered','bounced','failed') then raise insufficient_privilege; end if;
 update notification_jobs set state=outcome where provider_id=provider and state='accepted' returning * into j;
 if found then
  update notification_logs set state=outcome where tenant_id=j.tenant_id and job=j.id and attempt=j.attempt;
 end if;
end $$;

do $$ begin
 if not exists(select from pg_roles where rolname='gymos_mail') then
  create role gymos_mail login noinherit nobypassrls;
 end if;
end $$;
grant usage on schema gymos to gymos_mail;
revoke all on function queue_renewals(),claim_renewal(),prepare_renewal(uuid),finish_renewal(uuid,text,uuid),
 delivery_poll(),delivery_result(uuid,text) from public,anon,authenticated,gymos_runtime;
grant execute on function queue_renewals(),claim_renewal(),prepare_renewal(uuid),finish_renewal(uuid,text,uuid),
 delivery_poll(),delivery_result(uuid,text) to gymos_mail;
