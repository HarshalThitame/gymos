-- Backend connects as this restricted login. Credentials are provisioned separately.
do $$ begin
  if not exists(select from pg_roles where rolname='gymos_runtime') then
    create role gymos_runtime login noinherit nobypassrls;
  end if;
end $$;
create schema gymos;
revoke all on schema gymos from public, anon, authenticated;
grant usage on schema gymos to gymos_runtime;
set local search_path = gymos, pg_catalog;
create table profiles (
 id uuid primary key references auth.users, locale text not null default 'en-IN',
 created_at timestamptz not null default now()
);
create table tenants (
 id uuid primary key default gen_random_uuid(), slug text unique not null,
 active boolean not null default true, created_at timestamptz not null default now()
);
create table branches (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references tenants,
 code text not null, timezone text not null default 'Asia/Kolkata', active boolean not null default true,
 created_at timestamptz not null default now(), unique(tenant_id,id), unique(tenant_id,code)
);
create table tenant_settings (
 id uuid primary key default gen_random_uuid(), tenant_id uuid unique not null references tenants,
 currency text not null default 'INR', timezone text not null default 'Asia/Kolkata',
 created_at timestamptz not null default now(), unique(tenant_id,id)
);
create table tenant_domains (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references tenants,
 normalized_host text unique not null check(normalized_host ~ '^[a-z0-9][a-z0-9.-]+$'
 and normalized_host !~ '^(admin|www|accounts|api|demo)[.]'),
 verified boolean not null default false, created_at timestamptz not null default now(), unique(tenant_id,id)
);
create table roles (
 id uuid primary key default gen_random_uuid(), code text unique not null,
 created_at timestamptz not null default now()
);
create table permissions (
 id uuid primary key default gen_random_uuid(), action text unique not null,
 created_at timestamptz not null default now()
);
create table role_permissions (
 id uuid primary key default gen_random_uuid(), role_id uuid not null references roles,
 permission_id uuid not null references permissions, unique(role_id,permission_id),
 created_at timestamptz not null default now()
);
create index on role_permissions(permission_id);
insert into roles(code) values ('owner'),('manager'),('reception'),('member'),('trainer');
with grants(code,actions) as (values
 ('owner','staff.invite staff.read settings.write subscription.manage member.write contract.write payment.collect attendance.write leads.write website.publish website.draft finance.write reports.read refunds.write override.write data.export data.import support.write'),
 ('manager','staff.read hours.write member.write contract.write payment.collect attendance.write leads.write website.draft reports.branch'),
 ('reception','member.write contract.write payment.collect attendance.write leads.write'),
 ('member','self.read self.scan'))
select * into temporary role_map from grants;
insert into permissions(action) select distinct unnest(string_to_array(actions,' ')) from role_map;
insert into role_permissions(role_id,permission_id)
 select r.id,p.id from role_map m join roles r using(code)
 join permissions p on p.action=any(string_to_array(m.actions,' '));
drop table role_map;
create table tenant_users (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references tenants,
 profile_id uuid not null references profiles, role_id uuid not null references roles,
 active boolean not null default true, created_at timestamptz not null default now(),
 unique(tenant_id,id),unique(tenant_id,profile_id,role_id)
);
create index on tenant_users(profile_id,active);
create index on tenant_users(role_id);
create table branch_grants (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references tenants,
 grant_id uuid not null, branch_id uuid not null, created_at timestamptz not null default now(),
 foreign key(tenant_id,grant_id) references tenant_users(tenant_id,id),
 foreign key(tenant_id,branch_id) references branches(tenant_id,id),
 unique(tenant_id,id), unique(tenant_id,grant_id,branch_id)
);
create index on branch_grants(tenant_id,branch_id);
create table platform_admins (
 id uuid primary key default gen_random_uuid(), profile_id uuid unique not null references profiles,
 created_at timestamptz not null default now()
);
create table invitations (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references tenants,
 branch_id uuid not null, role_id uuid not null references roles, issuer uuid not null references profiles,
 email text not null, token_digest text unique not null check(length(token_digest)=64),
 created_at timestamptz not null default now(), expires_at timestamptz not null, consumed_at timestamptz,
 unique(tenant_id,id),foreign key(tenant_id,branch_id) references branches(tenant_id,id)
);
create index on invitations(tenant_id,branch_id,expires_at);
create index on invitations(issuer);
create index on invitations(role_id);
create table audit_logs (
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null references tenants,
 actor uuid not null references profiles,action text not null,target uuid,
 created_at timestamptz not null default now(),unique(tenant_id,id)
);
create index on audit_logs(tenant_id,created_at);
create index on audit_logs(actor);
create table platform_audit (
 id uuid primary key default gen_random_uuid(),actor uuid not null references profiles,
 action text not null,created_at timestamptz not null default now()
);
create index on platform_audit(actor,created_at);
create table limits (
 bucket text primary key, hits integer not null, until_at timestamptz not null
);
create index on limits(until_at);
-- Default deny even if a table grant is subsequently added.
do $$ declare t text; begin
 for t in select tablename from pg_tables where schemaname='gymos' loop
  execute format('alter table gymos.%I enable row level security', t);
 end loop;
end $$;
create function resolve_host(hostname text) returns uuid language sql stable security definer
 set search_path=gymos,pg_catalog as $$
 select d.tenant_id from tenant_domains d join tenants t on d.tenant_id=t.id
 where verified and active and normalized_host=hostname
$$;
create function throttle(k text,cap integer) returns boolean language plpgsql security definer
 set search_path=gymos,pg_catalog as $$
declare n int;
begin
 delete from limits where until_at<now();
 insert into limits values(k,1,now()+interval '5 minutes')
 on conflict(bucket) do update set hits=limits.hits+1 returning hits into n;
 return n<=cap;
end $$;
create function actor() returns uuid language sql stable as $$
 select nullif(current_setting('gymos.actor',true),'')::uuid
$$;
create function scope() returns uuid language sql stable as $$
 select gymos.resolve_host(current_setting('gymos.host',true))
$$;
create function elevated() returns boolean language sql stable as $$
 select coalesce(current_setting('gymos.aal',true)='aal2',false)
$$;
create function grants_for_actor() returns table(branch uuid,role_code text,capability text)
 language sql stable security definer set search_path=gymos,pg_catalog as $$
 select g.branch_id,r.code,p.action from tenant_users u
 join branch_grants g on (g.tenant_id,g.grant_id)=(u.tenant_id,u.id)
 join branches b on (b.tenant_id,b.id)=(g.tenant_id,g.branch_id)
 join roles r on r.id=u.role_id join role_permissions rp on rp.role_id=r.id
 join permissions p on p.id=rp.permission_id
 where u.profile_id=actor() and u.tenant_id=scope() and u.active and b.active
 and (r.code not in ('owner','manager') or elevated())
$$;
create function allowed(b uuid,a text) returns boolean language sql stable as $$
 select exists(select from gymos.grants_for_actor() where branch=b and capability=a)
$$;
create policy own_branch on branches for select to gymos_runtime using
 (tenant_id=scope() and id in(select branch from grants_for_actor()));
create policy own_tenant on tenants for select to gymos_runtime using
 (id=scope() and exists(select from grants_for_actor()));
create policy own_profile on profiles for select to gymos_runtime using
 (id=actor() and exists(select from grants_for_actor()));
grant select on branches,tenants,profiles to gymos_runtime;
create function access_info() returns text language plpgsql security definer set search_path=gymos,pg_catalog as $$
begin
 if not exists(select from auth.users where id=actor() and email_confirmed_at is not null and deleted_at is null) then
  raise exception 'denied';
 end if;
 if current_setting('gymos.host',true)='@platform' then
  if not exists(select from platform_admins where profile_id=actor()) then return 'denied'; end if;
  if not elevated() then return 'mfa'; end if;
  insert into platform_audit(actor,action) values(actor(),'platform.access');
  return 'platform';
 end if;
 if scope() is null then return 'denied'; end if;
 if not elevated() and exists(select from tenant_users u join roles r on r.id=u.role_id
  where u.profile_id=actor() and u.tenant_id=scope() and u.active and r.code in ('owner','manager'))
 then return 'mfa'; end if;
 if exists(select from grants_for_actor()) then
  insert into audit_logs(tenant_id,actor,action) values(scope(),actor(),'gym.access');
  return 'gym';
 end if;
 return 'unassigned';
end $$;
create function issue_invite(b uuid,recipient text,role_name text,digest text) returns void
 language plpgsql security definer set search_path=gymos,pg_catalog as $$
declare target_id uuid;
begin
 if not allowed(b,'staff.invite') or role_name not in ('manager','reception','member') then raise exception 'denied'; end if;
 insert into invitations(tenant_id,branch_id,role_id,issuer,email,token_digest,expires_at)
 values(scope(),b,(select id from roles where code=role_name),actor(),lower(recipient),digest,now()+interval '24 hours')
 returning id into target_id;
 insert into audit_logs(tenant_id,actor,action,target) values(scope(),actor(),'invite.created',target_id);
end $$;
create function accept_invite(digest text) returns void language plpgsql security definer
 set search_path=gymos,pg_catalog as $$
declare invitation invitations; grant_key uuid;
begin
 select * into strict invitation from invitations i where i.token_digest=digest
 and i.tenant_id=scope() and i.consumed_at is null and i.expires_at>clock_timestamp()
 and i.email=(select lower(email) from auth.users where id=actor() and email_confirmed_at is not null and deleted_at is null)
 and exists(select from roles where id=i.role_id and code in ('manager','reception','member'))
 and exists(select from tenant_users u join roles r on r.id=u.role_id
 join branch_grants g on (g.tenant_id,g.grant_id)=(u.tenant_id,u.id)
 join branches b on b.id=g.branch_id
 where u.tenant_id=i.tenant_id and g.branch_id=i.branch_id and b.active and r.code='owner' and u.active and u.profile_id=i.issuer)
 for update;
 insert into profiles(id) values(actor()) on conflict do nothing;
 insert into tenant_users(tenant_id,profile_id,role_id) values(scope(),actor(),invitation.role_id)
 on conflict(tenant_id,profile_id,role_id) do nothing;
 select id into strict grant_key from tenant_users where tenant_id=scope() and profile_id=actor()
 and role_id=invitation.role_id and active for update;
 insert into branch_grants(tenant_id,grant_id,branch_id) values(scope(),grant_key,invitation.branch_id) on conflict do nothing;
 update invitations set consumed_at=clock_timestamp() where id=invitation.id;
 insert into audit_logs(tenant_id,actor,action,target) values(scope(),actor(),'invite.accepted',invitation.id);
end $$;
revoke execute on all functions in schema gymos from public,anon,authenticated;
grant execute on all functions in schema gymos to gymos_runtime;
