set local search_path=gymos,pg_catalog,pg_temp;
create table member_previews (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null references tenants,branch_id uuid not null,
 actor_id uuid not null references profiles, digest text not null,
 created_at timestamptz not null default now(),
 unique(tenant_id,id),unique(tenant_id,branch_id,actor_id),
 foreign key(tenant_id,branch_id) references branches(tenant_id,id)
);
alter table member_previews enable row level security;
revoke all on member_previews from public,anon,authenticated,gymos_runtime;
create function member_preview(b uuid, fingerprint text, consume boolean) returns void
language plpgsql security definer set search_path=gymos,pg_catalog,pg_temp as $$
begin
 if not directory_access(b) or not allowed(b,'data.import') then raise insufficient_privilege; end if;
 if consume then
  delete from member_previews where tenant_id=scope() and branch_id=b and actor_id=actor()
   and digest=fingerprint and created_at>now()-interval '15 minutes';
  if not found then raise sqlstate 'P0409'; end if;
 else
  insert into member_previews(tenant_id,branch_id,actor_id,digest) values(scope(),b,actor(),fingerprint)
  on conflict(tenant_id,branch_id,actor_id) do update set digest=excluded.digest,created_at=now();
 end if;
end $$;
revoke all on function member_preview(uuid,text,boolean) from public,anon,authenticated;
grant execute on function member_preview(uuid,text,boolean) to gymos_runtime;
