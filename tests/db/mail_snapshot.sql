\set ON_ERROR_STOP on
begin isolation level repeatable read;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
update mail_budget set daily_cap=10,monthly_cap=20,reviewed_at=now(),expires_at=now()+interval '1 hour';
do $$
begin
 assert (select status='ready' from mail_capacity);
 assert not mail_slot();
end $$;
rollback;
