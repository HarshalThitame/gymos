-- Staging only. Preserve the queue and all receipt history.
begin;
drop trigger if exists immediate_mail on gymos.email_outbox;
select cron.unschedule(jobid) from cron.job where jobname='gymos-staging-mail';
commit;
