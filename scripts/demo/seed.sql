set local search_path=gymos,pg_catalog;
set local timezone='Asia/Kolkata';
set local gymos.aal='aal2';
set local role gymos_runtime;
do $$
declare x record; plan uuid; result jsonb;
begin
 for x in select * from demo_gyms loop
  perform set_config('gymos.host','@accounts',true);
  perform set_config('gymos.actor',x.owner_id::text,true);
  result:=owner_setup('details',jsonb_build_object('revision',0,'slug',x.slug,
    'name',x.title,'branch','Main','address',x.city||', Maharashtra'),'localhost');
  select (p->>'id')::uuid into strict plan from jsonb_array_elements(result->'plans') p where p->>'code'=x.tier;
  perform owner_setup('activate',jsonb_build_object('plan',plan,'revision',1),'localhost');
 end loop;
end $$;
reset role;
create temp table scope_demo on commit drop as
 select d.*,t.id gym,b.id branch from demo_gyms d join tenants t using(slug) join branches b on b.tenant_id=t.id;
insert into profiles(id) select member_id from scope_demo where member_id is not null;
insert into tenant_users(tenant_id,profile_id,role_id)
 select gym,member_id,r.id from scope_demo,roles r where member_id is not null and r.code='member';
insert into branch_grants(tenant_id,grant_id,branch_id)
 select gym,u.id,branch from scope_demo join tenant_users u on u.tenant_id=gym and u.profile_id=member_id;
create temp table roster on commit drop as
 select d.*,n,gen_random_uuid() mid,
 (array['Aarav','Isha','Kabir','Neha','Manas','Priya','Ravi','Ananya','Tejas','Meera'])[(n-1)%10+1]||' '||
 (array['Patil','Shah','Kulkarni','Desai','More','Joshi','Pawar'])[(n-1)/10+1] full_name,
 current_date-case when n%7=0 then 34+n%10 when n%11=0 then 1 else (n*7)%30 end start_day
 from scope_demo d cross join lateral generate_series(1,d.size)n;
insert into members(id,tenant_id,branch_id,profile_id,member_no,name,normalized_phone,created_at)
 select mid,gym,branch,case when n=1 then member_id end,'M-'||lpad(n::text,3,'0'),full_name,
 '+91900000'||lpad(n::text,4,'0'),start_day from roster;
insert into membership_plans(tenant_id,branch_id,code,revision,unit,duration,price)
 select gym,branch,'MONTHLY',1,'days',30,fee from scope_demo;
insert into memberships(tenant_id,branch_id,member_id,plan_id,terms_snapshot,zone,anchor,start_date,end_exclusive,state,created_at)
 select gym,branch,mid,p.id,jsonb_build_object('code',p.code,'revision',1,'unit','days','duration',30,'price',fee),
 'Asia/Kolkata',extract(day from start_day),start_day,start_day+30,case when n%11=0 then 'pending' else 'paid' end,start_day
 from roster join membership_plans p on p.tenant_id=gym;
insert into invoices(tenant_id,branch_id,member_id,contract,total,due_date,member_snapshot,created_at)
 select gym,branch,mid,c.id,fee,start_day,jsonb_build_object('name',full_name,'number',m.member_no),start_day
 from roster r join memberships c on c.member_id=mid join members m on m.id=mid;
insert into invoice_items(tenant_id,invoice,description,unit_price,terms,created_at)
 select gym,i.id,'MONTHLY v1',fee,c.terms_snapshot,start_day from roster join invoices i on i.member_id=mid join memberships c on c.id=i.contract;
insert into payments(tenant_id,branch_id,member_id,method,reference,amount,created_at)
 select gym,branch,mid,(array['cash','upi','bank'])[1+n%3],'DEMO-'||n,
 case when n%11=0 then fee/2 else fee end,start_day from roster;
insert into payment_allocations(tenant_id,branch_id,member_id,payment,invoice,amount,created_at)
 select gym,branch,mid,p.id,i.id,p.amount,start_day from roster join payments p on p.member_id=mid join invoices i on i.member_id=mid;
insert into attendance_logs(tenant_id,branch_id,member_id,contract,request_key,entered_by,in_at,out_at)
 select gym,branch,mid,c.id,gen_random_uuid(),owner_id,stamp,case when d=0 and n<=5 then null else stamp+interval '50 minutes' end
 from roster join memberships c on c.member_id=mid cross join generate_series(0,27)d
 cross join lateral (select (current_date-d)+time '06:00'+make_interval(mins=>n*6) stamp) times
 where c.state='paid' and current_date-d>=start_day and current_date-d<c.end_exclusive
 and (n+d)%3<>0 and stamp+interval '50 minutes'<now();
insert into expense_categories(tenant_id,name) select gym,v from scope_demo cross join unnest(array['Rent','Power','Cleaning','Equipment'])v;
insert into expenses(tenant_id,branch_id,category,amount,incurred_on,evidence,reason)
 select gym,branch,c.id,case name when 'Rent' then 1800000 when 'Power' then 320000 else 85000 end,
 current_date-case name when 'Rent' then 20 when 'Power' then 5 when 'Cleaning' then 1 else 3 end,
 'DEMO-'||name,'Sample monthly expense' from scope_demo join expense_categories c on c.tenant_id=gym;
insert into support_tickets(tenant_id,opened_by,subject)
 select gym,u.id,'How do I check monthly collections?' from scope_demo join tenant_users u on u.tenant_id=gym and u.profile_id=owner_id;
insert into support_messages(tenant_id,ticket,sender,staff,body)
 select gym,t.id,owner_id,false,'Please show me where to compare collections and refunds.' from scope_demo join support_tickets t on t.tenant_id=gym;
insert into sales_leads(gym,city,source,contact,requirements,stage,followup_at)
 select 'Demo prospect '||n,city,'Local sample','+91900000000'||n,'Sample walk-through',
 (array['qualified','demo','trial'])[n],now()+make_interval(days=>n)
 from (select city,row_number() over(order by slug)::int n from scope_demo) d;
