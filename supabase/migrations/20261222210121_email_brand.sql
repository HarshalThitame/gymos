set local search_path=gymos,pg_catalog,pg_temp;
-- Operator records explicit reply mailbox approval only after verification.
create table email_reply_addresses(
 tenant_id uuid primary key references tenants,
 mailbox text not null check(length(mailbox) between 3 and 254 and mailbox !~ '[[:space:][:cntrl:]]'),
 verified_at timestamptz not null,
 revoked_at timestamptz
);
alter table email_reply_addresses enable row level security;
revoke all on email_reply_addresses from public,anon,authenticated,gymos_runtime,gymos_mail,gymos_monitor,gymos_billing;

create function email_brand(target uuid,token uuid) returns jsonb language plpgsql security definer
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
revoke all on function email_brand(uuid,uuid) from public,anon,authenticated,gymos_runtime,gymos_monitor,gymos_billing;
grant execute on function email_brand(uuid,uuid) to gymos_mail;
