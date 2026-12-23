set local search_path=gymos,pg_catalog,pg_temp;

-- Separate, default-off permissions. Only explicit, address-bound consent qualifies.
create table email_schedule_consents(
 tenant_id uuid not null, grant_id uuid not null, category text not null check(category in ('trial','dues')),
 address_hash bytea not null check(octet_length(address_hash)=32),
 opted_at timestamptz not null default clock_timestamp(), revoked_at timestamptz,
 primary key(tenant_id,grant_id,category),
 foreign key(tenant_id,grant_id) references tenant_users(tenant_id,id)
);
create table mail_scheduler(
 singleton boolean primary key default true check(singleton),
 token uuid, deadline timestamptz, started_at timestamptz, completed_at timestamptz,
 check((token is null)=(deadline is null))
);
insert into mail_scheduler default values;
alter table email_schedule_consents enable row level security;
alter table mail_scheduler enable row level security;
revoke all on email_schedule_consents,mail_scheduler from public,anon,authenticated,gymos_mail,gymos_receipts,gymos_runtime,gymos_monitor,gymos_billing;

create function mail_begin() returns uuid language sql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
 update mail_scheduler set token=gen_random_uuid(),started_at=clock_timestamp(),
 deadline=clock_timestamp()+interval '90 seconds' where singleton and (deadline is null or deadline<=clock_timestamp())
 returning token
$$;
create function mail_end(ticket uuid,success boolean) returns void language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
begin
 update mail_scheduler set token=null,deadline=null,
 completed_at=case when success then clock_timestamp() else completed_at end
 where singleton and token=ticket and deadline>clock_timestamp();
 if not found then raise invalid_parameter_value; end if;
 if success then perform mail_completed(); end if;
end $$;

-- Queue immediately but never claim before 09:00 on the membership's local reminder day.
create function renewal_time() returns trigger language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare tz text;
begin
 select zone into strict tz from memberships where tenant_id=new.tenant_id and id=new.contract;
 new.run_at:=greatest(new.run_at,((new.expiry-new.days_before::int)+time '09:00') at time zone tz);
 return new;
end $$;
create trigger scheduled_renewal before insert on notification_jobs
 for each row execute function renewal_time();
update notification_jobs n set run_at=greatest(n.run_at,((n.expiry-n.days_before::int)+time '09:00') at time zone m.zone)
 from memberships m where n.tenant_id=m.tenant_id and n.contract=m.id and n.state='queued';

alter table email_outbox drop constraint email_outbox_kind_check;
alter table email_outbox add constraint email_outbox_kind_check check(kind in (
 'invoice','receipt','refund','membership_started','membership_cancelled','ticket_opened',
 'ticket_reply','ticket_resolved','trial','dues'));

-- Revision is the scheduled local date, not the current invoice balance.
create view scheduled_email_targets as
 with opted as materialized (
 select p.tenant_id,p.grant_id,p.category,p.address_hash,u.profile_id,a.email
 from email_schedule_consents p join tenant_users u on u.tenant_id=p.tenant_id and u.id=p.grant_id and u.active
 join roles r on r.id=u.role_id and r.code=case when p.category='trial' then 'owner' else 'member' end
 join tenants t on t.id=p.tenant_id and t.active
 join auth.users a on a.id=u.profile_id and a.email_confirmed_at is not null and a.deleted_at is null
 where p.address_hash=sha256(convert_to(lower(a.email),'UTF8')) and p.revoked_at is null
 and p.opted_at<=clock_timestamp() and (a.banned_until is null or a.banned_until<=now())
 and not exists(select from notification_jobs where state='bounced' and address_hash=p.address_hash)
 and not exists(select from email_receipts where blocked_address=p.address_hash)
 )
 select p.tenant_id,e.branch_id,e.member_id,e.source_id,p.category kind,e.send_day-date '2000-01-01' revision,
 p.profile_id recipient,p.email,p.address_hash,(e.send_day+time '09:00') at time zone e.tz due_at
 from opted p cross join lateral (
 select i.branch_id,i.member_id,i.id source_id,c.zone tz,i.due_date+d.n send_day
 from members m join invoices i on (i.tenant_id,i.branch_id,i.member_id)=(m.tenant_id,m.branch_id,m.id)
 join memberships c on c.tenant_id=i.tenant_id and c.id=i.contract
 join branches b on b.tenant_id=i.tenant_id and b.id=i.branch_id and b.active
 join branch_grants g on g.tenant_id=p.tenant_id and g.grant_id=p.grant_id and g.branch_id=i.branch_id
 cross join (values(0),(3),(7)) d(n)
 where p.category='dues' and m.tenant_id=p.tenant_id and m.profile_id=p.profile_id and m.status='active'
 and i.due_date between current_date-9 and current_date+1 and c.state in ('paid','credit')
 and i.due_date+d.n=(statement_timestamp() at time zone c.zone)::date
 and trial_limit(i.tenant_id,'reminders')>0 and (select due from invoice_balance(i))>0
 union all
 select null,null,s.id,coalesce(st.timezone,'Asia/Kolkata'),d.send_day
 from saas_subscriptions s left join tenant_settings st on st.tenant_id=s.tenant_id
 cross join (values(7),(3),(1)) x(n)
 cross join lateral (select (s.trial_end at time zone coalesce(st.timezone,'Asia/Kolkata'))::date-x.n send_day) d
 where p.category='trial' and s.tenant_id=p.tenant_id and s.status='trialing' and s.trial_end>statement_timestamp()
 and d.send_day=(statement_timestamp() at time zone coalesce(st.timezone,'Asia/Kolkata'))::date
 offset 0
 ) e;
revoke all on scheduled_email_targets from public,anon,authenticated,gymos_mail,gymos_receipts,gymos_runtime,gymos_monitor,gymos_billing;

create function queue_scheduled_email() returns int language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare n int;
begin
 insert into email_outbox(tenant_id,branch_id,member_id,source_id,kind,revision,recipient,address_hash,run_at)
 select tenant_id,branch_id,member_id,source_id,kind,revision,recipient,address_hash,due_at
 from scheduled_email_targets s where not exists(select from email_outbox o where
 (o.tenant_id,o.kind,o.source_id,o.revision,o.recipient)=(s.tenant_id,s.kind,s.source_id,s.revision,s.recipient))
 order by due_at,source_id limit 500 on conflict do nothing;
 get diagnostics n=row_count;
 return n;
end $$;
revoke all on function mail_begin(),mail_end(uuid,boolean),queue_scheduled_email(),renewal_time()
 from public,anon,authenticated,gymos_runtime,gymos_mail,gymos_receipts,gymos_monitor,gymos_billing;
grant execute on function mail_begin(),mail_end(uuid,boolean),queue_scheduled_email() to gymos_mail;

create or replace view email_targets as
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
 and n.address_hash=sha256(convert_to(lower(a.email),'UTF8')))
 and not exists(select from email_receipts where blocked_address=sha256(convert_to(lower(a.email),'UTF8')))
 union all select tenant_id,branch_id,member_id,source_id,kind,revision,recipient,email,address_hash
 from scheduled_email_targets where due_at<=statement_timestamp();

create or replace function email_brand(target uuid,token uuid) returns jsonb language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare org uuid; job email_outbox; amount_paise bigint; day date;
begin
 if token is null then
   select tenant_id into strict org from notification_jobs
    where id=target and state='sending' and lease_until>clock_timestamp();
 else
   select * into strict job from email_outbox where id=target and lease=token
    and state='sending' and lease_until>clock_timestamp();
   org:=job.tenant_id;
   case job.kind
   when 'invoice' then select total,due_date into strict amount_paise,day from invoices where tenant_id=org and id=job.source_id;
   when 'receipt' then select amount into strict amount_paise from payments where tenant_id=org and id=job.source_id;
   when 'refund' then select amount into strict amount_paise from refunds where tenant_id=org and id=job.source_id;
   when 'membership_started' then select start_date into strict day from memberships where tenant_id=org and id=job.source_id;
   when 'membership_cancelled' then select cancelled_on into strict day from memberships where tenant_id=org and id=job.source_id;
   when 'trial' then select (trial_end at time zone coalesce((select timezone from tenant_settings where tenant_id=org),'Asia/Kolkata'))::date into strict day
     from saas_subscriptions where tenant_id=org and id=job.source_id and status='trialing';
   when 'dues' then select d.due,i.due_date into strict amount_paise,day from invoices i
     cross join lateral invoice_balance(i) d where i.tenant_id=org and i.id=job.source_id and d.due>0;
   else null;
   end case;
 end if;
 return (select jsonb_strip_nulls(jsonb_build_object(
   'gym',coalesce(s.display_name,t.slug),
   'host',(select normalized_host from tenant_domains where tenant_id=org and verified order by created_at,id limit 1),
   'logo',replace(encode(s.logo_webp,'base64'),E'\n',''),
   'reply',r.mailbox,'paise',amount_paise::text,'date',day))
 from tenants t left join tenant_settings s on s.tenant_id=t.id
 left join email_reply_addresses r on r.tenant_id=t.id and r.verified_at<=now() and r.revoked_at is null
 where t.id=org and t.active);
end $$;
