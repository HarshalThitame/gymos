create extension if not exists btree_gist with schema extensions;
set local search_path=gymos,pg_catalog,extensions,pg_temp;

alter table members add unique(tenant_id,branch_id,id);
create table membership_plans(
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references tenants,
 branch_id uuid not null, code text not null check(code ~ '^[A-Z0-9_-]{1,24}$'),
 revision int not null check(revision>0), unit text not null check(unit in ('months','days')),
 duration int not null check(duration between 1 and case unit when 'months' then 60 else 1825 end),
 price bigint not null check(price between 1 and 1000000000), currency text not null default 'INR' check(currency='INR'),
 created_at timestamptz not null default now(),
 unique(tenant_id,id),unique(tenant_id,branch_id,id),unique(tenant_id,branch_id,code,revision),
 foreign key(tenant_id,branch_id) references branches(tenant_id,id)
);
create table memberships(
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references tenants,
 branch_id uuid not null, member_id uuid not null, plan_id uuid not null,
 terms_snapshot jsonb not null, zone text not null, anchor int not null check(anchor between 1 and 31),
 start_date date not null, end_exclusive date not null check(end_exclusive>start_date),
 state text not null default 'pending' check(state in ('pending','paid','credit','cancelled')),
 cancelled_on date, revision int not null default 1,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(tenant_id,id),foreign key(tenant_id,branch_id,member_id) references members(tenant_id,branch_id,id),
 foreign key(tenant_id,branch_id,plan_id) references membership_plans(tenant_id,branch_id,id),
 check((state='cancelled')=(cancelled_on is not null)),
 exclude using gist(tenant_id with =,member_id with =,daterange(start_date,end_exclusive) with &&)
 where(state<>'cancelled') deferrable initially deferred
);
create index on memberships(tenant_id,branch_id,member_id,end_exclusive);
create index on memberships(tenant_id,branch_id,plan_id);
create index on memberships(tenant_id,state,end_exclusive);
create unique index one_pending on memberships(tenant_id,member_id) where state='pending';
create table membership_freezes(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null references tenants,
 contract uuid not null,from_date date not null,until_exclusive date not null,
 reason text not null check(length(btrim(reason)) between 1 and 200),
 created_at timestamptz not null default now(),unique(tenant_id,id),
 foreign key(tenant_id,contract) references memberships(tenant_id,id),
 check(until_exclusive-from_date between 0 and 90),
 exclude using gist(tenant_id with =,contract with =,daterange(from_date,until_exclusive) with &&)
);
create table membership_history(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null references tenants,
 contract uuid not null,sequence int not null,event text not null,actor_id uuid not null references profiles,
 snapshot jsonb not null,created_at timestamptz not null default now(),
 unique(tenant_id,id),unique(tenant_id,contract,sequence),
 foreign key(tenant_id,contract) references memberships(tenant_id,id)
);
create index on membership_history(actor_id);
alter table memberships enable row level security;
alter table membership_plans enable row level security;
alter table membership_freezes enable row level security;
alter table membership_history enable row level security;
revoke all on memberships,membership_plans,membership_freezes,membership_history from public,anon,authenticated,gymos_runtime;

create function term_end(d date,u text,n int,a int) returns date language sql immutable strict as $$
 select case when u='days' then d+n else
 least((date_trunc('month',d::timestamp)+make_interval(months=>n))::date+a-1,
 (date_trunc('month',d::timestamp)+make_interval(months=>n+1))::date-1) end
$$;
create function contract_status(m memberships,instant timestamptz) returns text language sql stable
 set search_path=gymos,pg_catalog,pg_temp as $$
 select case when m.state in ('pending','cancelled') then m.state
 when d<m.start_date then 'scheduled' when d>=m.end_exclusive then 'expired'
 when exists(select from membership_freezes where tenant_id=m.tenant_id and contract=m.id
 and d>=from_date and d<until_exclusive) then 'frozen' else 'active' end
 from (select (instant at time zone m.zone)::date d) clock
$$;

create function protect_archive() returns trigger language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
begin
 if new.status='archived' and exists(select from memberships m where tenant_id=new.tenant_id
 and member_id=new.id and contract_status(m,now()) not in ('expired','cancelled'))
 then raise sqlstate 'P0409'; end if;
 return new;
end $$;
create trigger archive_contract before update of status on members for each row execute function protect_archive();

create function record_contract(m memberships,kind text,detail jsonb) returns void language plpgsql
 set search_path=gymos,pg_catalog,pg_temp as $$
begin
 insert into membership_history(tenant_id,contract,sequence,event,actor_id,snapshot)
 values(m.tenant_id,m.id,m.revision,kind,actor(),to_jsonb(m)||detail);
 insert into audit_logs(tenant_id,actor,action,target) values(m.tenant_id,actor(),'contract.'||kind,m.id);
end $$;

-- Internal only. No runtime execution or HTTP evidence input.
create or replace function qualify_contract(target uuid,allocated bigint,due date,reason text) returns void language plpgsql
 set search_path=gymos,pg_catalog,pg_temp as $$
declare m memberships; total bigint;
begin
 select * into strict m from memberships where tenant_id=scope() and id=target;
 perform 1 from members where tenant_id=m.tenant_id and id=m.member_id and status='active' for update;
 if not found or not directory_access(m.branch_id) or not allowed(m.branch_id,'contract.write')
 then raise insufficient_privilege; end if;
 select * into strict m from memberships where tenant_id=scope() and id=target for update;
 total:=(m.terms_snapshot->>'price')::bigint;
 if m.state<>'pending' or m.start_date<(now() at time zone m.zone)::date or allocated is null
 or allocated not between 0 and total then raise sqlstate 'P0409'; end if;
 if allocated<total and (not allowed(m.branch_id,'override.write') or due is null
 or due<(now() at time zone m.zone)::date or coalesce(length(btrim(reason)),0) not between 1 and 200)
 then raise insufficient_privilege; end if;
 update memberships set state=case when allocated=total then 'paid' else 'credit' end,
 revision=revision+1,updated_at=now() where id=m.id returning * into m;
 update members set revision=revision+1,updated_at=now() where id=m.member_id;
 perform record_contract(m,m.state,jsonb_build_object('allocated',allocated,'due',due,'reason',reason));
end $$;

create or replace function contract_command(b uuid,c jsonb) returns jsonb language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare
 g uuid:=scope(); op text:=c->>'op'; who members; p membership_plans; m memberships; tail memberships;
 f membership_freezes; shifted memberships; z text; today date; first_day date; a int; delta int;
 version int; why text:=btrim(c->>'reason'); status_now text; plans jsonb; periods jsonb;
begin
 if not directory_access(b) or not allowed(b,'contract.write') then raise insufficient_privilege; end if;
 select timezone into strict z from branches where tenant_id=g and id=b and active;
 today:=(now() at time zone z)::date;
 if op='plan' then
  if not allowed(b,'settings.write') then raise insufficient_privilege; end if;
  perform 1 from branches where tenant_id=g and id=b for update;
  select coalesce(max(revision),0) into version from membership_plans
   where tenant_id=g and branch_id=b and code=c->>'code';
  if (version=0 and (select count(distinct code) from membership_plans where tenant_id=g and branch_id=b)>=100)
   or version is distinct from (c->>'revision')::int then raise sqlstate 'P0409'; end if;
  insert into membership_plans(tenant_id,branch_id,code,revision,unit,duration,price)
   values(g,b,c->>'code',version+1,c->>'unit',(c->>'duration')::int,(c->>'price')::bigint) returning * into p;
  insert into audit_logs(tenant_id,actor,action,target) values(g,actor(),'contract.plan',p.id);
  return jsonb_build_object('id',p.id);
 end if;
 if op='list' then
  select coalesce(jsonb_agg(to_jsonb(q)),'[]') into plans from (
   select distinct on(code) id,code,revision,unit,duration,price from membership_plans
   where tenant_id=g and branch_id=b order by code,revision desc limit 100) q;
  if c?'number' then
   select * into who from members where tenant_id=g and branch_id=b and member_no=c->>'number' and status='active';
   if not found then raise sqlstate 'P0404'; end if;
   select coalesce(jsonb_agg(to_jsonb(q)),'[]') into periods from (
    select x.id,x.revision,x.cancelled_on,x.start_date,x.end_exclusive-1 as last_day,x.terms_snapshot as terms,
     contract_status(x,now()) as status,
     (select jsonb_agg(h.event order by h.sequence) from membership_history h
       where h.tenant_id=g and h.contract=x.id) as events,
     (select max(until_exclusive) from membership_freezes where tenant_id=g and contract=x.id) as resumes
    from memberships x where x.tenant_id=g and x.member_id=who.id
    order by (x.state<>'cancelled' and x.end_exclusive>(now() at time zone x.zone)::date) desc,
     x.created_at desc,x.id limit 50) q;
  end if;
  return jsonb_build_object('plans',plans,'manage',allowed(b,'settings.write'),'today',today,
   'name',who.name,'member',who.id,'revision',who.revision,'periods',periods);
 end if;

 select * into who from members where tenant_id=g and branch_id=b and id=(c->>'member')::uuid and status='active' for update;
 if not found or who.revision is distinct from (c->>'revision')::int then raise sqlstate 'P0409'; end if;
 if not directory_access(b) or not allowed(b,'contract.write') then raise insufficient_privilege; end if;
 select * into tail from memberships where tenant_id=g and member_id=who.id and state<>'cancelled'
 order by end_exclusive desc limit 1;
 if op='start' then
  perform 1 from branches where tenant_id=g and id=b for share;
  select * into p from membership_plans where tenant_id=g and branch_id=b and id=(c->>'plan')::uuid;
  if not found or exists(select from membership_plans where tenant_id=g and branch_id=b
   and code=p.code and revision>p.revision) or tail.state='pending' then raise sqlstate 'P0409'; end if;
  first_day:=coalesce((c->>'start')::date,greatest(today,tail.end_exclusive));
  if first_day<today or (tail.end_exclusive>today and first_day<>tail.end_exclusive)
   then raise sqlstate 'P0409'; end if;
  a:=case when first_day=tail.end_exclusive and p.unit='months' and tail.terms_snapshot->>'unit'='months'
    then tail.anchor else extract(day from first_day)::int end;
  insert into memberships(tenant_id,branch_id,member_id,plan_id,terms_snapshot,zone,anchor,start_date,end_exclusive)
   values(g,b,who.id,p.id,to_jsonb(p)-'tenant_id'-'branch_id',z,a,first_day,term_end(first_day,p.unit,p.duration,a))
   returning * into m;
  perform record_contract(m,case when tail.id is null then 'started' else 'renewed' end,'{}');
 elsif op in ('freeze','resume','cancel') then
  select * into m from memberships where tenant_id=g and member_id=who.id and id=(c->>'id')::uuid for update;
  if not found or coalesce(length(why),0) not between 1 and 200 then raise sqlstate 'P0409'; end if;
  status_now:=contract_status(m,now());
  today:=(now() at time zone m.zone)::date;
  if op='cancel' then
   if m.id<>tail.id or status_now in ('expired','cancelled') then raise sqlstate 'P0409'; end if;
   update memberships set state='cancelled',cancelled_on=today,revision=revision+1,updated_at=now()
    where id=m.id returning * into m;
  else
   if op='freeze' and status_now='active' then
    delta:=(c->>'days')::int;
    if delta is null or delta not between 1 and 90 then raise sqlstate 'P0409'; end if;
    insert into membership_freezes(tenant_id,contract,from_date,until_exclusive,reason)
      values(g,m.id,today,today+delta,why);
   elsif op='resume' and status_now='frozen' then
    select * into strict f from membership_freezes where tenant_id=g and contract=m.id
     and from_date<=today and until_exclusive>today;
    delta:=today-f.until_exclusive;
    update membership_freezes set until_exclusive=today where id=f.id;
   else raise sqlstate 'P0409'; end if;
   -- A same-day reversal restores the original month-end anchor.
   for shifted in update memberships set start_date=start_date+delta,end_exclusive=end_exclusive+delta,
    anchor=case when f.from_date=today and revision>1 and exists(select from membership_history prev where prev.tenant_id=g and prev.contract=memberships.id and prev.sequence=memberships.revision and prev.event in ('shifted','freeze')) then
     (select (h.snapshot->>'anchor')::int from membership_history h where h.tenant_id=g
       and h.contract=memberships.id and h.sequence=memberships.revision-1)
     else extract(day from end_exclusive+delta) end,revision=revision+1,updated_at=now()
    where tenant_id=g and member_id=who.id and state<>'cancelled' and start_date>=m.end_exclusive
    returning * loop
    perform record_contract(shifted,'shifted',jsonb_build_object('days',delta));
   end loop;
   update memberships set end_exclusive=end_exclusive+delta,anchor=case when f.from_date=today and revision>1 and exists(select from membership_history prev where prev.tenant_id=g and prev.contract=memberships.id and prev.sequence=memberships.revision and prev.event in ('shifted','freeze')) then
     (select (h.snapshot->>'anchor')::int from membership_history h where h.tenant_id=g
       and h.contract=memberships.id and h.sequence=memberships.revision-1)
     else extract(day from end_exclusive+delta) end,
    revision=revision+1,updated_at=now() where id=m.id returning * into m;
  end if;
  perform record_contract(m,op,jsonb_build_object('reason',why,'days',delta));
 else raise invalid_parameter_value; end if;
 update members set revision=revision+1,updated_at=now() where id=who.id;
 return jsonb_build_object('id',m.id);
end $$;
revoke all on function term_end,contract_status,protect_archive,record_contract,qualify_contract,contract_command
 from public,anon,authenticated,gymos_runtime;
grant execute on function contract_command to gymos_runtime;
