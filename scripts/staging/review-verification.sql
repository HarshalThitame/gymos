select distinct on (r.task) r.task,j.schedule,j.active,r.issued,r.started,r.completed,r.outcome,r.issues,
 h.status_code,h.timed_out
from gymos_verify.runs r left join cron.job j on j.jobname='gymos-test-'||r.task
left join net._http_response h on h.id=r.request_id order by r.task,r.issued desc;
