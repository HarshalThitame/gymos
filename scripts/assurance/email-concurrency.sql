-- Disposable seeded assurance database only. No provider requests.
update gymos.mail_budget set reviewed_at=now(),expires_at=now()+interval '1 hour',daily_cap=160,monthly_cap=160;
insert into gymos.support_tickets(tenant_id,opened_by,subject)
 select u.tenant_id,u.id,'Concurrency fixture' from gymos.tenant_users u
 join gymos.roles r on r.id=u.role_id where r.code='owner' and u.active limit 192;
