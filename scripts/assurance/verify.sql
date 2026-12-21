set search_path=gymos,pg_catalog;
do $$ begin
 assert (select count(*) from tenants)=2000;
 assert not exists(select from attendance_logs where out_at is null);
 assert (select sum(amount) from payments)=20990000;
 assert (select sum(amount) from payment_allocations)=20990000;
 assert not exists(select from pg_tables where schemaname='gymos' and not rowsecurity);
end $$;
select count(*) as visits from attendance_logs;
