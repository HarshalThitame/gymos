-- Staging only. An operator registers each verified branch alias explicitly.
-- No host can be entered by a signup request or selected by the browser.
set local search_path=gymos,pg_catalog,pg_temp;
create table preview_hosts (
 hostname text primary key check(hostname ~ '^[a-z0-9-]+[.]vercel[.]app$'),
 tenant_id uuid unique references tenants,
 assigned_at timestamptz,
 check ((tenant_id is null) = (assigned_at is null))
);
alter table preview_hosts enable row level security;
revoke all on preview_hosts from public,anon,authenticated,gymos_runtime;

create function preview_gym_host() returns text language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare gym uuid; result text;
begin
 if elevated() is not true or actor() is null then raise insufficient_privilege; end if;
 select s.tenant_id into strict gym from owner_signups s
 join tenants t on t.id=s.tenant_id and t.active
 join tenant_domains d on d.tenant_id=t.id and d.verified
   and d.normalized_host=t.slug||'.preview.gymos.invalid'
 where s.profile_id=actor() and exists(
  select from tenant_users u join roles r on r.id=u.role_id
  join branch_grants bg on bg.tenant_id=u.tenant_id and bg.grant_id=u.id
  join branches b on b.tenant_id=bg.tenant_id and b.id=bg.branch_id
  where u.tenant_id=t.id and u.profile_id=actor() and r.code='owner'
   and u.active and b.active and b.id=s.branch_id
 ) for update of s;
 if current_setting('gymos.host',true) is distinct from '@accounts'
    and gym is distinct from scope() then raise insufficient_privilege; end if;
 select hostname into result from preview_hosts where tenant_id=gym;
 if not found then
  if current_setting('gymos.host',true) is distinct from '@accounts' then raise insufficient_privilege; end if;
  select hostname into result from preview_hosts where tenant_id is null
   order by hostname limit 1 for update skip locked;
  if not found then raise sqlstate 'P0411' using message='No available preview hosts'; end if;
  update preview_hosts set tenant_id=gym,assigned_at=now() where hostname=result;
  insert into tenant_domains(tenant_id,normalized_host,verified) values(gym,result,true);
 end if;
 if resolve_host(result) is distinct from gym then raise insufficient_privilege; end if;
 return result;
end $$;
revoke all on function preview_gym_host from public,anon,authenticated;
grant execute on function preview_gym_host to gymos_runtime;
