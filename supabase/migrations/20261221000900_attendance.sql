set local search_path=gymos,pg_catalog,pg_temp;

insert into saas_features(key) values('qr');
insert into saas_plan_features(plan_id,feature_id,quota)
 select p.id,f.id,1 from saas_plans p cross join saas_features f
 where f.key='qr' and p.code in ('growth','professional');

create table attendance_devices(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null references tenants,
 branch_id uuid not null,proof text not null,revoked_at timestamptz,
 revision bigint not null default 0,created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(tenant_id,id),unique(tenant_id,branch_id,id),
 foreign key(tenant_id,branch_id) references branches(tenant_id,id)
);
create unique index single_display on attendance_devices(tenant_id,branch_id) where revoked_at is null;

create table checkin_tokens(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null references tenants,
 branch_id uuid not null,device uuid not null,revision bigint not null,
 nonce_digest text not null unique check(nonce_digest ~ '^[a-f0-9]{64}$'),
 created_at timestamptz not null default clock_timestamp(),expires_at timestamptz not null,
 unique(tenant_id,id),unique(tenant_id,branch_id,id),unique(tenant_id,branch_id,device,revision),
 foreign key(tenant_id,branch_id,device) references attendance_devices(tenant_id,branch_id,id)
);
create table attendance_logs(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null references tenants,
 branch_id uuid not null,member_id uuid not null,contract uuid not null,token_id uuid,
 request_key uuid,entered_by uuid not null references profiles,
 in_at timestamptz not null,out_at timestamptz check(out_at>=in_at),
 override_reason text check(length(btrim(override_reason)) between 1 and 200),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 revision int not null default 1,unique(tenant_id,id),
 check((token_id is null)<>(request_key is null)),check(token_id is null or override_reason is null),
 unique(tenant_id,entered_by,request_key),unique(tenant_id,member_id,token_id),
 foreign key(tenant_id,branch_id,member_id,contract) references memberships(tenant_id,branch_id,member_id,id),
 foreign key(tenant_id,branch_id,token_id) references checkin_tokens(tenant_id,branch_id,id)
);
create unique index one_open_visit on attendance_logs(tenant_id,branch_id,member_id) where out_at is null;
create index on attendance_logs(tenant_id,branch_id,in_at desc);
create index on attendance_logs(tenant_id,branch_id,member_id,contract);
create index on attendance_logs(tenant_id,branch_id,token_id);
alter table attendance_devices enable row level security;
alter table checkin_tokens enable row level security;
alter table attendance_logs enable row level security;
revoke all on attendance_devices,checkin_tokens,attendance_logs from public,anon,authenticated,gymos_runtime;

create function attendance_command(b uuid,c jsonb,session_proof text,k uuid)
 returns jsonb language plpgsql security definer set search_path=gymos,pg_catalog,pg_temp as $$
declare
 g uuid:=scope(); op text:=c->>'op'; device_id uuid:=(c->>'device')::uuid;
 qr boolean:=trial_limit(g,'qr')>0; who members; pass memberships; visit attendance_logs;
 ticket checkin_tokens; generation bigint; instant timestamptz; why text:=btrim(c->>'reason');
 rows_json jsonb; target_id uuid;
begin
 if trial_limit(g,'members')=0 or not allowed(b,case when op='scan' then 'self.scan' else 'attendance.write' end)
 then raise insufficient_privilege; end if;
 if op='list' then
  select coalesce(jsonb_agg(r),'[]') into rows_json from (
   select l.id,m.name,m.member_no as number,l.in_at,l.out_at,
    case when l.token_id is not null then 'QR' when l.override_reason is not null then 'Override' else 'Manual' end as method,
    l.out_at is null and l.in_at<now()-interval '12 hours' as stale
   from attendance_logs l join members m on m.tenant_id=g and m.id=l.member_id
   where l.tenant_id=g and l.branch_id=b and (not (c?'number') or m.member_no=c->>'number')
   order by (l.out_at is null) desc,l.in_at desc,l.id limit 50
  ) r;
  return jsonb_build_object('visits',rows_json,'override',allowed(b,'override.write'),'qr',qr,
   'device',(select id from attendance_devices where tenant_id=g and branch_id=b and revoked_at is null));
 end if;
 if op in ('rotate','provision','scan') and not qr then raise insufficient_privilege; end if;
 if op='provision' then
  insert into attendance_devices(tenant_id,branch_id,proof) values(g,b,session_proof)
   on conflict do nothing returning id into device_id;
  if not found then raise sqlstate 'P0409'; end if;
 elsif op='revoke' then
  update attendance_devices set revoked_at=clock_timestamp(),updated_at=clock_timestamp(),revision=revision+1
   where tenant_id=g and branch_id=b and id=device_id and revoked_at is null;
  if not found then raise sqlstate 'P0409'; end if;
 elsif op='rotate' then
  update attendance_devices set revision=revision+1,updated_at=clock_timestamp()
   where tenant_id=g and branch_id=b and id=device_id and proof=session_proof and revoked_at is null
   returning revision into generation;
  if not found then raise insufficient_privilege; end if;
  insert into checkin_tokens(tenant_id,branch_id,device,revision,nonce_digest,expires_at)
   values(g,b,device_id,generation,c->>'digest',clock_timestamp()+interval '30 seconds')
   returning * into ticket;
  return jsonb_build_object('expires',ticket.expires_at);
 elsif op='checkout' then
  update attendance_logs set out_at=clock_timestamp(),updated_at=clock_timestamp(),revision=revision+1
   where tenant_id=g and branch_id=b and id=(c->>'visit')::uuid and out_at is null returning * into visit;
  if not found then raise sqlstate 'P0409'; end if;
 elsif op in ('scan','manual') then
  -- Same lock order as contracts, finance and archive. Never trust a scan's member selector.
  select * into who from members where tenant_id=g and branch_id=b and status='active'
   and case when op='scan' then profile_id=actor() else member_no=c->>'number' end for update;
  if not found then raise sqlstate 'P0404'; end if;
  if op='scan' then
   select t.* into ticket from checkin_tokens t join attendance_devices d
    on d.tenant_id=t.tenant_id and d.id=t.device and d.revision=t.revision
    where t.tenant_id=g and t.branch_id=b and t.nonce_digest=c->>'digest' and d.revoked_at is null
    for share of d;
   if not found or not allowed(b,'self.scan') or trial_limit(g,'qr')=0 then raise insufficient_privilege; end if;
   k:=null;
  else
   if k is null or not allowed(b,'attendance.write') or (why is not null and
    (not allowed(b,'override.write') or length(why) not between 1 and 200)) then raise insufficient_privilege; end if;
   select * into visit from attendance_logs where tenant_id=g and entered_by=actor() and request_key=k;
   if found then
    if visit.member_id<>who.id or visit.override_reason is distinct from why then raise sqlstate 'P0409'; end if;
    return jsonb_build_object('visit',visit.id);
   end if;
  end if;
  instant:=clock_timestamp();
  if ticket.expires_at<=instant or not exists(select from saas_subscriptions where tenant_id=g
    and status='trialing' and trial_end>instant) then raise insufficient_privilege; end if;
  select * into pass from memberships where tenant_id=g and branch_id=b and member_id=who.id
   order by (contract_status(memberships,instant) in ('active','frozen')) desc,start_date desc,created_at desc limit 1;
  if not found or contract_status(pass,instant)<>(case when why is null then 'active' else 'expired' end)
   then raise sqlstate 'P0422'; end if;
  insert into attendance_logs(tenant_id,branch_id,member_id,contract,token_id,request_key,entered_by,in_at,override_reason)
   values(g,b,who.id,pass.id,ticket.id,k,actor(),instant,why)
   on conflict do nothing returning * into visit;
  if not found then raise sqlstate 'P0409'; end if;
  if why is not null then op:='override'; end if;
 else raise insufficient_privilege;
 end if;
 target_id:=coalesce(visit.id,device_id);
 insert into audit_logs(tenant_id,actor,action,target) values(g,actor(),'attendance.'||op,target_id);
 return case when device_id is null then jsonb_build_object('visit',visit.id)
  else jsonb_build_object('device',device_id) end;
end $$;
revoke all on function attendance_command from public,anon,authenticated;
grant execute on function attendance_command to gymos_runtime;
