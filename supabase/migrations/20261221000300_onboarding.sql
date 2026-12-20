set local search_path=gymos,pg_catalog,pg_temp;

create table saas_plans(
 id uuid primary key default gen_random_uuid(), code text not null,
 version integer not null check(version>0), monthly_paise bigint not null check(monthly_paise>0),
 annual_paise bigint not null check(annual_paise>0), available boolean not null default true,
 created_at timestamptz not null default now(), unique(code,version)
);
create unique index one_available_version on saas_plans(code) where available;
create table saas_features(
 id uuid primary key default gen_random_uuid(), key text not null unique,
 created_at timestamptz not null default now()
);
create table saas_plan_features(
 id uuid primary key default gen_random_uuid(), plan_id uuid not null references saas_plans,
 feature_id uuid not null references saas_features, quota int not null check(quota>0),
 created_at timestamptz not null default now(), unique(plan_id,feature_id)
);
create index on saas_plan_features(feature_id);
insert into saas_plans(code,version,monthly_paise,annual_paise) values
 ('starter',1,49900,499900),('growth',1,79900,799900),('professional',1,149900,1499900);
insert into saas_features(key) values('members'),('branches'),('branding');
insert into saas_plan_features(plan_id,feature_id,quota)
 select p.id,f.id,case when f.key='members' then
  case p.code when 'starter' then 100 when 'growth' then 300 else 750 end else 1 end
 from saas_plans p cross join saas_features f;

create table saas_subscriptions(
 id uuid primary key default gen_random_uuid(), tenant_id uuid unique not null references tenants,
 plan_id uuid not null references saas_plans, status text not null default 'trialing' check(status in ('trialing','expired')),
 created_at timestamptz not null default now(), trial_end timestamptz not null default now()+interval '336 hours',
 check(trial_end>created_at), unique(tenant_id,id)
);
create index on saas_subscriptions(plan_id);
create index on saas_subscriptions(status,trial_end);
alter table tenant_settings add column display_name text,
 add column accent text check(accent ~ '^#[a-fA-F0-9]{6}$'),
 add column logo_webp bytea check(octet_length(logo_webp)<=65536);
alter table branches add column address text;
-- One self-service signup per identity. This row is user-owned before provisioning.
create table owner_signups(
 id uuid primary key default gen_random_uuid(), profile_id uuid unique not null references profiles,
 name text not null check(length(name) between 2 and 80),
 branch text not null check(length(branch) between 2 and 60),
 address text not null check(length(address) between 5 and 250),
 slug text not null check(slug ~ '^[a-z][a-z0-9-]{1,38}[a-z0-9]$'
   and slug not in ('accounts','demo','www','api','admin','app','auth','support','mail','static','status','billing')),
 tenant_id uuid unique references tenants, branch_id uuid, revision int not null default 1,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check((tenant_id is null)=(branch_id is null)),
 foreign key(tenant_id,branch_id) references branches(tenant_id,id)
);
alter table owner_signups enable row level security;
alter table saas_subscriptions enable row level security;
alter table saas_plans enable row level security;
alter table saas_features enable row level security;
alter table saas_plan_features enable row level security;
revoke all on owner_signups,saas_subscriptions,saas_plans,saas_features,saas_plan_features from public,anon,authenticated,gymos_runtime;

create function trial_limit(gym uuid,feature text) returns int language sql stable security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
 select coalesce((select pf.quota from saas_subscriptions s join tenants t on t.id=s.tenant_id
 join saas_plan_features pf on pf.plan_id=s.plan_id join saas_features f on f.id=pf.feature_id
 where s.tenant_id=gym and f.key=feature and s.status='trialing' and s.trial_end>statement_timestamp() and t.active),0)
$$;
revoke all on function trial_limit(uuid,text) from public,anon,authenticated,gymos_runtime;

-- All data returned here is limited to a verified MFA session and its active owner grant.
create function owner_setup(cmd text, payload jsonb, base_host text) returns jsonb
 language plpgsql security definer set search_path=gymos,pg_catalog,pg_temp as $$
declare
 d owner_signups; gym uuid; location uuid; assignment uuid; plan uuid; domain_name text;
 result jsonb; account boolean := current_setting('gymos.host',true)='@accounts';
begin
 if actor() is null or not elevated() or not exists(
  select from auth.users where id=actor() and email_confirmed_at is not null and deleted_at is null
 ) then raise exception 'denied'; end if;
 if account is not true and cmd<>'read' then raise exception 'denied'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor()::text,0));
 select * into d from owner_signups where profile_id=actor() for update;
 if account is not true and (d.tenant_id is null or d.tenant_id is distinct from scope()) then return null; end if;
 if cmd='details' and d.tenant_id is null then
  if coalesce(d.revision,0) is distinct from (payload->>'revision')::int then raise sqlstate 'P0409'; end if;
  if exists(select from tenants where slug=payload->>'slug') then raise sqlstate 'P0410'; end if;
  insert into profiles(id) values(actor()) on conflict do nothing;
  insert into owner_signups(profile_id,name,branch,address,slug)
  values(actor(),payload->>'name',payload->>'branch',payload->>'address',payload->>'slug')
  on conflict(profile_id) do update set name=excluded.name,branch=excluded.branch,address=excluded.address,
   slug=excluded.slug,revision=owner_signups.revision+1,updated_at=now() returning * into d;
 end if;
 if cmd='activate' and d.tenant_id is null then
  if d.id is null or d.revision is distinct from (payload->>'revision')::int then raise sqlstate 'P0409'; end if;
  select id into strict plan from saas_plans where id=(payload->>'plan')::uuid and available for share;
  domain_name:=d.slug||'.'||base_host;
  begin
   insert into tenants(slug) values(d.slug) returning id into gym;
   insert into tenant_domains(tenant_id,normalized_host,verified) values(gym,domain_name,true);
  exception when unique_violation then raise sqlstate 'P0410'; end;
  insert into branches(tenant_id,code,address) values(gym,d.branch,d.address) returning id into location;
  insert into tenant_settings(tenant_id,display_name) values(gym,d.name);
  insert into tenant_users(tenant_id,profile_id,role_id)
   values(gym,actor(),(select id from roles where code='owner')) returning id into assignment;
  insert into branch_grants(tenant_id,grant_id,branch_id) values(gym,assignment,location);
  insert into saas_subscriptions(tenant_id,plan_id) values(gym,plan);
  update owner_signups set tenant_id=gym,branch_id=location,revision=revision+1,updated_at=now()
   where id=d.id returning * into d;
  insert into audit_logs(tenant_id,actor,action,target) values(gym,actor(),'trial.started',plan);
 end if;
 if d.tenant_id is null then
  if cmd='brand' then raise exception 'denied'; end if;
  return jsonb_build_object('step',case when d.id is null then 'details' else 'plan' end,
   'revision',coalesce(d.revision,0),'name',d.name,'branch',d.branch,'address',d.address,'slug',d.slug,
   'plans',(select jsonb_agg(jsonb_build_object('id',p.id,'code',p.code,'monthly',p.monthly_paise,
    'annual',p.annual_paise,'cap',pf.quota) order by monthly_paise) from saas_plans p
    join saas_plan_features pf on pf.plan_id=p.id join saas_features f on f.id=pf.feature_id
    where f.key='members' and p.available));
 end if;
 gym:=d.tenant_id;
 if not exists(select from tenant_users u join roles r on r.id=u.role_id
   join branch_grants g on (g.tenant_id,g.grant_id)=(u.tenant_id,u.id)
   join branches b on b.id=g.branch_id join tenants t on t.id=u.tenant_id
   where u.tenant_id=gym and u.profile_id=actor() and u.active and t.active and b.active
   and r.code='owner' and b.id=d.branch_id) then raise exception 'denied'; end if;
 if cmd='brand' then
  if trial_limit(gym,'branding')=0 then raise exception 'expired'; end if;
  if d.revision is distinct from (payload->>'revision')::int then raise sqlstate 'P0409'; end if;
  update tenant_settings set accent=payload->>'accent',
    logo_webp=coalesce(decode(payload->>'logo','base64'),logo_webp) where tenant_id=gym;
  update owner_signups set revision=revision+1,updated_at=now() where id=d.id returning * into d;
  insert into audit_logs(tenant_id,actor,action,target) values(gym,actor(),'branding.saved',d.id);
 end if;
 select jsonb_build_object('step',case when trial_limit(gym,'branches')=0 then 'expired'
   when s.accent is null then 'brand' else 'workspace' end,
   'name',s.display_name,'branch',b.code,'address',b.address,'revision',d.revision,
   'domain',td.normalized_host,'accent',s.accent,'logo',replace(encode(s.logo_webp,'base64'),E'\n',''),
   'plan',p.code,'expires',sub.trial_end,'cap',trial_limit(gym,'members')) into strict result
 from tenant_settings s join branches b on b.id=d.branch_id
 join tenant_domains td on td.tenant_id=s.tenant_id and td.verified and td.normalized_host=d.slug||'.'||base_host
 join saas_subscriptions sub on sub.tenant_id=s.tenant_id join saas_plans p on p.id=sub.plan_id
 where s.tenant_id=gym;
 return result;
end $$;
revoke all on function owner_setup(text,jsonb,text) from public,anon,authenticated;
grant execute on function owner_setup(text,jsonb,text) to gymos_runtime;

-- Preserve legacy invite fixtures. Provisioned gyms must hold live access.
create function gate_trial_invite() returns trigger language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
begin
 if exists(select from saas_subscriptions where tenant_id=new.tenant_id)
 and trial_limit(new.tenant_id,'branches')=0 then raise exception 'expired'; end if;
 return new;
end $$;
revoke all on function gate_trial_invite() from public,anon,authenticated,gymos_runtime;
create trigger trial_invite before insert or update of consumed_at on invitations
 for each row execute function gate_trial_invite();
