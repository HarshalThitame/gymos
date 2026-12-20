set local search_path=gymos,pg_catalog;
-- Bind the provider session to the exact origin that completed password login.
create table session_hosts(
 id uuid primary key references auth.sessions on delete cascade,
 host text not null, created_at timestamptz not null default now()
);
alter table session_hosts enable row level security;
create function bind_session(sid uuid, fresh boolean) returns boolean language plpgsql
 security definer set search_path=gymos,pg_catalog,pg_temp as $$
declare origin_host text := current_setting('gymos.host',true);
begin
 if not exists(select from auth.sessions where id=sid and user_id=actor()) then return false; end if;
 if fresh then insert into session_hosts(id,host) values(sid,origin_host) on conflict do nothing; end if;
 return exists(select from session_hosts where id=sid and host=origin_host);
end $$;
revoke all on function bind_session(uuid,boolean) from public,anon,authenticated;
grant execute on function bind_session(uuid,boolean) to gymos_runtime;
do $$ declare f regprocedure; begin
 for f in select oid::regprocedure from pg_proc where pronamespace='gymos'::regnamespace and prosecdef loop
  execute format('alter function %s set search_path=gymos,pg_catalog,pg_temp',f);
 end loop;
end $$;
