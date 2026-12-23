-- Phase E. Keep existing RPC signatures, function ownership and runtime grants.
set local search_path=gymos,pg_catalog,pg_temp;

-- Entitlement loss changes publication state. Invalidate editors holding the old
-- revision so a stale publish cannot silently put the site back on upgrade.
create or replace function sync_site() returns trigger language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
begin
 if tg_op='DELETE' then
  update gym_websites set published=null, revision=revision+1
   where tenant_id=old.tenant_id and published is not null;
 else
  if trial_limit(new.tenant_id,'website')=0 or
   (tg_op='UPDATE' and coalesce(old.paid_until,old.trial_end)<=statement_timestamp()) then
   update gym_websites set published=null, revision=revision+1
    where tenant_id=new.tenant_id and published is not null;
  end if;
  perform seed_site(new.tenant_id);
 end if;
 return null;
end $$;

-- Match the worker's duration checks at the database boundary. Reject a
-- conflicting reversal replay instead of acknowledging an unrelated refund.
do $$
declare src text; patched text;
begin
 src:=pg_get_functiondef('billing_post(text,jsonb)'::regprocedure);
 patched:=replace(src,
  'if amount_in is distinct from i.amount or first_at>now() or last_at<=first_at or',
  $guard$if amount_in is distinct from i.amount or first_at is null or last_at is null
    or first_at>now() or last_at<=first_at
    or (i.cycle='monthly' and extract(epoch from last_at-first_at) not between 27*86400 and 32*86400)
    or (i.cycle='annual' and extract(epoch from last_at-first_at) not between 364*86400 and 367*86400)
    or$guard$);
 if patched=src then raise exception 'Unexpected paid gate'; end if;
 src:=patched;
 patched:=replace(src,'if not exists(select from saas_payments where id=pay and amount>=amount_in)',
  $guard$if amount_in is null or amount_in<=0 or nullif(reversal,'') is null
   or not exists(select from saas_payments where id=pay and amount>=amount_in)$guard$);
 if patched=src then raise exception 'Unexpected reversal gate'; end if;
 src:=patched;
 patched:=replace(src,
  'if found then update saas_subscriptions set status=''review'' where id=s.id; end if;',
  $guard$if found then
    update saas_subscriptions set status='review' where id=s.id;
   elsif not exists(select from saas_reversals r where r.id=reversal and
     (r.tenant_id,r.payment,r.kind,r.amount)=(i.tenant_id,pay,op,amount_in)) then
    result:='review';
   end if;$guard$);
 if patched=src then raise exception 'Unexpected reversal replay'; end if;
 execute patched;

 -- Same lock order as subscription updates and sync_site. Recheck access
 -- after waiting for any concurrent plan change.
 src:=pg_get_functiondef('website_command(uuid,jsonb)'::regprocedure);
 patched:=replace(src,'if website_access(b) is not true then',
  $guard$if not allowed(b,'website.draft') then raise insufficient_privilege; end if;
  perform 1 from saas_subscriptions where tenant_id=g for share;
  if website_access(b) is not true then$guard$);
 if patched=src then raise exception 'Unexpected website gate'; end if;
 execute patched;
end $$;
