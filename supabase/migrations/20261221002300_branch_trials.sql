set local search_path=gymos,pg_catalog,pg_temp;
alter table branches add column weekly_hours jsonb;
alter function desk_admin rename to desk_admin_v19;
revoke execute on function desk_admin_v19 from public,anon,authenticated,gymos_runtime;
create function desk_admin(b uuid,c jsonb) returns jsonb language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare g uuid:=scope(); hours jsonb:=c->'days'; result jsonb;
begin
 if c->>'op' not in ('hours','saveHours') then return desk_admin_v19(b,c); end if;
 if (elevated() and directory_access(b) and (allowed(b,'hours.write') or allowed(b,'settings.write')))
   is not true then raise insufficient_privilege; end if;
 if c->>'op'='saveHours' then
  if jsonb_typeof(hours) is distinct from 'array' or jsonb_array_length(hours)<>7 or exists(
   select from jsonb_array_elements_text(hours) d(v) where v is not null and
   (v !~ '^([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9]$' or left(v,5)>=right(v,5)))
  then raise sqlstate 'P0422'; end if;
  update branches set weekly_hours=hours,settings_revision=settings_revision+1
   where tenant_id=g and id=b and active and settings_revision=(c->>'revision')::int;
  if not found then raise sqlstate 'P0409'; end if;
  insert into audit_logs(tenant_id,actor,action,target) values(g,actor(),'hours.updated',b);
 end if;
 select jsonb_build_object('days',weekly_hours,'revision',settings_revision,'zone',timezone)
  into strict result from branches where tenant_id=g and id=b and active;
 return result;
end $$;

alter table leads add column trial_at timestamptz, add column converted_member uuid,
 add column conversion_digest bytea,
 add foreign key(tenant_id,branch_id,converted_member) references members(tenant_id,branch_id,id),
 add check(converted_member is null or (stage='converted' and conversion_digest is not null));
create unique index trial_slot on leads(tenant_id,branch_id,trial_at)
 where trial_at is not null and stage not in ('lost','converted');
create unique index converted_once on leads(tenant_id,branch_id,converted_member) where converted_member is not null;
create index enquiry_replay on website_enquiries(tenant_id,revision,phone,submitted_at);
create or replace function website_enquire(h text,r int,p text,m text) returns void language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare g uuid:=resolve_host(h);
begin
 perform pg_advisory_xact_lock(hashtextextended(g::text||p,23));
 perform 1 from gym_websites where tenant_id=g and published=r
  and (published_site(h)->>'revision')::int=r for share;
 if not found then raise sqlstate 'P0409'; end if;
 if not exists(select from website_enquiries where tenant_id=g and revision=r and phone=p and message=m
    and submitted_at>=now()-interval '10 minutes') then
  insert into website_enquiries(tenant_id,revision,phone,message) values(g,r,p,m);
 end if;
end $$;

alter function lead_command rename to lead_command_v13;
revoke execute on function lead_command_v13 from public,anon,authenticated,gymos_runtime;
create function lead_command(b uuid,c jsonb) returns jsonb language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare g uuid:=scope(); l leads; slot timestamptz; result jsonb; phone_value text; member_id uuid;
 digest_value bytea:=sha256(convert_to(c::text,'UTF8'));
begin
 if lead_access(b) is not true then raise insufficient_privilege; end if;
 if c->>'op' in ('book','convert') then
  select * into l from leads where tenant_id=g and branch_id=b and id=(c->>'id')::uuid for update;
  if not found then raise sqlstate 'P0404'; end if;
  if c->>'op'='convert' then
   if allowed(b,'member.write') is not true then raise insufficient_privilege; end if;
   if c->'adult' is distinct from 'true'::jsonb or jsonb_typeof(c->'reviewed') is distinct from 'boolean'
    then raise sqlstate 'P0422'; end if;
   if l.converted_member is not null and l.conversion_digest=digest_value then
    return jsonb_build_object('member',l.converted_member); end if;
   if l.stage<>'visit' or l.revision is distinct from (c->>'revision')::int then raise sqlstate 'P0409'; end if;
   select phone into strict phone_value from website_enquiries where tenant_id=g and id=l.enquiry and consent_version>0;
   result:=directory_change(b,'create',jsonb_build_array(jsonb_build_object('member_no',c->>'number',
     'name',c->>'name','phone',phone_value,'status','active')),(c->>'reviewed')::boolean);
   if result->>'saved' is distinct from '1' then raise sqlstate 'P0409'; end if;
   select id into strict member_id from members where tenant_id=g and branch_id=b and member_no=c->>'number';
   perform lead_command_v13(b,jsonb_build_object('op','update','id',l.id,'revision',l.revision,
    'stage','converted','note','Registered member'));
   update leads set converted_member=member_id,conversion_digest=digest_value where id=l.id;
   return jsonb_build_object('member',member_id);
  end if;
  slot:=(c->>'at')::timestamptz;
  if slot is null or slot<>date_bin('30 minutes',slot,timestamptz '2000-01-01 00:00+00')
    or l.stage not in ('contacted','visit') then raise sqlstate 'P0422'; end if;
  perform lead_command_v13(b,c||jsonb_build_object('op','update','stage','visit','due',slot,'note','Trial booked '||slot::text));
  update leads set trial_at=slot where id=l.id;
  return jsonb_build_object('at',slot,'revision',l.revision+1);
 end if;
 result:=lead_command_v13(b,c);
 return jsonb_set(result,'{items}',coalesce((select jsonb_agg(x||jsonb_build_object(
  'trialAt',d.trial_at,'member',d.converted_member) order by n)
  from jsonb_array_elements(result->'items') with ordinality j(x,n)
  join leads d on d.tenant_id=g and d.branch_id=b and d.id=(x->>'id')::uuid),'[]'));
exception when unique_violation then raise sqlstate 'P0409';
end $$;
revoke execute on function desk_admin,lead_command from public,anon,authenticated;
grant execute on function desk_admin,lead_command to gymos_runtime;
