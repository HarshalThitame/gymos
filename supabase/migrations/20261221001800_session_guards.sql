set local search_path=gymos,pg_catalog,pg_temp;

-- Store only a fingerprint of the current host cookie. No Auth token is persisted.
alter table session_hosts add column cookie_digest text
 check(cookie_digest ~ '^[a-f0-9]{64}$');
create unique index session_cookie on session_hosts(cookie_digest) where cookie_digest is not null;

create or replace function bind_session(sid uuid,fresh boolean) returns boolean language plpgsql
 security definer set search_path=gymos,pg_catalog,pg_temp as $$
declare
 origin_host text:=nullif(current_setting('gymos.host',true),'');
 proof text:=nullif(current_setting('gymos.cookie_digest',true),'');
 prior text:=nullif(current_setting('gymos.prior_digest',true),'');
begin
 if origin_host is null or not exists(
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
  and cookie_digest is not distinct from proof);
end $$;

create function end_session(proof text) returns void language sql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
 delete from session_hosts where cookie_digest=proof and host=current_setting('gymos.host',true)
$$;
revoke all on function end_session(text) from public,anon,authenticated;
grant execute on function end_session(text) to gymos_runtime;
