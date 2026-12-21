-- Disposable cluster only. No customer source or outbound integrations.
begin;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
do $$ begin assert not exists(select from gymos.tenants); end $$;
insert into auth.users(id,email,email_confirmed_at)
 select md5('pilot'||i)::uuid,'pilot'||i||'@example.invalid',now() from generate_series(0,3)i;
insert into profiles(id) values(md5('pilot0')::uuid);
insert into platform_admins(profile_id) values(md5('pilot0')::uuid);
set local role gymos_runtime;
set local gymos.aal='aal2';
do $$
declare
 tier text; slug_name text; b uuid; previous_branch uuid; member_key uuid;
 plan_key uuid; contract_key uuid; invoice_key uuid; request_id uuid;
 ticket uuid; result jsonb; batch jsonb; receipt jsonb; payment jsonb;
 amount int; visits int; day_key date; owner_id text;
begin
 for i in 1..3 loop
  tier:=(array['starter','growth','professional'])[i];
  slug_name:='pilot-'||tier;
  owner_id:=md5('pilot'||i)::uuid::text;
  perform set_config('gymos.actor',owner_id,true);
  perform set_config('gymos.host','@accounts',true);
  result:=owner_setup('details',jsonb_build_object('revision',0,'slug',slug_name,
   'name','Sample '||tier,'branch','Main','address','Synthetic gym '||i),'localhost');
  select (item->>'id')::uuid into strict plan_key from jsonb_array_elements(result->'plans') item where item->>'code'=tier;
  perform owner_setup('activate',jsonb_build_object('plan',plan_key,'revision',1),'localhost');
  perform set_config('gymos.host',slug_name||'.localhost',true);
  select id into strict b from branches;
  if previous_branch is not null then
   begin perform branch_report(previous_branch,null,null); assert false;
   exception when insufficient_privilege then null; end;
  end if;
  previous_branch:=b;
  select jsonb_agg(jsonb_build_object('member_no','M'||n,'name','Sample '||tier||' '||chr(64+n),
    'phone','+91900000000'||n,'status','active')) into batch from generate_series(1,i+1)n;
  assert directory_change(b,'preview',batch,false)->'issues'='[]';
  perform member_preview(b,md5(batch::text),false);
  perform member_preview(b,md5(batch::text),true);
  result:=directory_change(b,'import',batch,true);
  assert (result->>'saved')::int=i+1;
  assert jsonb_array_length(directory_change(b,'import',batch,true)->'issues')=i+1;
  assert (select count(*) from members)=i+1;
  assert not exists(select from members where tenant_id<>scope());
  amount:=50000*i;
  result:=contract_command(b,jsonb_build_object('op','plan','code','MONTH','revision',0,'unit','months','duration',1,'price',amount));
  plan_key:=(result->>'id')::uuid;
  result:=contract_command(b,'{"op":"list","number":"M1"}');
  member_key:=(result->>'member')::uuid;
  result:=contract_command(b,jsonb_build_object('op','start','member',member_key,'plan',plan_key,'revision',result->'revision'));
  contract_key:=(result->>'id')::uuid;
  result:=finance_command(b,jsonb_build_object('op','issue','member',member_key,'contract',contract_key,'revision',1),gen_random_uuid());
  invoice_key:=(result->>'id')::uuid;
  for part in 1..2 loop
   payment:=jsonb_build_object('op','receive','member',member_key,'amount',amount/2,
    'method',case when part=1 then 'cash' else 'upi' end,'confirmed',true,'reference','PILOT-'||part,
    'allocations',jsonb_build_array(jsonb_build_object('invoice',invoice_key,'revision',part,'amount',amount/2)));
   request_id:=gen_random_uuid();
   receipt:=finance_command(b,payment,request_id);
   assert finance_command(b,payment,request_id)=receipt;
   result:=finance_command(b,'{"op":"list","number":"M1"}',null);
   assert (result#>>'{invoices,0,due}')::int=amount-(part*amount/2);
   if part=1 then
    begin perform attendance_command(b,'{"op":"manual","number":"M1"}','test',gen_random_uuid()); assert false;
    exception when sqlstate 'P0422' then null; end;
   end if;
  end loop;
  for j in 1..i loop
   result:=attendance_command(b,'{"op":"manual","number":"M1"}','test',gen_random_uuid());
   perform attendance_command(b,jsonb_build_object('op','checkout','visit',result->>'visit'),'test',null);
  end loop;
  day_key:=(branch_report(b,null,null)->>'today')::date;
  result:=branch_report(b,day_key,day_key);
  visits:=(result#>>'{days,0,visits}')::int;
  assert visits=i and (result#>>'{days,0,gross}')::int=amount and (result#>>'{days,0,net}')::int=amount;
  assert (result->>'dues')::int=0 and (result->>'eligible')::int=1;
  result:=operations('{"op":"open","tab":"support","subject":"Training exercise","body":"How do I check today’s visits?"}');
  assert jsonb_array_length(result->'rows')=1;
  ticket:=(result#>>'{rows,0,id}')::uuid;
  perform set_config('gymos.actor',md5('pilot0')::uuid::text,true);
  perform set_config('gymos.host','@platform',true);
  perform operations(jsonb_build_object('op','reply','tab','support','id',ticket,'revision',1,'body','Open Reports and select today.'));
  perform set_config('gymos.actor',owner_id,true);
  perform set_config('gymos.host',slug_name||'.localhost',true);
  result:=operations('{"op":"list","tab":"support"}');
  assert result#>>'{rows,0,messages,1,body}'='Open Reports and select today.';
  result:=operations(jsonb_build_object('op','close','tab','support','id',ticket,'revision',2));
  assert result#>>'{rows,0,closed}'='true';
  raise notice '% | imported % | net paise % | visits % | support closed',tier,i+1,amount,visits;
 end loop;
end $$;
reset role;
do $$ begin
 assert (select count(*) from tenants)=3;
 assert (select count(*) from members)=9;
 assert (select count(*) from payments)=6;
 assert (select sum(amount) from payment_allocations)=300000;
 assert (select count(*) from attendance_logs where out_at is not null)=6;
 assert (select count(*) from support_tickets where closed)=3;
end $$;
\ir tax.sql
rollback;
do $$ begin assert not exists(select from gymos.tenants); end $$;
select 'Pilot simulation passed. Zero tenants retained.';
