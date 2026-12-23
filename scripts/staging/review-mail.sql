-- Read-only staging snapshot. No monitor_tick, acknowledgements or queue claims.
with expected(task,age_limit) as (
 values ('mail', interval '15 minutes'), ('billing', interval '15 minutes'),
        ('settlement', interval '26 hours'), ('monitor', interval '15 minutes')
)
select now() as observed_at,
 (select array_agg(e.task order by e.task) from expected e left join gymos.automation_status a using(task)
   where a.completed is null or a.completed<=now()-e.age_limit or a.issues<>0) as needs_attention,
 (select count(*) from gymos.billing_outbox where disposition is null
    and created_at<now()-interval '15 minutes') as overdue_billing,
 (select count(*) from (select i.intent from gymos.saas_invoices i join gymos.saas_payments p
   on p.invoice=i.id and p.amount=i.amount group by i.intent having count(distinct i.starts)>1) paid) as repeat_paid_intents,
 (select count(*) from supabase_migrations.schema_migrations) as migrations,
 (select count(*) from pg_tables where schemaname='gymos' and rowsecurity) as rls_tables,
 (select count(*) from pg_tables where schemaname='gymos' and not rowsecurity) as without_rls,
 (select to_jsonb(c) from gymos.mail_capacity c) as capacity,
 (select jsonb_agg(jsonb_build_array(task,completed,issues)) from gymos.automation_status) as heartbeats,
 (select count(*) from gymos.automation_incidents where closed is null) as open_incidents,
 (select count(*) from gymos.automation_incidents where acknowledged is null or
   (closed is not null and recovered is null)) as pending_alerts,
 (select jsonb_agg(jsonb_build_array(schedule,active)) from cron.job where jobname='gymos-staging-mail') as scheduler,
 (select count(*) from cron.job_run_details d join cron.job j using(jobid)
   where j.jobname='gymos-staging-mail' and d.start_time>=now()-interval '1 hour'
   and d.status='succeeded') as cron_success_hour,
 (select count(*) from gymos.webhook_events where state='review') as webhook_review,
 (select count(*) from gymos.billing_outbox where disposition is null) as billing_pending,
 (select count(*) from gymos.billing_outbox where disposition='review') as billing_review,
 (select count(*) from gymos.saas_payments) as payments,
 (select jsonb_object_agg(state,n) from (select state,count(*) n from gymos.notification_jobs group by state) r) as renewals,
 (select jsonb_object_agg(state,n) from (select state,count(*) n from gymos.email_outbox group by state) e) as outbox,
 (select count(*) from gymos.email_outbox where delivery='delivered') as delivered;
