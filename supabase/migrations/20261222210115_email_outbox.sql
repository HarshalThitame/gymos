set local search_path=gymos,pg_catalog,pg_temp;

-- No message bodies, provider credentials or plaintext addresses in durable jobs.
create table email_outbox(
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null references tenants, branch_id uuid, member_id uuid,
 recipient uuid not null references profiles, address_hash bytea not null,
 kind text not null check(kind in ('invoice','receipt','refund','membership_started',
   'membership_cancelled','ticket_opened','ticket_reply','ticket_resolved')),
 source_id uuid not null, revision int not null default 1,
 created_at timestamptz not null default clock_timestamp(),
 run_at timestamptz not null default clock_timestamp(),
 state text not null default 'queued' check(state in
 ('queued','sending','accepted','failed','uncertain','cancelled')),
 attempt int not null default 0 check(attempt between 0 and 4),
 lease uuid, lease_until timestamptz, provider_id uuid unique,
 unique(tenant_id,kind,source_id,revision,recipient),
 foreign key(tenant_id,branch_id,member_id) references members(tenant_id,branch_id,id),
 check((branch_id is null)=(member_id is null)),
 check((state='sending')=(lease is not null) and (lease is null)=(lease_until is null)),
 check((state='accepted')=(provider_id is not null))
);
create index on email_outbox(run_at,id) where state='queued';
create index on email_outbox(lease_until) where state='sending';
create index on email_outbox(tenant_id,branch_id,member_id);
create index on email_outbox(recipient);
create table email_attempts(
 job uuid not null references email_outbox, attempt int not null,
 started_at timestamptz not null default clock_timestamp(), finished_at timestamptz,
 outcome text check(outcome in ('accepted','retry','failed','uncertain','cancelled')),
 primary key(job,attempt)
);
alter table email_outbox enable row level security;
alter table email_attempts enable row level security;
revoke all on email_outbox,email_attempts from public,anon,authenticated,gymos_runtime,gymos_mail,gymos_billing,gymos_monitor;

-- One resolver for capture and last-moment authorization. Never trust a caller's address.
create view email_sources as
 select tenant_id,branch_id,member_id,id source_id,'invoice'::text kind,1 revision from invoices
 union all select tenant_id,branch_id,member_id,id,'receipt',1 from payments
 union all select i.tenant_id,i.branch_id,i.member_id,r.id,'refund',1
 from refunds r join invoices i on (i.tenant_id,i.id)=(r.tenant_id,r.invoice)
 union all select tenant_id,branch_id,member_id,id,
 case when state='cancelled' then 'membership_cancelled' else 'membership_started' end,1
 from memberships where state in ('paid','credit','cancelled');
create view email_targets as
 with targets as (
 select s.*,m.profile_id recipient from email_sources s
 join members m on (m.tenant_id,m.branch_id,m.id)=(s.tenant_id,s.branch_id,s.member_id)
 join branches b on (b.tenant_id,b.id)=(m.tenant_id,m.branch_id) and b.active
 where m.status='active' and exists(
 select from tenant_users u join roles r on r.id=u.role_id and r.code='member'
 join branch_grants g on (g.tenant_id,g.grant_id)=(u.tenant_id,u.id)
 where u.active and (u.tenant_id,u.profile_id,g.branch_id)=(m.tenant_id,m.profile_id,m.branch_id))
 union all
 select t.tenant_id,null::uuid,null::uuid,x.source_id,x.kind,x.revision,u.profile_id
 from support_tickets t join tenant_users u on (u.tenant_id,u.id)=(t.tenant_id,t.opened_by)
 join roles r on r.id=u.role_id and r.code='owner'
 cross join lateral (
 select t.id source_id,case when t.closed then 'ticket_resolved' else 'ticket_opened' end kind,
 case when t.closed then t.revision else 1 end revision
 union all select m.id,'ticket_reply',1 from support_messages m
 where m.tenant_id=t.tenant_id and m.ticket=t.id and m.staff and not t.closed
 ) x where u.active
 )
 select x.*,a.email,sha256(convert_to(lower(a.email),'UTF8')) address_hash
 from targets x join tenants t on t.id=x.tenant_id and t.active
 join auth.users a on a.id=x.recipient and a.email_confirmed_at is not null
 where a.deleted_at is null and (a.banned_until is null or a.banned_until<=now())
 and nullif(trim(a.email),'') is not null
 and not exists(select from notification_jobs n where n.state='bounced'
 and n.address_hash=sha256(convert_to(lower(a.email),'UTF8')));
revoke all on email_sources,email_targets from public,anon,authenticated,gymos_runtime,gymos_mail,gymos_monitor,gymos_billing;

create function capture_email() returns trigger language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare event_kind text;
begin
 case tg_table_name
 when 'invoices' then event_kind:='invoice';
 when 'payments' then event_kind:='receipt';
 when 'refunds' then event_kind:='refund';
 when 'memberships' then
   if tg_op='UPDATE' and old.state=new.state then return null; end if;
   if new.state='cancelled' then event_kind:='membership_cancelled';
   elsif new.state in ('paid','credit') and (tg_op='INSERT' or old.state='pending')
     then event_kind:='membership_started';
   else return null; end if;
 when 'support_tickets' then
   if tg_op='INSERT' then event_kind:='ticket_opened';
   elsif new.closed and not old.closed then event_kind:='ticket_resolved';
   else return null; end if;
 when 'support_messages' then
   if not new.staff then return null; end if;
   event_kind:='ticket_reply';
 end case;
 insert into email_outbox(tenant_id,branch_id,member_id,recipient,address_hash,kind,source_id,revision)
 select tenant_id,branch_id,member_id,recipient,address_hash,kind,source_id,revision
 from email_targets where tenant_id=new.tenant_id and kind=event_kind and source_id=new.id
 on conflict(tenant_id,kind,source_id,revision,recipient) do nothing;
 return null;
end $$;
create trigger email_invoice after insert on invoices for each row execute function capture_email();
create trigger email_receipt after insert on payments for each row execute function capture_email();
create trigger email_refund after insert on refunds for each row execute function capture_email();
create trigger email_membership after insert or update of state on memberships for each row execute function capture_email();
create trigger email_ticket after insert or update of closed on support_tickets for each row execute function capture_email();
create trigger email_reply after insert on support_messages for each row execute function capture_email();

create function email_claim() returns jsonb language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare j email_outbox;
begin
 with expired as (
 select id from email_outbox where state='sending' and lease_until<=clock_timestamp()
 order by lease_until limit 50 for update skip locked
 ), held as (
 update email_outbox o set state='uncertain',lease=null,lease_until=null
 from expired e where o.id=e.id returning o.id,o.attempt
 )
 update email_attempts a set outcome='uncertain',finished_at=clock_timestamp()
 from held h where (a.job,a.attempt)=(h.id,h.attempt);
 select * into j from email_outbox where state='queued' and run_at<=clock_timestamp()
 order by run_at,id limit 1 for update skip locked;
 if not found then return null; end if;
 update email_outbox set state='sending',attempt=attempt+1,lease=gen_random_uuid(),
 lease_until=clock_timestamp()+interval '60 seconds' where id=j.id returning * into j;
 insert into email_attempts(job,attempt) values(j.id,j.attempt);
 return jsonb_build_object('id',j.id,'lease',j.lease);
end $$;

create function email_finish(target uuid,token uuid,result text,provider uuid) returns void
 language plpgsql security definer set search_path=gymos,pg_catalog,pg_temp as $$
declare j email_outbox;
begin
 if result is null or result not in ('accepted','retry','failed','uncertain','cancelled')
 or (result='accepted')<>(provider is not null) then raise invalid_parameter_value; end if;
 select * into strict j from email_outbox where id=target and state='sending' and lease=token
 and lease_until>clock_timestamp() for update;
 if result='retry' and j.attempt>=4 then result:='failed'; end if;
 update email_outbox set state=case when result='retry' then 'queued' else result end,
 run_at=case when result='retry' then clock_timestamp()+interval '1 minute'*power(4,j.attempt-1) else run_at end,
 provider_id=provider,lease=null,lease_until=null where id=target;
 update email_attempts set outcome=result,finished_at=clock_timestamp()
 where job=target and attempt=j.attempt;
end $$;

create function email_prepare(target uuid,token uuid) returns jsonb language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare j email_outbox; address text;
begin
 select * into strict j from email_outbox where id=target and state='sending' and lease=token
 and lease_until>clock_timestamp() for update;
 if j.member_id is not null then
   perform 1 from members where tenant_id=j.tenant_id and id=j.member_id for update;
 end if;
 select x.email into address from email_targets x where
 (x.tenant_id,x.kind,x.source_id,x.revision,x.recipient,x.address_hash)=
 (j.tenant_id,j.kind,j.source_id,j.revision,j.recipient,j.address_hash)
 and x.branch_id is not distinct from j.branch_id and x.member_id is not distinct from j.member_id;
 if address is null or j.created_at<clock_timestamp()-interval '24 hours' then
   perform email_finish(target,token,'cancelled',null);
   return null;
 end if;
 return jsonb_build_object('email',address,'tenant',j.tenant_id,'branch',j.branch_id,
 'event',j.kind,'source',j.source_id,'revision',j.revision);
end $$;
revoke all on function capture_email(),email_claim(),email_prepare(uuid,uuid),
 email_finish(uuid,uuid,text,uuid) from public,anon,authenticated,gymos_runtime,gymos_billing,gymos_monitor,gymos_mail;
grant execute on function email_claim(),email_prepare(uuid,uuid),email_finish(uuid,uuid,text,uuid) to gymos_mail;
