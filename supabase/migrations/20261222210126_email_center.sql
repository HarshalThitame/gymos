set local search_path=gymos,pg_catalog,pg_temp;

-- Null identifies a previously operator-verified address.
alter table email_reply_addresses add column owner_grant uuid,
 add foreign key(tenant_id,owner_grant) references tenant_users(tenant_id,id);
create view active_reply_addresses as
 select r.tenant_id,r.mailbox from email_reply_addresses r
 where r.verified_at<=now() and r.revoked_at is null and
 (r.owner_grant is null or exists(
 select from tenant_users u join roles k on k.id=u.role_id and k.code='owner'
 join auth.users a on a.id=u.profile_id
 where u.tenant_id=r.tenant_id and u.id=r.owner_grant and u.active
 and exists(select from branch_grants bg join branches b on b.tenant_id=bg.tenant_id and b.id=bg.branch_id
  where bg.tenant_id=u.tenant_id and bg.grant_id=u.id and b.active)
 and a.email_confirmed_at is not null and a.deleted_at is null and a.email=r.mailbox
 and (a.banned_until is null or a.banned_until<=now())));
revoke all on active_reply_addresses from public,anon,authenticated,gymos_runtime,gymos_mail;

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
 left join active_reply_addresses r on r.tenant_id=t.id
 where t.id=org and t.active);
end $$;

create index email_history_branch on email_outbox(tenant_id,branch_id,created_at desc);
create index renewal_history_branch on notification_jobs(tenant_id,branch_id,created_at desc);

create function email_center(audience text, operation text, choice boolean)
 returns jsonb language plpgsql security definer set search_path=gymos,pg_catalog,pg_temp as $$
declare
 org uuid:=scope(); who uuid:=actor(); grant_key uuid; addr text; fingerprint bytea;
 branches uuid[]; topic text; blocked boolean; result jsonb:='{}'; stats jsonb;
begin
 if audience is null or operation is null or audience not in ('member','owner','platform')
 or operation not in ('read','consent','reply') or (operation='read')<>(choice is null)
 or (operation='reply' and audience<>'owner')
 or (audience<>'member' and not elevated()) then raise insufficient_privilege; end if;
 select email into addr from auth.users where id=who and email_confirmed_at is not null
 and deleted_at is null and (banned_until is null or banned_until<=now());
 if addr is null then raise insufficient_privilege; end if;
 if audience='platform' then
  if current_setting('gymos.host',true) is distinct from '@platform' or operation<>'read'
   or not exists(select from platform_admins where profile_id=who) then raise insufficient_privilege; end if;
  select jsonb_build_object('completed',completed_at,'started',started_at,
   'expired',coalesce(deadline<now(),false)) into result from mail_scheduler;
 else
  select array_agg(distinct branch) into branches from grants_for_actor()
   where role_code=audience and (audience='owner' or capability='self.read');
  if branches is null or (audience='member' and not exists(select from members
    where tenant_id=org and profile_id=who and status='active' and branch_id=any(branches)))
   then raise insufficient_privilege; end if;
  select u.id into grant_key from tenant_users u join roles k on k.id=u.role_id
   where u.tenant_id=org and u.profile_id=who and u.active and k.code=audience for update of u;
  if grant_key is null then raise insufficient_privilege; end if;
  topic:=case audience when 'member' then 'dues' else 'trial' end;
  fingerprint:=sha256(convert_to(lower(addr),'UTF8'));
  blocked:=exists(select from notification_jobs where address_hash=fingerprint and state='bounced')
   or exists(select from email_receipts where blocked_address=fingerprint);
  if operation='consent' then
   if choice and (blocked or (topic='dues' and coalesce(trial_limit(org,'reminders'),0)=0))
    then raise sqlstate 'P0422'; end if;
   if choice then
    insert into email_schedule_consents(tenant_id,grant_id,category,address_hash)
    values(org,grant_key,topic,fingerprint) on conflict(tenant_id,grant_id,category)
    do update set address_hash=excluded.address_hash,opted_at=clock_timestamp(),revoked_at=null;
   else
    update email_schedule_consents set revoked_at=clock_timestamp()
     where tenant_id=org and grant_id=grant_key and category=topic and revoked_at is null;
    update email_outbox set state='cancelled' where tenant_id=org and recipient=who and kind=topic and state='queued';
   end if;
  elsif operation='reply' then
   if choice then
    insert into email_reply_addresses(tenant_id,mailbox,verified_at,owner_grant)
     values(org,addr,now(),grant_key) on conflict(tenant_id)
     do update set mailbox=excluded.mailbox,verified_at=excluded.verified_at,owner_grant=excluded.owner_grant,revoked_at=null;
   else
    update email_reply_addresses set revoked_at=clock_timestamp() where tenant_id=org;
   end if;
  end if;
  result:=jsonb_build_object('blocked',blocked,'enabled',exists(select from email_schedule_consents
   where tenant_id=org and grant_id=grant_key and category=topic and revoked_at is null and address_hash=fingerprint));
  if audience='member' then return result; end if;
  result:=result||jsonb_build_object('account',addr,'reply',(select mailbox from active_reply_addresses where tenant_id=org));
 end if;

 -- Branchless support and trial events are private to the current owner.
 with jobs as (
  select kind,created_at,run_at,coalesce(delivery,state) status,attempt,lease_until,provider_id is not null accepted
   from email_outbox where audience='platform' or (tenant_id=org and
    (branch_id=any(branches) or (branch_id is null and recipient=who)))
  union all
  select 'renewal',created_at,run_at,state,attempt,lease_until,provider_id is not null
   from notification_jobs where audience='platform' or (tenant_id=org and branch_id=any(branches))
 ), recent as (select * from jobs where created_at>=now()-interval '30 days')
 select jsonb_build_object(
  'queued',count(*) filter(where status='queued'),
  'due',count(*) filter(where status='queued' and run_at<=now()),
  'sending',count(*) filter(where status='sending'),
  'stale',count(*) filter(where status='sending' and lease_until<now()),
  'uncertain',count(*) filter(where status='uncertain'),
  'usage',(select count(*) from recent where accepted),
  'delivered',(select count(*) from recent where status='delivered'),
  'failed',(select count(*) from recent where status in ('failed','bounced','suppressed','complained')),
  'outcomes',(select coalesce(jsonb_object_agg(status,n),'{}') from
    (select status,count(*) n from recent group by status) counts),
  'history',case when audience='owner' then
    (select coalesce(jsonb_agg(h order by h.created_at desc),'[]') from
      (select kind,created_at,status,attempt from jobs order by created_at desc limit 25) h)
    else '[]'::jsonb end) into stats from jobs;
 return result||stats;
end $$;
revoke all on function email_center(text,text,boolean) from public,anon,authenticated;
grant execute on function email_center(text,text,boolean) to gymos_runtime;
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
 return jsonb_build_object('enabled',coalesce(opted,false) and not blocked,'blocked',blocked,'consented',coalesce(opted,false));
end $$;
