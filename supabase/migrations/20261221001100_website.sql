set local search_path=gymos,pg_catalog,pg_temp;
insert into saas_features(key) values('website');
insert into saas_plan_features(plan_id,feature_id,quota)
 select p.id,f.id,1 from saas_plans p cross join saas_features f
 where f.key='website' and p.code in ('growth','professional');

create table gym_websites(
 tenant_id uuid primary key references tenants on delete cascade,
 branch_id uuid not null, revision int not null default 1,
 draft jsonb not null, published int,
 foreign key(tenant_id,branch_id) references branches(tenant_id,id) on delete cascade
);
create table website_versions(
 tenant_id uuid references gym_websites on delete cascade, revision int,
 content jsonb not null, published_at timestamptz not null default now(),
 primary key(tenant_id,revision)
);
alter table gym_websites add foreign key(tenant_id,published) references website_versions;
create table website_enquiries(
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, revision int not null,
 phone text not null check(phone ~ '^[+]91[6-9][0-9]{9}$'),
 message text not null check(length(message) between 2 and 300),
 submitted_at timestamptz not null default now(), consent_version int not null default 1,
 foreign key(tenant_id,revision) references website_versions on delete cascade
);
create index on website_enquiries(tenant_id,revision);
create index on website_enquiries(tenant_id,submitted_at desc);
alter table gym_websites enable row level security;
alter table website_versions enable row level security;
alter table website_enquiries enable row level security;
revoke all on gym_websites,website_versions,website_enquiries from public,anon,authenticated,gymos_runtime;

create function seed_site(g uuid) returns void language sql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
 insert into gym_websites(tenant_id,branch_id,draft)
 select g,b.id,jsonb_build_object('theme','Performance','palette','Classic',
 'name',coalesce(s.display_name,t.slug),'address',coalesce(b.address,''),
 'headline','Train with us','plans','','offer','','hours','','trainers','','phone','',
 'description','','video','','logo','','cover','','gallery','')
 from tenants t join branches b on b.tenant_id=t.id left join tenant_settings s on s.tenant_id=t.id
 where t.id=g and b.active and trial_limit(g,'website')>0
 order by b.id limit 1 on conflict do nothing
$$;
select seed_site(tenant_id) from saas_subscriptions;
create function sync_site() returns trigger language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
begin
 if tg_op='DELETE' then
  update gym_websites set published=null where tenant_id=old.tenant_id;
 else
  if trial_limit(new.tenant_id,'website')=0 or
    (tg_op='UPDATE' and old.trial_end<=statement_timestamp()) then
   update gym_websites set published=null where tenant_id=new.tenant_id;
  end if;
  perform seed_site(new.tenant_id);
 end if;
 return null;
end $$;
create trigger website_subscription after insert or update or delete on saas_subscriptions
 for each row execute function sync_site();

create function website_access(b uuid) returns boolean language sql stable security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
 select allowed(b,'website.draft') and trial_limit(scope(),'website')>0 and exists(
 select from gym_websites where tenant_id=scope() and branch_id=b)
$$;

create function website_command(b uuid,c jsonb) returns jsonb language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare g uuid:=scope(); w gym_websites; op text:=c->>'op'; owner_ok boolean:=allowed(b,'website.publish');
begin
 if website_access(b) is not true then raise insufficient_privilege; end if;
 select * into strict w from gym_websites where tenant_id=g and branch_id=b for update;
 if op<>'read' then
  if w.revision is distinct from (c->>'revision')::int then raise sqlstate 'P0409'; end if;
  w.revision:=w.revision+1;
  if op='save' then
   w.draft:=w.draft || ((c->'fields') - array['cover','gallery','logo']);
  elsif op='media' and c->>'slot' in ('cover','gallery','logo') then
   w.draft:=jsonb_set(w.draft,array[c->>'slot'],c->'image');
  elsif owner_ok and op='restore' then
   select content into strict w.draft from website_versions where tenant_id=g and revision=(c->>'version')::int;
  elsif owner_ok and op='publish' then
   if exists(select from unnest(array['name','address','headline','plans','hours','description','phone']) k
     where nullif(trim(w.draft->>k),'') is null)
    or w.draft->>'theme' not in ('Performance','Luxury') then raise sqlstate 'P0422'; end if;
   insert into website_versions(tenant_id,revision,content) values(g,w.revision,w.draft);
   w.published:=w.revision;
  elsif owner_ok and op='unpublish' then w.published:=null;
  else raise insufficient_privilege; end if;
  update gym_websites set draft=w.draft,revision=w.revision,published=w.published where tenant_id=g;
  insert into audit_logs(tenant_id,actor,action,target) values(g,actor(),'website.'||op,b);
 end if;
 return jsonb_build_object('revision',w.revision,'draft',w.draft,'published',w.published,'owner',owner_ok,
 'versions',case when owner_ok then (select jsonb_agg(v) from
 (select revision, published_at from website_versions where tenant_id=g order by revision desc limit 50) v) end,
 'enquiries',case when owner_ok then (select jsonb_agg(e) from
 (select phone,message,submitted_at,revision from website_enquiries where tenant_id=g order by submitted_at desc limit 50) e) end);
end $$;

create function published_site(h text) returns jsonb language sql stable security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
 select jsonb_build_object('revision',v.revision,'content',v.content)
 from gym_websites w join website_versions v on v.tenant_id=w.tenant_id and v.revision=w.published
 join branches b on b.tenant_id=w.tenant_id and b.id=w.branch_id and b.active
 where w.tenant_id=resolve_host(h) and trial_limit(w.tenant_id,'website')>0
$$;
create function website_enquire(h text,r int,p text,m text) returns void language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
begin
 insert into website_enquiries(tenant_id,revision,phone,message)
 select tenant_id,r,p,m from gym_websites where tenant_id=resolve_host(h) and published=r
 and (published_site(h)->>'revision')::int=r for share;
 if not found then raise sqlstate 'P0409'; end if;
end $$;
revoke all on function seed_site(uuid),sync_site(),website_access(uuid),website_command(uuid,jsonb),
 published_site(text),website_enquire(text,int,text,text) from public,anon,authenticated,gymos_runtime;
grant execute on function website_access(uuid),website_command(uuid,jsonb),published_site(text),
 website_enquire(text,int,text,text) to gymos_runtime;
