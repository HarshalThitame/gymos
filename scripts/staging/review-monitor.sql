-- Read-only, for a staging operator. A successful SQL wake only means pg_net enqueue.
select now() as observed_at, j.active,j.schedule,
 (select max(start_time) from cron.job_run_details where jobid=j.jobid and status='succeeded') as last_cron,
 (select max(start_time) from cron.job_run_details where jobid=j.jobid and status='failed') as last_cron_failure,
 (select completed from gymos.automation_status where task='monitor') as monitor_completed,
 (select issues from gymos.automation_status where task='monitor') as issues,
 (select completed from gymos.automation_status where task='mail') as mail_completed,
 (select completed from gymos.automation_status where task='billing') as billing_completed,
 (select completed from gymos.automation_status where task='settlement') as settlement_completed,
 (select count(*) from gymos.webhook_events where state='review') as webhook_review,
 (select count(*) from gymos.billing_outbox where disposition is null) as billing_pending,
 (select count(*) from gymos.billing_outbox where disposition='review') as billing_review,
 (select status from gymos.mail_capacity) as budget,
 (select count(*) from gymos.automation_incidents where closed is null) as operations_open,
 (select max(acknowledged) from gymos.automation_incidents) as last_operations_ack,
 (select count(*) from gymos_watch.mail_incidents where closed is null) as mail_open,
 (select count(*) from gymos_watch.tickets) as outstanding_tickets,
 (select count(*) from (
   select acknowledged,closed,recovered from gymos.automation_incidents
   union all select acknowledged,closed,recovered from gymos_watch.mail_incidents
 ) incidents where acknowledged is null or (closed is not null and recovered is null)) as pending_alerts
from cron.job j where j.jobname='gymos-staging-monitor';
