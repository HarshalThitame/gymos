\set ON_ERROR_STOP on
begin;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
do $$
begin
 assert (select status='paused' from mail_capacity);
 -- Other local suites leave delivery history. Isolate these counters until rollback.
 update mail_reservations set reserved_at=now()-interval '32 days';
 update mail_budget set daily_cap=5,monthly_cap=10,reviewed_at=now(),expires_at=now()+interval '1 hour';
 insert into mail_reservations(channel) select 'outbox' from generate_series(1,3);
 assert (select status='ready' and day_used=3 from mail_capacity);
 insert into mail_reservations(channel) values('renewal');
 assert (select status='low' and day_used=4 from mail_capacity);
 insert into mail_reservations(channel) values('renewal');
 assert (select status='exhausted' and day_used=5 from mail_capacity);
 update mail_reservations set reserved_at=now()-interval '25 hours' where reserved_at>now()-interval '1 day';
 insert into mail_reservations(channel) values('outbox'),('outbox'),('outbox');
 assert (select status='low' and day_used=3 and month_used=8 from mail_capacity);
 insert into mail_reservations(channel,reserved_at) values('renewal',now()-interval '30 days'),('outbox',now()-interval '30 days');
 assert (select status='exhausted' and day_used=3 and month_used=10 from mail_capacity);
 update mail_reservations set reserved_at=now()-interval '32 days';
 assert (select status='ready' and month_used=0 from mail_capacity);
 update mail_budget set reviewed_at=now()-interval '2 hours',expires_at=now()-interval '1 hour';
 assert (select status='expired' from mail_capacity);
 raise notice 'SA8 paused, ready, daily and monthly 80 percent, exhaustion, rolling release and expiry passed';
end $$;
rollback;
