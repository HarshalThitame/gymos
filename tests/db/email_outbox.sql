\set ON_ERROR_STOP on
begin;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
update gymos.mail_budget set reviewed_at=now(),expires_at=now()+interval '1 hour',daily_cap=50,monthly_cap=50;
-- Restrict the fixture to this transaction even on a populated test database.
update email_outbox set run_at=now()+interval '1 day' where state='queued';
do $$
declare
 t uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); m uuid:=gen_random_uuid();
 p uuid:=gen_random_uuid(); g uuid:=gen_random_uuid(); x uuid; k uuid; j uuid; l uuid;
 c jsonb; msg jsonb; plan uuid; contract_id uuid; bill uuid; allocation_id uuid;
begin
 insert into auth.users(id,email,email_confirmed_at) values(p,'pilot@example.invalid',now());
 insert into profiles(id) values(p);
 insert into tenants(id,slug) values(t,'mailfixture');
 insert into branches(id,tenant_id,code) values(b,t,'A');
 insert into tenant_users(id,tenant_id,profile_id,role_id)
 select g,t,p,id from roles where code='member';
 insert into branch_grants(tenant_id,grant_id,branch_id) values(t,g,b);
 insert into members(id,tenant_id,branch_id,profile_id,member_no,name,normalized_phone)
 values(m,t,b,p,'M1','Mail test','+919000000001');
 for i in 0..5 loop
   begin
     insert into payments(tenant_id,branch_id,member_id,method,reference,amount)
     values(t,b,m,'cash','mail-'||i,100) returning id into x;
     assert (select count(*) from email_outbox where tenant_id=t and source_id=x)=1;
     if i=0 then raise exception 'rollback'; end if;
   exception when raise_exception then
     assert i=0 and not exists(select from email_outbox where tenant_id=t);
     continue;
   end;
   select id into strict j from email_outbox where tenant_id=t and source_id=x;
   c:=email_claim(); l:=(c->>'lease')::uuid;
   assert (c->>'id')::uuid=j and email_claim() is null;
   begin
     perform email_prepare(j,gen_random_uuid()); assert false;
   exception when no_data_found then null; end;
   if i=1 then
     msg:=email_prepare(j,l);
     assert email_brand(j,l)->>'paise'='100' and not (email_brand(j,l) ? 'reply');
     insert into email_reply_addresses values(t,'desk@example.invalid',now(),null);
     assert email_brand(j,l)->>'reply'='desk@example.invalid';
     update email_reply_addresses set revoked_at=now() where tenant_id=t;
     assert not (email_brand(j,l) ? 'reply');
     begin perform email_brand(j,gen_random_uuid()); assert false; exception when no_data_found then null; end;
     assert msg->>'email'='pilot@example.invalid' and msg->>'event'='receipt'
       and (msg->>'tenant')::uuid=t and (msg->>'branch')::uuid=b;
     perform email_finish(j,l,'accepted',gen_random_uuid());
     begin
       perform email_finish(j,l,'retry',null); assert false;
     exception when no_data_found then null; end;
   elsif i=2 then
     for a in 1..4 loop
       perform email_finish(j,l,'retry',null);
       assert email_claim() is null;
       exit when a=4;
       update email_outbox set run_at=now() where id=j;
       c:=email_claim();
       assert (c->>'lease')::uuid<>l and (c->>'id')::uuid=j;
       l:=(c->>'lease')::uuid;
     end loop;
     assert (select state='failed' from email_outbox where id=j);
     assert (select count(*) from email_attempts where job=j)=4;
   elsif i=3 then
     update email_outbox set lease_until=now()-interval '1 minute' where id=j;
     assert email_claim() is null;
     assert (select state='uncertain' from email_outbox where id=j);
   elsif i=4 then
     update auth.users set email='changed@example.invalid' where id=p;
     assert email_prepare(j,l) is null;
   else
     update tenant_users set active=false where id=g;
     assert email_prepare(j,l) is null;
   end if;
 end loop;
 assert (select count(*) from email_outbox where tenant_id=t and state='cancelled')=2;
 insert into tenant_users(tenant_id,profile_id,role_id)
 select t,p,id from roles where code='owner' returning id into k;
 insert into support_tickets(tenant_id,opened_by,subject) values(t,k,'Test ticket') returning id into x;
 update support_tickets set closed=true,revision=2 where id=x;
 update support_tickets set closed=true where id=x;
 assert (select count(*) from email_outbox where tenant_id=t and source_id=x)=2;
 c:=email_claim();
 assert email_prepare((c->>'id')::uuid,(c->>'lease')::uuid) is null;
 c:=email_claim();
 assert email_prepare((c->>'id')::uuid,(c->>'lease')::uuid)->>'event'='ticket_resolved';
 insert into support_tickets(tenant_id,opened_by,subject) values(t,k,'Second ticket') returning id into x;
 insert into support_messages(tenant_id,ticket,sender,staff,body) values(t,x,p,true,'Private reply');
 update tenant_users set active=true where id=g;
 insert into membership_plans(tenant_id,branch_id,code,revision,unit,duration,price)
 values(t,b,'PASS',1,'months',1,100) returning id into plan;
 insert into memberships(tenant_id,branch_id,member_id,plan_id,terms_snapshot,zone,anchor,start_date,end_exclusive,state)
 values(t,b,m,plan,'{}','Asia/Kolkata',1,current_date-1,current_date+25,'paid') returning id into contract_id;
 insert into tenant_domains(tenant_id,normalized_host,verified) values(t,'mailfixture.example.org',false);
 insert into notification_jobs(tenant_id,branch_id,member_id,contract,expiry,days_before,address_hash,state,lease_until)
 values(t,b,m,contract_id,current_date+7,7,sha256('fixture'::bytea),'sending',now()+interval '1 minute') returning id into j;
 assert not (email_brand(j,null) ? 'host');
 update tenant_domains set verified=true where tenant_id=t;
 assert email_brand(j,null)->>'host'='mailfixture.example.org';
 update notification_jobs set state='cancelled',lease_until=null where id=j;
 begin perform email_brand(j,null); assert false; exception when no_data_found then null; end;
 insert into invoices(tenant_id,branch_id,member_id,contract,total,due_date,member_snapshot)
 values(t,b,m,contract_id,100,current_date,'{}') returning id into bill;
 insert into payment_allocations(tenant_id,branch_id,member_id,payment,invoice,amount)
 select t,b,m,id,bill,100 from payments where tenant_id=t and reference='mail-1' returning id into allocation_id;
 insert into refunds(tenant_id,invoice,allocation,amount,external_ref,reason)
 values(t,bill,allocation_id,100,'refund-one','fixture');
 update memberships set state='cancelled',cancelled_on=current_date where id=contract_id;
 assert (select count(distinct kind) from email_outbox where tenant_id=t)=8;
 assert not exists(select from email_targets where tenant_id=t and kind='membership_started');
 assert (select count(*) from email_targets where tenant_id=t and kind='refund' and recipient=p)=1;
 -- Provider receipts can arrive before commit, out of order, or more than once.
 k:=gen_random_uuid();
 assert receive_email('early',repeat('a',64),k,'delivered')='unmatched';
 update notification_jobs set state='accepted',provider_id=k where id=j;
 assert receive_email('early',repeat('a',64),k,'delivered')='applied';
 assert receive_email('early',repeat('a',64),k,'delivered')='duplicate';
 assert receive_email('early',repeat('b',64),k,'delivered')='conflict';
 assert receive_email('old',repeat('a',64),k,'delayed')='ignored';
 assert (select state='delivered' from notification_jobs where id=j);
 assert receive_email('late',repeat('b',64),k,'complained')='applied';
 assert receive_email('replay',repeat('c',64),k,'delivered')='ignored';
 assert (select state='bounced' from notification_jobs where id=j);
 assert exists(select from email_receipts where event_id='late' and blocked_address=sha256('fixture'::bytea));
 delete from branch_grants where tenant_id=t and grant_id=g;
 assert not exists(select from email_targets where tenant_id=t and branch_id=b);
 insert into branch_grants(tenant_id,grant_id,branch_id) values(t,g,b);
 k:=gen_random_uuid();
 update email_outbox set state='accepted',provider_id=k where tenant_id=t and kind='invoice';
 assert receive_email('delay',repeat('a',64),k,'delayed')='applied';
 assert receive_email('soft',repeat('a',64),k,'failed')='applied';
 assert exists(select from email_targets where tenant_id=t and kind='invoice');
 assert receive_email('good',repeat('a',64),k,'delivered')='applied';
 assert receive_email('hard',repeat('a',64),k,'bounced')='applied';
 assert receive_email('older',repeat('a',64),k,'delivered')='ignored';
 assert (select delivery='bounced' and state='accepted' from email_outbox where provider_id=k);
 assert not exists(select from email_targets where tenant_id=t);
 assert receive_email('blocked',repeat('b',64),k,'suppressed')='applied';
 assert receive_email('complaint',repeat('a',64),k,'complained')='applied';
 assert (select delivery='complained' from email_outbox where provider_id=k);
end $$;
set local role gymos_receipts;
select receipt_limit();
rollback;
