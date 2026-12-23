set local search_path=gymos,pg_catalog,pg_temp;

-- Only the signed scheduler can consume a pre-issued wakeup. No reusable
-- credential travels through pg_net. Concurrent replays lose the DELETE race.
create function consume_mail_tick(nonce uuid) returns boolean language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
begin
 delete from limits where bucket='mail-tick:'||nonce::text and until_at>clock_timestamp();
 return found;
end $$;
revoke all on function consume_mail_tick(uuid) from public,anon,authenticated,gymos_runtime;
grant execute on function consume_mail_tick(uuid) to gymos_mail;
