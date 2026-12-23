set local search_path=gymos,pg_catalog,pg_temp;

create index email_reply_owner on email_reply_addresses(tenant_id,owner_grant);

-- A caller retaining a transaction snapshot could miss another worker's
-- committed reservations even after waiting for the singleton lock.
create or replace function mail_slot() returns boolean language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
begin
 if current_setting('transaction_isolation')<>'read committed' then return false; end if;
 perform 1 from mail_budget where singleton for update;
 return found and exists(select from mail_capacity where status in ('ready','low'));
end $$;
