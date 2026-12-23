begin;
do $$ begin
 if current_setting('gymos.enable_test_verification',true) is distinct from 'rvgwcajtzkzjhgdzggum'
 or (select count(distinct task) from gymos_verify.runs where outcome in ('verified','mismatch')
 and completed>now()-interval '30 minutes')<>2 then raise exception 'Verify both tasks before activation'; end if;
end $$;
select cron.schedule('gymos-test-billing','*/5 * * * *',$cmd$select gymos_verify.wake('billing')$cmd$);
select cron.schedule('gymos-test-settlement','30 0 * * *',$cmd$select gymos_verify.wake('settlement')$cmd$);
commit;
