set local search_path=gymos,pg_catalog,pg_temp;
create table members(
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null references tenants,
 branch_id uuid not null,
 profile_id uuid references profiles,
 member_no text not null check(member_no ~ '^[A-Z0-9][A-Z0-9_-]{0,31}$'),
 name text not null check(length(btrim(name)) between 2 and 100 and name !~ '[[:cntrl:]]'),
 normalized_phone text not null check(normalized_phone ~ '^[+][1-9][0-9]{7,14}$'),
 status text not null default 'active' check(status in ('active','archived')),
 revision integer not null default 1,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(tenant_id,id),unique(tenant_id,member_no),unique(tenant_id,profile_id),
 foreign key(tenant_id,branch_id) references branches(tenant_id,id)
);
create index on members(tenant_id,branch_id,status,normalized_phone);
create index on members(tenant_id,branch_id,lower(name));
create index on members(tenant_id,branch_id,member_no);
create index on members(profile_id);
alter table members enable row level security;
revoke all on members from public,anon,authenticated,gymos_runtime;
grant select on members to gymos_runtime;

create function directory_access(b uuid) returns boolean language sql stable security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
 select allowed(b,'member.write') and trial_limit(scope(),'members')>0
$$;
create policy branch_directory on members for select to gymos_runtime
 using(tenant_id=scope() and directory_access(branch_id));

-- Only aggregate usage crosses branch boundaries, for the shared plan quota.
create function directory_info(b uuid) returns jsonb language plpgsql stable security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
begin
 if not directory_access(b) then raise insufficient_privilege; end if;
 return jsonb_build_object('used',(select count(*) from members where tenant_id=scope() and status='active'),
 'cap',trial_limit(scope(),'members'),'transfer',allowed(b,'data.import') and allowed(b,'data.export'));
end $$;

create function directory_change(b uuid,op text,items jsonb,reviewed boolean) returns jsonb
 language plpgsql security definer set search_path=gymos,pg_catalog,pg_temp as $$
declare
 gym uuid:=scope(); item jsonb; existing members; target uuid; info jsonb;
 n int:=0; added int:=0; issues jsonb:='[]'; warnings jsonb:='[]';
begin
 if not directory_access(b) then raise insufficient_privilege; end if;
 if op in ('preview','import') and not allowed(b,'data.import') then raise insufficient_privilege; end if;
 if op='export' then
  if not allowed(b,'data.export') then raise insufficient_privilege; end if;
  insert into audit_logs(tenant_id,actor,action,target) values(gym,actor(),'members.export',b);
  return '{}'::jsonb;
 end if;
 if op is null or op not in ('preview','import','create','edit','archive','restore')
   or jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items) not between 1 and 1000
   or (op not in ('preview','import') and jsonb_array_length(items)<>1)
 then raise invalid_parameter_value; end if;
 -- Serialize quota decisions and re-read live entitlements after acquiring the lock.
 perform 1 from tenants where id=gym for update;
 info:=directory_info(b);
 if op in ('preview','import') and not allowed(b,'data.import') then raise insufficient_privilege; end if;
 if op in ('edit','archive','restore') then
  item:=items->0;
  select * into existing from members where tenant_id=gym and branch_id=b and id=(item->>'id')::uuid for update;
  if not found or existing.revision is distinct from (item->>'revision')::int
    or (op='restore')<>(existing.status='archived') then raise sqlstate 'P0409'; end if;
  target:=existing.id;
 end if;

 if op in ('create','import','preview','edit') then
  for item in select value from jsonb_array_elements(items) loop
   n:=n+1;
   if op<>'edit' and exists(select from members where tenant_id=gym and member_no=item->>'member_no') then
    issues:=issues||jsonb_build_array(jsonb_build_object('row',n,'message','Member number already in use'));
   end if;
   if exists(select from members where tenant_id=gym and branch_id=b
       and normalized_phone=item->>'phone' and id is distinct from target)
     or (op in ('import','preview') and exists(select from jsonb_array_elements(items) with ordinality j(v,i)
       where j.i<n and j.v->>'phone'=item->>'phone')) then
    warnings:=warnings||jsonb_build_array(n);
   end if;
   if op<>'edit' and item->>'status'='active' then added:=added+1; end if;
  end loop;
 elsif op='restore' then added:=1;
 end if;
 if (info->>'used')::int+added>(info->>'cap')::int and added>0 then
  issues:=issues||jsonb_build_array(jsonb_build_object('row',0,'message','Member limit exceeded'));
 end if;
 if op='preview' or issues<>'[]' or (warnings<>'[]' and reviewed is not true) then
  return jsonb_build_object('issues',issues,'warnings',warnings);
 end if;
 if op in ('edit','archive','restore') then
  update members set name=case when op='edit' then item->>'name' else name end,
    normalized_phone=case when op='edit' then item->>'phone' else normalized_phone end,
    status=case when op='archive' then 'archived' else 'active' end,
    revision=revision+1,updated_at=now() where tenant_id=gym and id=target;
  insert into audit_logs(tenant_id,actor,action,target) values(gym,actor(),'members.'||op,target);
 else
  with saved as (
   insert into members(tenant_id,branch_id,member_no,name,normalized_phone,status)
   select gym,b,v->>'member_no',v->>'name',v->>'phone',v->>'status' from jsonb_array_elements(items) v returning id
  )
  insert into audit_logs(tenant_id,actor,action,target) select gym,actor(),'members.'||op,id from saved;
 end if;
 return jsonb_build_object('saved',jsonb_array_length(items));
end $$;
revoke all on function directory_access(uuid),directory_info(uuid),directory_change(uuid,text,jsonb,boolean) from public,anon,authenticated;
grant execute on function directory_access(uuid),directory_info(uuid),directory_change(uuid,text,jsonb,boolean) to gymos_runtime;
