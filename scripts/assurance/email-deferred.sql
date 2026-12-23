select count(*) from gymos.email_outbox where state='queued' and attempt=0;
