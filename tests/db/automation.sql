\set ON_ERROR_STOP on
begin;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
set local role gymos_monitor;
do $$
declare a jsonb;
begin
 a:=monitor_tick();
 assert a->>'event'='open';
 assert monitor_tick()=a;
 perform monitor_ack((a->>'incident')::bigint,'recovered');
 assert monitor_tick()=a;
 perform monitor_ack((a->>'incident')::bigint,'open');
 assert monitor_tick() is null;
end $$;
reset role;
insert into automation_status(task) values ('settlement') on conflict(task) do update set completed=now(),issues=0;
set local role gymos_mail;
select mail_completed();
set local role gymos_billing;
select billing_completed('fixture');
set local role gymos_monitor;
do $$
declare a jsonb:=monitor_tick();
begin
 assert a->>'event'='recovered';
 perform monitor_ack((a->>'incident')::bigint,'recovered');
 assert monitor_tick() is null;
end $$;
reset role;
update mail_budget set daily_cap=5,monthly_cap=6,reviewed_at=now(),expires_at=now()+interval '1 hour';
insert into mail_reservations(channel) select 'outbox' from generate_series(1,4);
do $$
begin
 assert (select status='low' from mail_capacity);
 assert monitor_tick()->>'event'='open';
end $$;
rollback;
