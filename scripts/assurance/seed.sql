set search_path=gymos,pg_catalog;
insert into auth.users(id,email,email_confirmed_at)
 select md5('actor'||n)::uuid,n||'@example.invalid',now() from generate_series(1,2000)n;
insert into profiles(id) select id from auth.users;
insert into tenants(id,slug) select md5('gym'||n)::uuid,'gym'||n from generate_series(1,2000)n;
insert into tenant_domains(tenant_id,normalized_host,verified) select id,slug||'.localhost',true from tenants;
insert into branches(id,tenant_id,code) select md5('branch'||slug)::uuid,id,'A' from tenants;
insert into tenant_users(tenant_id,profile_id,role_id)
 select id,md5('actor'||substr(slug,4))::uuid,(select id from roles where code='owner') from tenants;
insert into branch_grants(tenant_id,grant_id,branch_id)
 select u.tenant_id,u.id,b.id from tenant_users u join branches b using(tenant_id);
insert into saas_subscriptions(tenant_id,plan_id)
 select id,(select id from saas_plans where code='growth' and available) from tenants;
insert into members(tenant_id,branch_id,member_no,name,normalized_phone)
 select t.id,b.id,i::text,t.slug,'+919000000001' from tenants t join branches b on b.tenant_id=t.id
 cross join lateral generate_series(0,case when t.slug='gym1' then 99 else 0 end)i;
insert into membership_plans(tenant_id,branch_id,code,revision,unit,duration,price)
 select tenant_id,id,'PASS',1,'months',1,10000 from branches;
insert into memberships(tenant_id,branch_id,member_id,plan_id,terms_snapshot,zone,anchor,start_date,end_exclusive,state)
 select m.tenant_id,m.branch_id,m.id,p.id,'{}','Asia/Kolkata',1,current_date-1,current_date+25,'paid'
 from members m join membership_plans p using(tenant_id);
insert into tenant_settings(tenant_id,logo_webp)
 select id,decode('52494646340000005745425056503820280000009001009d012a0400040001402625880274ba00039800fef9a8efed4d8aa9e777e851b2897cc00000','hex') from tenants where slug='gym1';
insert into invoices(tenant_id,branch_id,member_id,contract,total,due_date,member_snapshot)
 select tenant_id,branch_id,member_id,id,10000,current_date,'{}' from memberships;
insert into payments(tenant_id,branch_id,member_id,method,reference,amount)
 select tenant_id,branch_id,member_id,'cash',id::text,total from invoices;
insert into payment_allocations(tenant_id,branch_id,member_id,payment,invoice,amount)
 select tenant_id,branch_id,member_id,id,reference::uuid,amount from payments;
analyze;
