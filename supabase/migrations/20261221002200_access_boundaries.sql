-- Keep the existing RPC signatures and EXECUTE grants.
set local search_path=gymos,pg_catalog,pg_temp;

create or replace function bind_session(sid uuid,fresh boolean) returns boolean language plpgsql
 security definer set search_path=gymos,pg_catalog,pg_temp as $$
declare
 origin_host text:=nullif(current_setting('gymos.host',true),'');
 proof text:=nullif(current_setting('gymos.cookie_digest',true),'');
 prior text:=nullif(current_setting('gymos.prior_digest',true),'');
begin
 if proof is null or proof !~ '^[0-9a-f]{64}$' or origin_host is null or not exists(
   select from auth.sessions s join auth.users u on u.id=s.user_id
   where s.id=sid and s.user_id=actor()
    and (s.not_after is null or s.not_after>statement_timestamp())
    and u.deleted_at is null and u.email_confirmed_at is not null
    and (u.banned_until is null or u.banned_until<=statement_timestamp())
 ) then return false; end if;

 -- Legacy sessions must sign in again on the new server. Never adopt an unbound cookie.
 if fresh then
  insert into session_hosts(id,host,cookie_digest) values(sid,origin_host,proof)
   on conflict(id) do nothing;
 end if;
 if proof is not null and prior is not null and elevated() then
  update session_hosts set cookie_digest=proof where id=sid and host=origin_host
   and cookie_digest=prior;
 end if;
 return exists(select from session_hosts where id=sid and host=origin_host
  and cookie_digest=proof);
end $$;

-- Match the MFA challenge in access_info even for a second, lower role.
create or replace function grants_for_actor() returns table(branch uuid,role_code text,capability text)
 language sql stable security definer set search_path=gymos,pg_catalog,pg_temp as $$
 select g.branch_id,r.code,p.action from tenant_users u
 join branch_grants g on (g.tenant_id,g.grant_id)=(u.tenant_id,u.id)
 join branches b on (b.tenant_id,b.id)=(g.tenant_id,g.branch_id)
 join roles r on r.id=u.role_id join role_permissions rp on rp.role_id=r.id
 join permissions p on p.id=rp.permission_id
 where u.profile_id=actor() and u.tenant_id=scope() and u.active and b.active
 and (elevated() or not exists(
    select from tenant_users privileged join roles role on role.id=privileged.role_id
    where privileged.tenant_id=u.tenant_id and privileged.profile_id=u.profile_id
      and privileged.active and role.code in ('owner','manager')))
$$;

-- Removing a branch role must also retire any unconsumed duplicate invitation.
create function expire_removed_staff_invites() returns trigger
 language plpgsql security definer set search_path=gymos,pg_catalog,pg_temp as $$
begin
 update invitations i set expires_at=clock_timestamp()
 from tenant_users u join roles r on r.id=u.role_id join auth.users a on a.id=u.profile_id
 where u.tenant_id=old.tenant_id and u.id=old.grant_id and r.code in ('manager','reception')
 and i.tenant_id=old.tenant_id and i.branch_id=old.branch_id and i.role_id=u.role_id
 and i.email=lower(a.email) and i.consumed_at is null and i.expires_at>clock_timestamp();
 return old;
end $$;
revoke all on function expire_removed_staff_invites() from public,anon,authenticated,gymos_runtime;
create trigger expire_staff_invites after delete on branch_grants
 for each row execute function expire_removed_staff_invites();
