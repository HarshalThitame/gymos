select cron.unschedule(jobid) from cron.job where jobname in ('gymos-test-billing','gymos-test-settlement');
