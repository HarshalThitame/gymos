begin;
do $$ begin
 if current_setting('gymos.enable_staging_monitor',true) is distinct from 'rvgwcajtzkzjhgdzggum'
 then raise exception 'Staging monitor approval missing'; end if;
end $$;
select cron.schedule('gymos-staging-monitor','2-59/5 * * * *','select gymos_watch.wake()');
commit;
