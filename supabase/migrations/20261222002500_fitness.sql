set local search_path=gymos,pg_catalog,pg_temp;

-- One capability, no directory or finance privileges.
insert into permissions(action) values('fitness.coach');
insert into role_permissions(role_id,permission_id)
 select r.id,p.id from roles r,permissions p where r.code='trainer' and p.action='fitness.coach';

-- Extend only the existing staff allowlists. Abort on unexpected predecessor definitions.
do $$
declare fn regprocedure; src text; changed text;
begin
 foreach fn in array array['issue_invite(uuid,text,text,text)'::regprocedure,
  'accept_invite(text)'::regprocedure,'desk_admin_v19(uuid,jsonb)'::regprocedure,
  'expire_removed_staff_invites()'::regprocedure] loop
  src:=pg_get_functiondef(fn);
  changed:=replace(src,'''manager'',''reception''','''manager'',''reception'',''trainer''');
  if changed=src then raise exception 'Unexpected staff definition %',fn; end if;
  execute changed;
 end loop;
end $$;

create function trainer_invite_gate() returns trigger language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
begin
 if exists(select from roles where id=new.role_id and code='trainer')
 and (trial_limit(new.tenant_id,'pwa')=0 or (tg_op='INSERT' and not elevated()))
 then raise insufficient_privilege; end if;
 return new;
end $$;
revoke all on function trainer_invite_gate from public,anon,authenticated,gymos_runtime;
create trigger trainer_invitation before insert or update of consumed_at on invitations
 for each row execute function trainer_invite_gate();

create table trainer_assignments(
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, branch_id uuid not null,
 member_id uuid not null, trainer_id uuid not null, starts_on date not null, end_exclusive date not null,
 created_at timestamptz not null default now(), revoked_at timestamptz,
 check(starts_on<end_exclusive), unique(tenant_id,branch_id,id),
 foreign key(tenant_id,branch_id) references branches(tenant_id,id),
 foreign key(tenant_id,member_id) references members(tenant_id,id),
 foreign key(tenant_id,trainer_id) references tenant_users(tenant_id,id)
);
create unique index one_coach on trainer_assignments(tenant_id,member_id) where revoked_at is null;
create index on trainer_assignments(tenant_id,trainer_id,branch_id);
create index on trainer_assignments(tenant_id,member_id);
create table exercises(
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, branch_id uuid not null,
 name text not null check(length(trim(name)) between 1 and 80),
 instructions text not null check(length(trim(instructions)) between 1 and 500),
 foreign key(tenant_id,branch_id) references branches(tenant_id,id), unique(tenant_id,branch_id,id)
);
create unique index exercise_name on exercises(tenant_id,branch_id,lower(name));
create table fitness_plans(
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, branch_id uuid not null,
 assignment_id uuid not null, kind text not null check(kind in ('workout','nutrition')),
 revision int not null check(revision>0), published boolean not null, effective_on date not null,
 body text, created_at timestamptz not null default now(),
 check(case when kind='nutrition' then coalesce(length(trim(body)),0) between 1 and 1000 else body is null end),
 foreign key(tenant_id,branch_id,assignment_id) references trainer_assignments(tenant_id,branch_id,id),
 unique(tenant_id,branch_id,assignment_id,kind,revision), unique(tenant_id,branch_id,id)
);
create table workout_items(
 tenant_id uuid not null, branch_id uuid not null, plan_id uuid not null, position int check(position between 1 and 30),
 exercise_id uuid not null, sets int not null check(sets between 1 and 50), reps int not null check(reps between 1 and 500),
 primary key(tenant_id,branch_id,plan_id,position),
 foreign key(tenant_id,branch_id,plan_id) references fitness_plans(tenant_id,branch_id,id),
 foreign key(tenant_id,branch_id,exercise_id) references exercises(tenant_id,branch_id,id)
);
create index on workout_items(tenant_id,branch_id,exercise_id);
create table fitness_entries(
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, branch_id uuid not null,
 assignment_id uuid not null, author uuid not null references profiles, recorded_on date not null,
 revision int not null check(revision>0), metric text not null, unit text not null,
 amount numeric, plan_id uuid, position int, reps int[], created_at timestamptz not null default now(),
 foreign key(tenant_id,branch_id,assignment_id) references trainer_assignments(tenant_id,branch_id,id),
 foreign key(tenant_id,branch_id,plan_id,position) references workout_items(tenant_id,branch_id,plan_id,position),
 unique nulls not distinct(tenant_id,branch_id,assignment_id,recorded_on,metric,plan_id,position,revision),
 check(case when metric='workout' then plan_id is not null and position is not null and unit='reps'
   and amount is null and reps is not null and cardinality(reps) between 1 and 50
   and array_position(reps,null) is null and 1<=all(reps) and 500>=all(reps)
 else plan_id is null and position is null and reps is null and amount is not null
   and amount>0 and amount=round(amount,2) and
   ((metric='weight' and unit='kg' and amount<=600) or
    (metric in ('height','waist') and unit='cm' and amount<=350) or
    (metric='bodyFat' and unit='%' and amount<=100)) end)
);
create index on fitness_entries(tenant_id,branch_id,plan_id,position);
create index on fitness_entries(author);
create table trainer_notes(
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, branch_id uuid not null,
 assignment_id uuid not null, author uuid not null references profiles,
 body text not null check(length(trim(body)) between 1 and 1000), created_at timestamptz not null default now(),
 foreign key(tenant_id,branch_id,assignment_id) references trainer_assignments(tenant_id,branch_id,id)
);
create index on trainer_notes(tenant_id,branch_id,assignment_id,author,created_at);
alter table trainer_assignments enable row level security;
alter table exercises enable row level security;
alter table fitness_plans enable row level security;
alter table workout_items enable row level security;
alter table fitness_entries enable row level security;
alter table trainer_notes enable row level security;
revoke all on trainer_assignments,exercises,fitness_plans,workout_items,fitness_entries,trainer_notes
 from public,anon,authenticated,gymos_runtime,gymos_mail,gymos_billing;

-- Never resurrect an old relationship on re-invite or restore.
create function retire_coaching() returns trigger language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
begin
 if tg_table_name='branch_grants' then
  update trainer_assignments set revoked_at=clock_timestamp()
   where tenant_id=old.tenant_id and branch_id=old.branch_id and trainer_id=old.grant_id and revoked_at is null;
 elsif tg_table_name='members' then
  update trainer_assignments set revoked_at=clock_timestamp()
   where tenant_id=old.tenant_id and member_id=old.id and revoked_at is null
    and (new.status='archived' or new.branch_id<>old.branch_id or
     exists(select from tenant_users u where u.tenant_id=old.tenant_id
       and u.id=trainer_id and u.profile_id=new.profile_id));
 else
  update trainer_assignments set revoked_at=clock_timestamp()
   where tenant_id=old.tenant_id and trainer_id=old.id and revoked_at is null;
 end if;
 return null;
end $$;
revoke all on function retire_coaching from public,anon,authenticated,gymos_runtime;
create trigger retire_branch_coaching after delete on branch_grants for each row execute function retire_coaching();
create trigger retire_member_coaching after update of status,branch_id,profile_id on members
 for each row when(new.status='archived' or new.branch_id<>old.branch_id or new.profile_id is distinct from old.profile_id) execute function retire_coaching();
create trigger retire_trainer_coaching after update of active,role_id on tenant_users
 for each row when(not new.active or new.role_id<>old.role_id) execute function retire_coaching();

-- Explicit projections. This helper cannot be called by application roles.
create function fitness_history(t uuid,b uuid,m uuid,a uuid,coach boolean) returns jsonb
 language sql stable security definer set search_path=gymos,pg_catalog,pg_temp as $$
 with links as (
  select id from trainer_assignments where tenant_id=t and branch_id=b and member_id=m
   and (not coach or id=a)
 ), entries as (
  select e.*,row_number() over(partition by assignment_id,recorded_on,metric,plan_id,position order by revision desc) as rank
  from fitness_entries e where tenant_id=t and branch_id=b and assignment_id in (select id from links)
 ), points as (
  select *,amount-lag(amount) over(partition by metric order by recorded_on,created_at,id) as delta
  from entries where rank=1 and metric<>'workout'
 )
 select jsonb_build_object(
 'plans',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'assignment',assignment_id,
   'kind',kind,'revision',revision,'published',published,'effective',effective_on,'body',body,
   'items',(select jsonb_agg(jsonb_build_object('position',i.position,'exercise',x.id,'name',x.name,
    'instructions',x.instructions,'sets',i.sets,'reps',i.reps) order by i.position)
    from workout_items i join exercises x on (x.tenant_id,x.branch_id,x.id)=(t,b,i.exercise_id)
    where (i.tenant_id,i.branch_id,i.plan_id)=(t,b,p.id))) order by p.created_at desc,revision desc)
  from fitness_plans p where tenant_id=t and branch_id=b and assignment_id in (select id from links)
   and (coach or published)),'[]'::jsonb),
 'entries',coalesce((select jsonb_agg(jsonb_build_object('assignment',assignment_id,'day',recorded_on,
  'metric',metric,'unit',unit,'value',amount,'plan',plan_id,'position',position,'reps',reps,
  'revision',revision,'current',rank=1,'own',author=actor()) order by recorded_on desc,revision desc,id)
  from entries),'[]'::jsonb),
 'trends',coalesce((select jsonb_agg(jsonb_build_object('day',recorded_on,'metric',metric,'unit',unit,
  'value',amount,'delta',delta) order by recorded_on,created_at,id) from points),'[]'::jsonb))
$$;
revoke all on function fitness_history from public,anon,authenticated,gymos_runtime;

create function fitness_command(b uuid,c jsonb) returns jsonb language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare
 t uuid:=scope(); op text:=c->>'op'; today date; m members; a trainer_assignments;
 coach boolean:=allowed(b,'fitness.coach'); staff boolean:=allowed(b,'staff.read') and elevated();
 own boolean:=false; trainer uuid; target_id uuid; result jsonb; d date; last_day date;
 ver int; item jsonb; pos int:=0; pid uuid; key text; prior uuid; actual int[]; max_sets int;
begin
 if t is null or trial_limit(t,'pwa')=0 or op is null then raise insufficient_privilege; end if;
 select (statement_timestamp() at time zone timezone)::date into today from branches
  where tenant_id=t and id=b and active;
 if today is null then raise insufficient_privilege; end if;

 if op in ('library','exercise','roster') then
  if not coach then raise insufficient_privilege; end if;
  if op='roster' then
   select jsonb_agg(jsonb_build_object('assignment',l.id,'member',s.member_no,'name',s.name,
    'start',l.starts_on,'end',l.end_exclusive) order by s.member_no) into result
    from trainer_assignments l join members s on (s.tenant_id,s.branch_id,s.id)=(t,b,l.member_id)
    join tenant_users u on (u.tenant_id,u.id)=(t,l.trainer_id) join roles r on r.id=u.role_id
    where l.tenant_id=t and l.branch_id=b and u.profile_id=actor() and u.active and r.code='trainer'
    and s.status='active' and l.revoked_at is null and today>=l.starts_on and today<l.end_exclusive;
   return coalesce(result,'[]'::jsonb);
  elsif op='library' then
   select jsonb_agg(jsonb_build_object('id',id,'name',name,'instructions',instructions) order by name)
    into result from exercises where tenant_id=t and branch_id=b;
   return coalesce(result,'[]'::jsonb);
  end if;
  insert into exercises(tenant_id,branch_id,name,instructions)
   values(t,b,trim(c->>'name'),trim(c->>'instructions')) returning id into target_id;
 else
  if op in ('assign','assignment','end') then
   if not staff then raise insufficient_privilege; end if;
  elsif op='mine' or (op in ('log','measure') and portal_branch()=b and exists(
    select from members where tenant_id=t and branch_id=b and profile_id=actor() and member_no=c->>'member')) then
   if portal_branch() is distinct from b then raise insufficient_privilege; end if;
   own:=true;
  elsif not coach then raise insufficient_privilege; end if;

  -- Serialize replacement, plan edits and corrections per member.
  select * into m from members where tenant_id=t and branch_id=b and status='active'
   and case when own then profile_id=actor() else member_no=c->>'member' end for update;
  if not found then raise insufficient_privilege; end if;
  select * into a from trainer_assignments where tenant_id=t and branch_id=b and member_id=m.id
   and revoked_at is null and end_exclusive>today for update;
  if op='assign' then
   if not (c ? 'previous') or a.id is distinct from (c->>'previous')::uuid then raise sqlstate 'P0409'; end if;
   d:=(c->>'start')::date; last_day:=(c->>'end')::date;
   if d is null or last_day is null or d<today or last_day<=d or last_day>date '9999-12-31'
    then raise sqlstate 'P0422'; end if;
   select u.id into trainer from branch_grants g join tenant_users u on (u.tenant_id,u.id)=(t,g.grant_id)
    join roles r on r.id=u.role_id where g.tenant_id=t and g.branch_id=b and g.id=(c->>'trainer')::uuid
    and u.active and r.code='trainer' and u.profile_id is distinct from m.profile_id for share of g,u;
   if not found then raise insufficient_privilege; end if;
   update trainer_assignments set revoked_at=clock_timestamp() where tenant_id=t and member_id=m.id and revoked_at is null;
   insert into trainer_assignments(tenant_id,branch_id,member_id,trainer_id,starts_on,end_exclusive)
    values(t,b,m.id,trainer,d,last_day) returning id into target_id;
  elsif op='end' then
   if a.id is null or a.id is distinct from (c->>'assignment')::uuid then raise sqlstate 'P0409'; end if;
   update trainer_assignments set revoked_at=clock_timestamp() where tenant_id=t and id=a.id returning id into target_id;
  elsif op in ('assignment','mine') then
   select jsonb_build_object('assignment',a.id,'trainer',g.id,'start',a.starts_on,'end',a.end_exclusive)
    into result from branch_grants g where g.tenant_id=t and g.branch_id=b and g.grant_id=a.trainer_id;
   result:=coalesce(result,'{}'::jsonb);
   if own then result:=result||fitness_history(t,b,m.id,null,false)||jsonb_build_object('member',m.member_no); end if;
   return result;
  else
   if a.id is null or a.id is distinct from (c->>'assignment')::uuid or a.starts_on>today
    or (not own and not exists(select from tenant_users u join roles r on r.id=u.role_id
      join branch_grants g on (g.tenant_id,g.grant_id)=(t,u.id)
      where u.tenant_id=t and u.id=a.trainer_id and u.active and r.code='trainer'
       and g.branch_id=b and u.profile_id=actor()))
    then raise insufficient_privilege; end if;
   if op='history' then
    return fitness_history(t,b,m.id,a.id,true)||jsonb_build_object('visits',coalesce((
     select jsonb_agg(jsonb_build_object('in',in_at,'out',out_at) order by in_at desc)
     from attendance_logs where tenant_id=t and branch_id=b and member_id=m.id
      and in_at>=a.created_at and in_at>=
       (a.starts_on::timestamp at time zone (select timezone from branches where tenant_id=t and id=b))),'[]'::jsonb));
   elsif op='notes' then
    select jsonb_agg(jsonb_build_object('id',id,'body',body,'at',created_at) order by created_at desc)
     into result from trainer_notes where tenant_id=t and branch_id=b and assignment_id=a.id and author=actor();
    insert into audit_logs(tenant_id,actor,action,target) values(t,actor(),'fitness.notes.read',a.id);
    return coalesce(result,'[]'::jsonb);
   elsif op='note' then
    insert into trainer_notes(tenant_id,branch_id,assignment_id,author,body)
     values(t,b,a.id,actor(),c->>'body') returning id into target_id;
   elsif op in ('nutrition','workout') then
    d:=(c->>'effective')::date;
    if d is null or d<today or d>=a.end_exclusive or jsonb_typeof(c->'publish') is distinct from 'boolean'
     then raise sqlstate 'P0422'; end if;
    select coalesce(max(revision),0) into ver from fitness_plans
     where tenant_id=t and branch_id=b and assignment_id=a.id and kind=op;
    if ver is distinct from (c->>'revision')::int then raise sqlstate 'P0409'; end if;
    insert into fitness_plans(tenant_id,branch_id,assignment_id,kind,revision,published,effective_on,body)
     values(t,b,a.id,op,ver+1,(c->>'publish')::boolean,d,c->>'body') returning id into target_id;
    if op='workout' then
     if coalesce(jsonb_array_length(c->'items'),0) not between 1 and 30 then raise sqlstate 'P0422'; end if;
     for item in select value from jsonb_array_elements(c->'items') loop
      pos:=pos+1;
      insert into workout_items(tenant_id,branch_id,plan_id,position,exercise_id,sets,reps)
       select t,b,target_id,pos,id,(item->>'sets')::int,(item->>'reps')::int from exercises
       where tenant_id=t and branch_id=b and id=(item->>'exercise')::uuid;
      if not found then raise insufficient_privilege; end if;
     end loop;
    end if;
   elsif op in ('log','measure') then
    d:=(c->>'day')::date;
    if d is null or d<a.starts_on or d>today then raise sqlstate 'P0422'; end if;
    if op='log' then
     key:='workout'; pid:=(c->>'plan')::uuid; pos:=(c->>'position')::int;
     select i.sets into max_sets from workout_items i join fitness_plans p on (p.tenant_id,p.branch_id,p.id)=(t,b,i.plan_id)
      where i.tenant_id=t and i.branch_id=b and i.plan_id=pid and i.position=pos
       and p.assignment_id=a.id and p.published and p.effective_on<=d;
     if not found then raise insufficient_privilege; end if;
     actual:=array(select value::int from jsonb_array_elements_text(c->'reps'));
     if cardinality(actual)>max_sets then raise sqlstate 'P0422'; end if;
    else
     key:=c->>'metric'; pos:=null;
    end if;
    select revision,author into ver,prior from fitness_entries where tenant_id=t and branch_id=b
     and assignment_id=a.id and recorded_on=d and metric=key and plan_id is not distinct from pid
     and position is not distinct from pos order by revision desc limit 1;
    if prior is not null and prior<>actor() then raise insufficient_privilege; end if;
    ver:=coalesce(ver,0);
    if ver is distinct from (c->>'revision')::int then raise sqlstate 'P0409'; end if;
    insert into fitness_entries(tenant_id,branch_id,assignment_id,author,recorded_on,revision,metric,unit,amount,plan_id,position,reps)
     values(t,b,a.id,actor(),d,ver+1,key,case when op='log' then 'reps' else c->>'unit' end,
      (c->>'value')::numeric,pid,pos,actual) returning id into target_id;
   else raise insufficient_privilege;
   end if;
  end if;
 end if;
 insert into audit_logs(tenant_id,actor,action,target) values(t,actor(),'fitness.'||op,target_id);
 return jsonb_strip_nulls(jsonb_build_object('id',target_id,'revision',ver+1));
exception when unique_violation then raise sqlstate 'P0409';
 when check_violation or not_null_violation or data_exception then raise sqlstate 'P0422';
end $$;
revoke all on function fitness_command from public,anon,authenticated;
grant execute on function fitness_command to gymos_runtime;
