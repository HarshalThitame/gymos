\set ON_ERROR_STOP on
begin;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
-- Synthetic plan exists only inside this rolled-back transaction.
insert into saas_plans(code,version,monthly_paise,annual_paise)
 values('matrix',1,100,1000);
insert into saas_plan_features(plan_id,feature_id,quota)
 select p.id,f.id,case f.key when 'branches' then 2 when 'members' then 10 else 1 end
 from saas_plans p cross join saas_features f where p.code='matrix';
insert into tenants(slug) values ('matrix-a'),('matrix-b');
insert into tenant_domains(tenant_id,normalized_host,verified)
 select id,slug||'.localhost',true from tenants where slug in ('matrix-a','matrix-b');
insert into saas_subscriptions(tenant_id,plan_id)
 select t.id,p.id from tenants t,saas_plans p where t.slug in ('matrix-a','matrix-b') and p.code='matrix';
insert into branches(id,tenant_id,code)
 select md5(slug||n)::uuid,id,slug||n from tenants cross join generate_series(1,2)n
 where slug in ('matrix-a','matrix-b');
insert into auth.users(id,email,email_confirmed_at)
 select md5(b.code||r.code)::uuid,b.code||r.code||'@example.invalid',now()
 from branches b cross join roles r where b.code in ('matrix-a1','matrix-a2','matrix-b1','matrix-b2');
insert into profiles(id)
 select id from auth.users where email like 'matrix-%@example.invalid';
insert into tenant_users(tenant_id,profile_id,role_id)
 select b.tenant_id,md5(b.code||r.code)::uuid,r.id from branches b cross join roles r
 where b.code in ('matrix-a1','matrix-a2','matrix-b1','matrix-b2');
insert into branch_grants(tenant_id,grant_id,branch_id)
 select u.tenant_id,u.id,b.id from tenant_users u join roles r on r.id=u.role_id
 join branches b on b.tenant_id=u.tenant_id and u.profile_id=md5(b.code||r.code)::uuid
 where b.code in ('matrix-a1','matrix-a2','matrix-b1','matrix-b2');
insert into members(tenant_id,branch_id,member_no,name,normalized_phone,profile_id)
 select tenant_id,id,upper(code),code,'+919000000001',md5(code||'member')::uuid
 from branches where code in ('matrix-a1','matrix-a2','matrix-b1','matrix-b2');
set local role gymos_runtime;
set local gymos.aal='aal2';
do $$
declare gym text; loc text; who text; target uuid; requested text; other uuid; b uuid; result jsonb;
begin
 foreach gym in array array['matrix-a','matrix-b'] loop
  for i in 1..2 loop
   loc:=gym||i; b:=md5(loc)::uuid; other:=md5(gym||(3-i))::uuid;
   foreach who in array array['owner','manager','reception','trainer','member'] loop
    perform set_config('gymos.host',gym||'.localhost',true);
    perform set_config('gymos.actor',md5(loc||who)::uuid::text,true);
    result:=dashboard(who,b,'2028-01-01','2028-12-31',null,null);
    assert result->>'view'=who and result->>'branch'=b::text;
    assert result->'rows'='[]' and result->>'next' is null;
    assert (result->'metrics' ? 'gross')=(who in ('owner','manager'));
    if who in ('owner','manager') then
     assert result#>>'{metrics,members}'='1' and jsonb_array_length(result->'days')=366;
    else
     begin perform dashboard('owner',b,null,null,null,null); assert false;
     exception when insufficient_privilege then null; end;
    end if;
    if who='owner' then
     result:=owner_directory(b,'','all','all','name',null,false);
     assert result->>'total'='1' and result#>>'{rows,0,member_no}'=upper(loc);
     assert not (result#>'{rows,0}' ?| array['profile_id','tenant_id','notes','pos']);
     begin perform owner_directory(b,'','active','all','name','MISSING',false); assert false;
     exception when sqlstate 'P0409' then null; end;
    else
     begin perform owner_directory(b,'','all','all','name',null,false); assert false;
     exception when insufficient_privilege then null; end;
    end if;
    -- Every actor attempts every other private view on their own branch.
    foreach requested in array array['owner','manager','reception','trainer','member'] loop
     if requested<>who then
      begin perform dashboard(requested,b,null,null,null,null); assert false;
      exception when insufficient_privilege then null; end;
     end if;
    end loop;
    foreach target in array array[other,md5(case gym when 'matrix-a' then 'matrix-b' else 'matrix-a' end||i)::uuid] loop
     begin perform owner_directory(target,'','all','all','number',null,false); assert false;
     exception when insufficient_privilege then null; end;
     begin perform dashboard(who,target,null,null,null,null); assert false;
     exception when insufficient_privilege then null; end;
     begin perform contract_command(target,'{"op":"list","number":"1"}'); assert false;
     exception when insufficient_privilege then null; end;
     begin perform fitness_command(target,'{"op":"roster"}'); assert false;
     exception when insufficient_privilege then null; end;
     begin perform lead_command(target,'{"op":"list"}'); assert false;
     exception when insufficient_privilege then null; end;
     begin perform desk_admin(target,'{"op":"staff"}'); assert false;
     exception when insufficient_privilege then null; end;
     begin perform directory_change(target,'export','[]',false); assert false;
     exception when insufficient_privilege then null; end;
     begin perform directory_change(target,'create','[]',false); assert false;
     exception when insufficient_privilege then null; end;
     begin perform attendance_command(target,'{"op":"list"}','fixture',null); assert false;
     exception when insufficient_privilege then null; end;
     begin perform finance_command(target,'{"op":"list"}',null); assert false;
     exception when insufficient_privilege then null; end;
     begin perform branch_report(target,null,null); assert false;
     exception when insufficient_privilege then null; end;
    end loop;
    assert not exists(select from branches where id<>b);
    assert not exists(select from members where branch_id<>b);
    assert not allowed(other,'member.write');
    assert not directory_access(other);
    assert allowed(b,'refunds.write')=(who='owner');
    assert allowed(b,'staff.read')=(who in ('owner','manager'));
    assert directory_access(b)=(who in ('owner','manager','reception'));
    assert (select count(*) from members)=case when directory_access(b) then 1 else 0 end;
    if who in ('owner','manager') then
     assert branch_report(b,null,null) ? 'days';
     result:=desk_admin(b,'{"op":"staff"}');
     assert (result->>'manage')::boolean=(who='owner');
     assert jsonb_array_length(result->'people')=4;
     assert result::text not like '%'||gym||(3-i)||'%';
    end if;
    if who='member' then
     result:=member_portal();
     assert result->>'number'=upper(loc) and result->>'branch'=b::text;
     assert not (result ?| array['normalized_phone','profile_id','tenant_id','notes']);
    else
     begin perform member_portal(); assert false;
     exception when insufficient_privilege then null; end;
    end if;
    if who='trainer' then assert allowed(b,'fitness.coach') and fitness_command(b,'{"op":"roster"}')='[]'::jsonb; end if;
    perform set_config('gymos.host',case gym when 'matrix-a' then 'matrix-b.localhost' else 'matrix-a.localhost' end,true);
    assert not exists(select from grants_for_actor());
    assert not exists(select from branches);
    assert not exists(select from members);
   end loop;
  end loop;
 end loop;
end $$;
reset role;
-- Seed a current pass with a nonzero balance, plus an unrelated tenant.
insert into membership_plans(tenant_id,branch_id,code,revision,unit,duration,price)
 select tenant_id,id,'WEEK',1,'days',7,12345 from branches where code in ('matrix-a1','matrix-b1');
insert into memberships(tenant_id,branch_id,member_id,plan_id,terms_snapshot,zone,anchor,start_date,end_exclusive,state)
 select m.tenant_id,m.branch_id,m.id,p.id,'{"code":"WEEK"}','Asia/Kolkata',1,d-2,d+5,'credit'
 from members m join membership_plans p using(tenant_id,branch_id)
 cross join (select (now() at time zone 'Asia/Kolkata')::date d) clock
 where m.branch_id in (md5('matrix-a1')::uuid,md5('matrix-b1')::uuid);
insert into invoices(tenant_id,branch_id,member_id,contract,total,due_date,member_snapshot)
 select tenant_id,branch_id,member_id,id,12345,start_date,'{}' from memberships
 where branch_id in (md5('matrix-a1')::uuid,md5('matrix-b1')::uuid);
-- One due, one future, one closed and one lost per tenant.
insert into gym_websites(tenant_id,branch_id,draft)
 select tenant_id,id,'{}' from branches where code in ('matrix-a1','matrix-b1') on conflict do nothing;
insert into website_versions(tenant_id,revision,content)
 select id,1,'{}' from tenants where slug in ('matrix-a','matrix-b');
update gym_websites w set branch_id=md5(t.slug||'1')::uuid,published=1 from tenants t
 where w.tenant_id=t.id and t.slug in ('matrix-a','matrix-b');
insert into website_enquiries(tenant_id,revision,phone,message)
 select id,1,'+919000000001',label from tenants cross join unnest(array['due','future','closed','lost']) label
 where slug in ('matrix-a','matrix-b');
update leads l set stage='lost' from website_enquiries e
 where l.enquiry=e.id and e.message='lost' and l.branch_id in (md5('matrix-a1')::uuid,md5('matrix-b1')::uuid);
insert into lead_followups(tenant_id,lead,assignee,due_at,closed_at)
 select l.tenant_id,l.id,u.id,now()+case when e.message='future' then interval '1 day' else interval '-1 day' end,
 case when e.message='closed' then now() end
 from leads l join website_enquiries e on l.enquiry=e.id join branches b on b.id=l.branch_id
 join tenant_users u on u.profile_id=md5(b.code||'reception')::uuid where b.code in ('matrix-a1','matrix-b1');
set local role gymos_runtime;
set local gymos.host='matrix-a.localhost';
do $$
declare b uuid:=md5('matrix-a1')::uuid; who text; result jsonb; d date:=(now() at time zone 'Asia/Kolkata')::date;
begin
 foreach who in array array['owner','manager','reception'] loop
  perform set_config('gymos.actor',md5('matrix-a1'||who)::uuid::text,true);
  result:=dashboard(who,b,null,null,null,null)->'metrics';
  assert result->>'followupsDue'='1',result;
 end loop;
 perform set_config('gymos.actor',md5('matrix-a1member')::uuid::text,true);
 result:=dashboard('member',b,null,null,null,null)->'metrics';
 assert result=jsonb_build_object('dues',12345,'remainingDates',5,'scan',true,
  'pass',jsonb_build_object('plan','WEEK','status','active','start',d-2,'last',d+4)),result;
end $$;
reset role;
insert into payments(tenant_id,branch_id,member_id,method,reference,amount)
 select m.tenant_id,m.branch_id,m.id,'cash','fixture-'||m.id||n,n
 from members m cross join generate_series(1,21) n where m.branch_id in (md5('matrix-a1')::uuid,md5('matrix-b1')::uuid);
set local role gymos_runtime;
set local gymos.host='matrix-a.localhost';
do $$
declare b uuid:=md5('matrix-a1')::uuid; first_page jsonb; tail jsonb;
begin
 perform set_config('gymos.actor',md5('matrix-a1member')::uuid::text,true);
 first_page:=dashboard('member',b,null,null,null,null);
 assert jsonb_array_length(first_page->'rows')=20;
 tail:=dashboard('member',b,null,null,(first_page#>>'{next,at}')::timestamptz,(first_page#>>'{next,id}')::uuid);
 assert jsonb_array_length(tail->'rows')=1 and tail->>'next' is null;
 assert not exists(select from jsonb_array_elements(first_page->'rows') r where r->>'id'=tail#>>'{rows,0,id}');
 assert (select sum((r->>'amount')::int) from jsonb_array_elements((first_page->'rows')||(tail->'rows')) r)=231;
 begin perform dashboard('member',b,'2028-01-01','2029-01-01',null,null); assert false;
 exception when sqlstate 'P0422' then null; end;
end $$;
reset role;
-- Confirm owner export overflow detection and a debtor beyond the first 1,000 names.
insert into members(tenant_id,branch_id,member_no,name,normalized_phone)
 select tenant_id,id,'Z'||n,'Aaa Test','+919100000001' from branches
 cross join generate_series(1001,2001) n where id=md5('matrix-a1')::uuid;
set local role gymos_runtime;
do $$
declare b uuid:=md5('matrix-a1')::uuid; result jsonb;
begin
 perform set_config('gymos.actor',md5('matrix-a1owner')::uuid::text,true);
 result:=owner_directory(b,'','active','all','name',null,true);
 assert result->>'total'='1002' and jsonb_array_length(result->'rows')=1001;
 result:=owner_directory(b,'','active','dues','name',null,false);
 assert result->>'total'='1' and result#>>'{rows,0,due}'='12345' and result#>>'{rows,0,plan}'='WEEK';
 result:=owner_directory(b,'Aaa','active','all','name','Z1025',false);
 assert result#>>'{rows,0,member_no}'='Z1026' and jsonb_array_length(result->'rows')=26;
end $$;
reset role;
-- Expire only A by time. Keep B active as a control for each role and branch.
update saas_subscriptions set created_at=now()-interval '15 days',trial_end=now()-interval '1 hour'
 where tenant_id=(select id from tenants where slug='matrix-a') and status='trialing';
do $$ begin
 assert exists(select from saas_subscriptions s join tenants t on t.id=s.tenant_id
  where t.slug='matrix-a' and s.status='trialing' and s.trial_end<now());
end $$;
set local role gymos_runtime;
do $$
declare who text; loc text; b uuid; result jsonb;
begin
 for i in 1..2 loop
  foreach who in array array['owner','manager','reception','trainer','member'] loop
   loc:='matrix-a'||i; b:=md5(loc)::uuid;
   perform set_config('gymos.host','matrix-a.localhost',true);
   perform set_config('gymos.actor',md5(loc||who)::uuid::text,true);
   begin perform dashboard(who,b,null,null,null,null); assert false;
   exception when insufficient_privilege then null; end;
   if who='member' then
    begin perform member_portal(); assert false;
    exception when insufficient_privilege then null; end;
   elsif who='trainer' then
    begin perform fitness_command(b,'{"op":"roster"}'); assert false;
    exception when insufficient_privilege then null; end;
   end if;
   loc:='matrix-b'||i; b:=md5(loc)::uuid;
   perform set_config('gymos.host','matrix-b.localhost',true);
   perform set_config('gymos.actor',md5(loc||who)::uuid::text,true);
   result:=dashboard(who,b,null,null,null,null);
   assert result->>'view'=who and result->>'branch'=b::text;
  end loop;
 end loop;
 raise notice 'PASS elapsed trial: 10 dashboard denials, 2 portal and 2 roster denials, 10 active controls';
end $$;
rollback;
