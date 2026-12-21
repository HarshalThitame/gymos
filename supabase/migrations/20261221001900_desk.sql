set local search_path=gymos,pg_catalog,pg_temp;
alter table branches add column settings_revision integer not null default 0;
create function desk_admin(b uuid, c jsonb) returns jsonb
language plpgsql security definer set search_path=gymos,pg_catalog,pg_temp as $$
declare
 t uuid:=scope();
 op text:=c->>'op';
 manage boolean:=allowed(b,'staff.invite');
 people jsonb;
 pending jsonb;
 result jsonb;
begin
 if not elevated() or not directory_access(b) or t is null then raise insufficient_privilege; end if;
 if op in ('settings','save') then
  if not allowed(b,'settings.write') then raise insufficient_privilege; end if;
  if op='save' then
   if coalesce(length(trim(c->>'name')),0) not between 2 and 80
    or coalesce(length(trim(c->>'address')),0) not between 5 and 250
    or ((c->>'name')||(c->>'address')) ~ '[[:cntrl:]]' then raise insufficient_privilege; end if;
   update branches set address=trim(c->>'address'),settings_revision=settings_revision+1
    where tenant_id=t and id=b and active and settings_revision=(c->>'revision')::integer;
   if not found then raise sqlstate 'P0409'; end if;
   update tenant_settings set display_name=trim(c->>'name') where tenant_id=t;
   insert into audit_logs(tenant_id,actor,action,target) values(t,actor(),'settings.updated',b);
  end if;
  select jsonb_build_object('name',s.display_name,'address',x.address,'revision',x.settings_revision,
   'zone',x.timezone,'currency',s.currency) into strict result
   from branches x join tenant_settings s on s.tenant_id=x.tenant_id where x.tenant_id=t and x.id=b;
  return result;
 end if;
 if not allowed(b,'staff.read') or op not in ('staff','cancel','remove') then raise insufficient_privilege; end if;
 if op in ('cancel','remove') then
  if not manage then raise insufficient_privilege; end if;
  if op='cancel' then
   update invitations i set expires_at=clock_timestamp() from roles r
    where i.tenant_id=t and i.branch_id=b and i.id=(c->>'id')::uuid and i.role_id=r.id
    and r.code in ('manager','reception') and i.consumed_at is null and i.expires_at>clock_timestamp();
  else
   delete from branch_grants g using tenant_users u,roles r
    where g.tenant_id=t and g.branch_id=b and g.id=(c->>'id')::uuid
    and u.tenant_id=t and u.id=g.grant_id and u.profile_id<>actor() and u.role_id=r.id
    and r.code in ('manager','reception');
  end if;
  if not found then raise sqlstate 'P0409'; end if;
  insert into audit_logs(tenant_id,actor,action,target) values(t,actor(),'staff.'||op,(c->>'id')::uuid);
 end if;
 select jsonb_agg(jsonb_build_object('id',g.id,'email',a.email,'role',r.code,
  'removable',manage and u.profile_id<>actor() and r.code<>'owner') order by r.code,a.email)
 into people from branch_grants g join tenant_users u on u.id=g.grant_id and u.tenant_id=g.tenant_id
 join roles r on r.id=u.role_id join auth.users a on a.id=u.profile_id
 where g.tenant_id=t and g.branch_id=b and u.active and a.deleted_at is null
 and r.code in ('owner','manager','reception');
 if manage then
  select jsonb_agg(jsonb_build_object('id',i.id,'email',i.email,'role',r.code) order by i.created_at desc)
  into pending from invitations i join roles r on r.id=i.role_id
  where i.tenant_id=t and i.branch_id=b and i.consumed_at is null and i.expires_at>clock_timestamp()
  and r.code in ('manager','reception');
 end if;
 return jsonb_build_object('manage',manage,'people',coalesce(people,'[]'::jsonb),
  'pending',coalesce(pending,'[]'::jsonb));
end $$;
revoke all on function desk_admin(uuid,jsonb) from public,anon,authenticated;
grant execute on function desk_admin(uuid,jsonb) to gymos_runtime;
