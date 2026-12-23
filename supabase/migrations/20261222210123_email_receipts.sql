set local search_path=gymos,pg_catalog,pg_temp;
do $$ begin
 if not exists(select from pg_roles where rolname='gymos_receipts') then
  create role gymos_receipts login noinherit nobypassrls;
 end if;
end $$;
grant usage on schema gymos to gymos_receipts;
-- Acceptance and delivery are separate. Keep the E2 attempt and provider reference intact.
alter table email_outbox add column delivery text
 check(delivery in ('delayed','failed','delivered','bounced','suppressed','complained'));
create table email_receipts(
 event_id text primary key, digest text not null, provider_id uuid not null,
 outcome text not null, received_at timestamptz not null default clock_timestamp(),
 applied boolean not null, blocked_address bytea
);
alter table email_receipts enable row level security;
create index email_receipts_provider on email_receipts(provider_id,received_at);
create index email_receipts_blocked on email_receipts(blocked_address) where blocked_address is not null;
revoke all on email_receipts from public,anon,authenticated,gymos_runtime,gymos_mail,gymos_receipts,gymos_monitor,gymos_billing;

create function receipt_limit() returns boolean language sql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
 select throttle('resend-webhook',3000)
$$;

create function receive_email(eid text, fingerprint text, provider uuid, result text)
 returns text language plpgsql security definer set search_path=gymos,pg_catalog,pg_temp as $$
declare
 old_event email_receipts; n notification_jobs; o email_outbox;
 current_result text; next_state text; blocked bytea; advance boolean;
 ranks text[]:=array['delayed','failed','delivered','bounced','suppressed','complained'];
begin
 if eid is null or eid !~ '^[A-Za-z0-9_-]{1,128}$' or fingerprint is null
 or fingerprint !~ '^[a-f0-9]{64}$' or provider is null or result is null
 or not result=any(ranks) then raise invalid_parameter_value; end if;
 perform pg_advisory_xact_lock(hashtextextended(eid,401));
 select * into old_event from email_receipts where event_id=eid;
 if found then
   if (old_event.digest,old_event.provider_id,old_event.outcome)=(fingerprint,provider,result)
   then return 'duplicate'; end if;
   return 'conflict';
 end if;
 select * into n from notification_jobs where provider_id=provider for update;
 select * into o from email_outbox where provider_id=provider for update;
 if n.id is not null and o.id is not null then return 'conflict'; end if;
 -- The provider may post before the worker commits. Ask for a retry.
 if n.id is null and o.id is null then return 'unmatched'; end if;
 current_result:=coalesce(o.delivery,n.state);
 advance:=array_position(ranks,result)>coalesce(array_position(ranks,current_result),0);
 if result in ('bounced','complained','suppressed') then
   blocked:=coalesce(o.address_hash,n.address_hash);
 end if;
 if advance and o.id is not null then
   update email_outbox set delivery=result where id=o.id;
 elsif advance and result<>'delayed' then
   next_state:=case when blocked is not null then 'bounced' else result end;
   update notification_jobs set state=next_state where id=n.id;
   update notification_logs set state=next_state where tenant_id=n.tenant_id and job=n.id and attempt=n.attempt;
 end if;
 insert into email_receipts(event_id,digest,provider_id,outcome,applied,blocked_address)
 values(eid,fingerprint,provider,result,advance,blocked);
 return case when advance then 'applied' else 'ignored' end;
end $$;
revoke all on function receive_email(text,text,uuid,text),receipt_limit()
 from public,anon,authenticated,gymos_runtime,gymos_mail,gymos_monitor,gymos_billing;
grant execute on function receive_email(text,text,uuid,text),receipt_limit() to gymos_receipts;
revoke execute on function delivery_poll(),delivery_result(uuid,text) from gymos_mail;

create or replace function reminder_preference(choice boolean) returns jsonb language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare g uuid:=scope(); m uuid; fingerprint bytea; blocked boolean; opted boolean;
begin
 select x.id,sha256(convert_to(lower(a.email),'UTF8')) into strict m,fingerprint
 from members x join auth.users a on a.id=x.profile_id
 where x.tenant_id=g and x.profile_id=actor() and x.status='active' and allowed(x.branch_id,'self.read')
 and a.email_confirmed_at is not null and a.deleted_at is null for update of x;
 select exists(select from notification_jobs where address_hash=fingerprint and state='bounced') or exists(select from email_receipts where blocked_address=fingerprint) into blocked;
 if choice is true and (blocked or trial_limit(g,'reminders')=0) then raise sqlstate 'P0422'; end if;
 if choice is not null then
  insert into notification_preferences(tenant_id,member_id,enabled,address_hash) values(g,m,choice,fingerprint)
  on conflict(tenant_id,member_id) do update set enabled=choice,address_hash=fingerprint,updated_at=now();
  insert into communication_consents(tenant_id,member_id,actor,decision) values(g,m,actor(),choice);
  if not choice then update notification_jobs set state='cancelled' where tenant_id=g and member_id=m and state='queued'; end if;
 end if;
 select enabled into opted from notification_preferences where tenant_id=g and member_id=m and address_hash=fingerprint;
 return jsonb_build_object('enabled',coalesce(opted,false) and not blocked,'blocked',blocked);
end $$;

create or replace view renewal_candidates as
 select c.tenant_id,c.branch_id,c.member_id,c.id as contract,c.end_exclusive as expiry,
 c.end_exclusive-(statement_timestamp() at time zone c.zone)::date as days_before,
 p.address_hash,a.email,coalesce(s.display_name,t.slug) as gym
 from memberships c join members m on m.tenant_id=c.tenant_id and m.branch_id=c.branch_id and m.id=c.member_id
 join branches b on b.tenant_id=c.tenant_id and b.id=c.branch_id and b.active
 join tenants t on t.id=c.tenant_id and t.active
 left join tenant_settings s on s.tenant_id=t.id
 join auth.users a on a.id=m.profile_id and a.email_confirmed_at is not null and a.deleted_at is null
 join notification_preferences p on p.tenant_id=m.tenant_id and p.member_id=m.id and p.enabled
 and p.address_hash=sha256(convert_to(lower(a.email),'UTF8'))
 where m.status='active' and c.state in ('paid','credit') and c.end_exclusive between current_date and current_date+9
 and c.end_exclusive-(statement_timestamp() at time zone c.zone)::date in (1,7)
 and contract_status(c,statement_timestamp())='active' and trial_limit(c.tenant_id,'reminders')>0
 and exists(select from tenant_users u join branch_grants bg on bg.tenant_id=u.tenant_id and bg.grant_id=u.id
 join roles r on r.id=u.role_id where u.tenant_id=m.tenant_id and u.profile_id=m.profile_id
 and u.active and bg.branch_id=m.branch_id and r.code='member')
 and not exists(select from memberships n where n.tenant_id=c.tenant_id and n.member_id=c.member_id
 and n.state in ('paid','credit') and n.start_date>=c.end_exclusive)
 and not exists(select from notification_jobs j where j.address_hash=p.address_hash and j.state='bounced')
 and not exists(select from email_receipts where blocked_address=p.address_hash);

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
 and not exists(select from email_receipts where blocked_address=sha256(convert_to(lower(a.email),'UTF8')));
