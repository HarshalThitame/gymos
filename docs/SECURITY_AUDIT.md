# Authorization and isolation audit · 78111f4

Scope is local source and controlled functional authorization checks. P0 denotes a release gate. No confirmed cross-tenant disclosure was observed in the exercised scenarios. Untested operations remain open.

## Enforced boundaries and remaining evidence

|Area|Evidence|Open gate|
|---|---|---|
|Host and origin|lib/host.ts, proxy.ts, server/access.ts 128–207, tests/e2e/access.spec.ts pass|B verify forwarded headers on intended ingress and wrong-origin mutations|
|Session|server/access.ts 252–365, 653 onward, 01800 bind_session and end_session, db/session_guards pass. HttpOnly strict cookie with secure flag derived from staging|B test actual Auth expiry, revoked factor, local and provider logout failure. Confirm HTTPS deployment mode before real users|
|Tenant and branch|00100 grants_for_actor and allowed, db/identity, db/revocation and SQL below pass|B add all-command field and write assertions on entitled 2×2 tenants through API|
|SQL privileges|tests/db/grants.sql passes. gymos_runtime, gymos_mail and gymos_billing lack superuser and bypass RLS. No direct runtime writes. anon and authenticated lack gymos usage|B retain least privilege and repeat deployed ACL drift checks separately|
|Functions|51 definers with path checks. Only profiles, tenants, branches and members expose scoped SELECT policies. 57 other tables use restricted grants and function-mediated access|B verify caller, actor, host, branch, object, plan, output and denied side effects per executable operation. Table RLS alone cannot establish function behavior|
|Role and quota|00500, 01400 and 01900. members, billing, onboarding and desk tests pass. finance 89–93 denies reception refunds, credit, adjustments and expenses|B add direct HTTP quota, stale session and mixed-branch role combinations|
|Trainer|00100 creates role without grants. features/member-portal/schema.ts:7 restricts invite roles, tests/db/grants.sql asserts trainer disabled|B retain denial. D introduce current assignments, separate note access and revised tests together|
|Member and QR|00900 and 01200, scripts/test_attendance.py and test_portal.py pass. Token digest, membership eligibility and linked profile checked|B two active accounts, concurrent manual/scan, shared live QR risk and device revocation|
|Media and privacy|server/onboarding.ts, 01100 and 01200, website tests and logo restore. Public branding only. Owner support can intake rights requests per SECURITY.md|B define private-file policy, signed delivery expiry, subject access, retention, restore after deletion. No private object access or live storage policy verified|
|Public site|server/website.tsx published_site and 01100 website_enquire. Website tests reject stale or unpublished state|B/E snapshot field allowlist, cache separation, no member data or unpublished media|
|Platform support|01600 operations requires elevated identity. db/operations exercises status audit. No general impersonation path identified|B verify audit entries per thread mutation and operator identity. Keep private access off|
|Errors and telemetry|app/api/access/route.ts maps specific SQL states, all other thrown errors become 403. 00100 audit_logs, platform_audit plus worker tables exist|B/F add redacted correlation and distinguish dependency outages from denials. No observed alert delivery|
|Webhooks and jobs|app/api/webhooks/razorpay/saas/route.ts, jobs/*.ts, billing_webhook and worker-guards pass locally|E/F verify provider delivery, retries, reconciliation, missed schedule and restricted worker credentials|

## Reproducible supplemental fixture

Executed on a clean disposable migrated DB. Two gyms, two branches each, five role identities per gym with first-branch grants only. Result included 4 branch inserts, 10 grants, successful DO and ROLLBACK. This tests branch SELECT, permission and opposite-host isolation before subscription provisioning. It does not create membership histories, validate private storage or authorize a second commercial branch. No production cap was changed.

```sql
begin;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
insert into tenants(slug) values ('audit-a'),('audit-b');
insert into tenant_domains(tenant_id,normalized_host,verified) select id,slug||'.localhost',true from tenants where slug like 'audit-%';
insert into branches(tenant_id,code) select id,slug||n from tenants cross join generate_series(1,2)n where slug like 'audit-%';
insert into auth.users(id,email,email_confirmed_at) select md5(slug||code)::uuid,slug||code||'@example.invalid',now() from tenants cross join roles where slug like 'audit-%';
insert into profiles(id) select md5(slug||code)::uuid from tenants cross join roles where slug like 'audit-%';
insert into tenant_users(tenant_id,profile_id,role_id) select t.id,md5(slug||code)::uuid,r.id from tenants t cross join roles r where slug like 'audit-%';
insert into branch_grants(tenant_id,grant_id,branch_id) select t.id,u.id,b.id from tenants t join tenant_users u on t.id=u.tenant_id join branches b on t.id=b.tenant_id where slug like 'audit-%' and b.code=slug||'1';
set local role gymos_runtime;
set local gymos.aal='aal2';
do $$
declare g text; r text;
begin
foreach g in array array['audit-a','audit-b'] loop
foreach r in array array['owner','manager','reception','trainer','member'] loop
perform set_config('gymos.host',g||'.localhost',true);
perform set_config('gymos.actor',md5(g||r)::uuid::text,true);
assert not exists(select from branches where code<>g||'1');
if r='trainer' then assert not exists(select from grants_for_actor());
else assert exists(select from branches where code=g||'1');
assert allowed((select id from branches where code=g||'1'),'refunds.write')=(r='owner');
end if;
perform set_config('gymos.host',case g when 'audit-a' then 'audit-b.localhost' else 'audit-a.localhost' end,true);
assert not exists(select from branches);
assert not exists(select from grants_for_actor());
end loop;
end loop;
end $$;
rollback;
```
