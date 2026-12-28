# Delivery runbook · staging branch only

| Environment | Isolation | Integrations |
|---|---|---|
| Local | Local Supabase, synthetic seed | Test adapters and mail sink |
| CI | Disposable database per run, no customer copies | Restricted tokens, synthetic fixtures |
| Staging | Dedicated Supabase project, storage, hosts and access-controlled Vercel previews | Razorpay test, allowlisted recipients |
| Production | Separate project, keys, domains and protected deployment | Approved live providers only |

Validate environment and allowed origins at startup. Fail on mixed provider modes. Limit browser configuration to explicitly public values. No privileged secrets in untrusted PRs. Use least-privilege GitHub Actions permissions, pinned actions and protected production approvals.

1. Feature branch → PR → frozen pnpm install, lint, typecheck, tests, migration checks, secret scan and build → independent review. Hosted execution requires configured repository.
2. With authorization apply additive schema and RLS together in staging, rehearse bounded backfill, verify constraints, run smoke, payment replay and restore drill. Capture artifact revision and prior deployment.
3. Require trained operator, legal and security gates before pilot with real data. Record explicit release approval. Back up, verify target, expand schema, deploy compatible app with flags off, enable for pilot cohort, check auth, receipt, attendance and tenant boundaries. Expand only after stable metrics. Contract obsolete schema later.
4. On regression disable feature, pause affected jobs, roll back compatible application and forward-fix schema. Never erase posted payments. Preserve webhook inbox and reconcile missing provider events before resuming.

## Recovery and support

Proposed RPO 1 hour and RTO 4 hours pending cost and rehearsal. Verify actual backup frequency and PITR coverage. Back up object bytes independently of database metadata per [Supabase backup scope](https://supabase.com/docs/guides/platform/backups). Encrypt copies, restrict access, monitor age and rehearse isolated recovery before pilot and quarterly. Disable outbound sends, restore database and objects to matched point, verify counts, object samples, RLS, revocations, tombstones and ledger totals. Reconcile gaps and time the drill before approved cutover.

Route sanitized Sentry errors, uptime, 5xx, latency, failed payments, job backlog, backup age and storage alarms to designated on-call owner. For suspected leak or duplicate money movement isolate affected paths immediately, preserve restricted evidence, rotate affected keys, assess impact, coordinate communications with counsel, verify recovery and document prevention. Track support tickets through triage, acknowledgement, resolution and follow-up. Maintain a manual attendance and receipt log during outages and reconcile once by unique reference.

## Phase 12 renewal operations

The [E1 staging runbook](EMAIL_FOUNDATION.md) supersedes the earlier shared-key setup. Use GYMOS_STAGING_RESEND_KEY only in the isolated worker. Set GYMOS_ENABLE_RENEWALS=no until signed delivery tracking and scheduler gates pass. The E4 worker no longer polls. See the E4 staging prerequisites before enabling it.

The worker uses [Resend send](https://resend.com/docs/api-reference/emails/send-email), [idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys) and [signed receipts](https://resend.com/docs/webhooks/verify-webhooks-requests). It keeps the same key across a job's attempts. A 429 retries after 1, 4 and 16 minutes with four attempts maximum. Confirmed permanent rejection fails the job. An uncertain HTTP result, including a timeout or malformed success, enters quarantine. A worker crash leaves a 60-second lease which the next scheduling pass quarantines. Accepted messages await signed delivery events. No automatic retry of a possible send.

### Recovery

1. Pause the scheduler if the backlog grows, delivery outcomes become unclear or sender configuration fails. Keep the ledger and application online. Inspect counts under authorized operator credentials without exporting contact data.

```sql
select state, count(*), min(run_at), min(lease_until)
from gymos.notification_jobs group by state order by state;
```

2. Fix credentials, verified sender, TLS or rate limits. For accepted jobs reconcile provider IDs with Resend. For uncertain jobs compare job IDs, attempt times and provider records before any operator decision. Never delete a job or automatically reset it to queued. Leave it suppressed if proof is unavailable. Investigate repeated bounces and hold affected recipients.
3. Resume only after checking local role tests and controlled delivery. Existing queued jobs recheck eligibility, dates, opt-in and address before sending. Cancelled offsets stay cancelled. Record reviewed corrections in an audited forward migration. Keep a watch on accepted jobs lacking terminal status and unavailable status reads.

## Phase 13 test-only operations

Apply 20261221001400 locally. Configure a dedicated test account and test endpoint secret on the app server. Map each enabled version 1 tier and cycle to its Razorpay plan ID using the example environment variables. Configure subscription events including subscription.charged, refund.processed and payment.dispute.lost on the platform host. Keep the previous secret only for the authorized retry window.

Provision gymos_billing separately with a generated password. Set GYMOS_BILLING_URL, APP_ENV, RAZORPAY_TEST_ACCOUNT and test API keys only in the isolated worker. Run pnpm jobs:billing as a single recurring process. Use loopback for development and verified TLS for staging. No scheduler is installed. Monitor nonzero exits and query webhook_events for pending and review rows. Failed event batches back off from one minute to one hour and move to review after eight attempts. Review unmatched receipts, stuck creating intents and cancellation requests without confirmation against the provider dashboard. Match daily invoices, payments, reversals and settlement exports manually before approving operation. Disable new checkout by removing plan mappings. Stop the worker and revoke its execution grants during incidents. Retain receipts and ledger history, repair forward and reconcile before resuming.


For the isolated local billing worker, use node --env-file=.env.billing.local jobs/billing.ts after setting the same verified merchant account ID in both environments. Next loads .env.local independently. Do not source worker secrets into the app process.

## Staging branch

Only staging is approved for preview. Keep main on the static demo. The push workflow runs the same checks on both branches. Configure the web variables from .env.staging.example for the staging branch only. Do not upload any local env file or give the web process worker credentials. Use a fresh dedicated Supabase project, no local data copy. Validate the ref, apply migrations 00100–01400, provision restricted login passwords separately, and verify all 56 gymos tables have RLS. For the runtime DSN use the project's direct db host with gymos_runtime or the Supabase pooler with gymos_runtime.<project-ref>, database postgres, no URL options. TLS verification is mandatory.

The staging branch alias from VERCEL_BRANCH_URL may receive POST /api/webhooks/razorpay/saas exclusively as a signed webhook host. This does not grant admin or tenant routing. Retain preview protection. Confirm external delivery to the exact webhook path before changing dashboard settings. If blocked by deployment protection, configure a dedicated authenticated ingress for that path. Do not place Vercel bypass tokens in public links. The current local test fixtures remain local. Test checkout on staging requires a separate mapped staging intent.

The webhook-only preview uses GYMOS_PREVIEW_SCOPE=webhook on the staging Git branch. Next builds only route.hook.ts. Require the system branch alias and staging environment, dedicated STAGING_SUPABASE_REF, GYMOS_RUNTIME_URL, GYMOS_SUPABASE_CA, RAZORPAY_TEST_ACCOUNT and RAZORPAY_WEBHOOK_SECRET. Supply the Supabase CA as a multiline PEM certificate. Verify signatures before posting and retain Vercel protection. No frontend, Supabase Auth, worker or payment creation runs in this mode. Do not promote this target. Before enabling the full app remove this scope, configure verified tenant domains, account origin and Supabase publishable key, and test access controls in preview.

### Full application preview

The staging branch is a webhook-only build. Its alias has a public exception for the signed endpoint, so never repurpose it for application pages. Use the separate protected staging-app branch with GYMOS_PREVIEW_SCOPE=app, APP_ORIGIN matching its exact HTTPS Vercel branch alias, GYMOS_BASE_HOST=preview.gymos.invalid and GYMOS_PLATFORM_HOST=admin.preview.gymos.invalid. The reserved suffix is for internal provisioning only. No public DNS or platform grants use it. Configure the same staging project ref, URL, TLS certificate and restricted pooler DSN, plus its Supabase publishable key. No service-role or staff tokens belong in Vercel. Keep email verification enabled. Configure the Supabase email template and allowed redirects separately before inviting external users.

Apply migration 01500. Attach protected aliases to the staging-app branch and verify the deployment target before an operator registers them in gymos.preview_hosts. The first successful activation allocates one address under lock. Exhausted capacity rolls back the activation. Never remove or reassign a host from a provisioned gym. Preserve the hostname and database mapping on redeployment. Do not grant runtime write access to this registry. Roll back by disabling allocation and restoring the previous protected branch deployment.

### Isolated test reconciliation

The private gymos-billing-staging repository runs a reviewed copy of jobs/billing.ts on Node 24. Keep the copy in sync manually after review. Its GitHub Actions workflow allows one job at a time and runs at minutes 07, 22, 37 and 52 UTC or on manual dispatch. Schedules can be delayed or skipped. Monitor quota, failures and review rows. Disable the workflow to pause processing. Use the restricted gymos_billing.<ref> pooler login, pinned STAGING_SUPABASE_REF, verified CA through NODE_EXTRA_CA_CERTS, account ID and test API credentials only in the worker. Never distribute the API key secret to either preview.

Only staging-app receives the six plan IDs, test account ID and GYMOS_TEST_WORKER=enabled. Remove the flag and redeploy to disable new checkouts. The signing secret remains on the separate staging webhook branch. An enabled plan does not prove delivery or successful renewal.

## Phase 16 · Local recovery and incident rehearsal

Use bash scripts/assurance/run.sh restore from the repo root. It uses the existing local Supabase database image in a separate network-disabled container and creates its own PostgreSQL cluster on disposable tmpfs. Auth tables are minimal fixture contracts. No real database, credentials or production objects enter the archive. Rehearse expansion by seeding after 01700, then apply 01800. Keep mail and billing workers offline.

The drill disables a grant, suspends a gym, verifies the archive checksum, then records another revocation after the recovery point. Restore into a new database and reapply the separate incident journal before testing access. Compare table counts, WebP bytes, invoice allocations and restricted-role checks. A failed comparison blocks cutover. Real incidents additionally require independent protected backups, revocation and deletion journals, object recovery if used, differential payment reconciliation, incident ownership, alert confirmation and explicit approval before resuming service. The drill does not provision or measure hosted backups.

Synthetic signature rotation is exercised by tests/billing.test.ts. It accepts the previous secret during overlap and rejects it after removal. scripts/test_billing_webhook.py and scripts/test_billing.py exercise invalid signatures, repeat delivery, conflict, retry scheduling and single posting. No provider keys are changed. Verify production credentials and alert routing separately under approved change control.
## Operator diagnostics

Run scripts/assurance/health.sql via psql only on an approved target with complete read access. It returns aggregate counts and refuses RLS-filtered results. Investigate unmatched allocations, missing payments, review events, uncertain mail and expired leases. An invoice pair cannot establish a successful hosted renewal by itself. Verify the intended test account, invoice, payment and subscription period together. Never retry a pending mandate for evidence. The separate hosted billing worker still needs reviewed synchronization before rollout.

### Staging mail scheduling
Use the [E5 activation and rollback procedure](EMAIL_FOUNDATION.md). Do not run the Node timer alongside Supabase Cron. Local check via bash scripts/assurance/check-mail-cron.sh.

### Optional protected staging Admin origin

Leave GYMOS_PREVIEW_ADMIN_HOST unset to keep Admin disabled in app previews. For Admin QA, reserve a dedicated alias of the form `gymcrest-admin-qa-<unique-label>.vercel.app` on the protected staging-app deployment. Verify project ownership, target SHA and deployment protection before setting the variable for that branch only. Use a bare lowercase hostname. Keep the existing GYMOS_PLATFORM_HOST internal placeholder. Never reuse the webhook, accounts, deployment, production or gym aliases.

Before binding, check both gymos.preview_hosts and gymos.tenant_domains for the exact requested hostname, including unassigned and inactive entries. Any match disqualifies that alias. The restricted runtime can only detect active, verified tenant conflicts. Do not add the Admin alias to the allocation pool. A dedicated host keeps cookies separate. A shared origin with path selection would mix account and operator sessions.

After an approved preview deployment, confirm anonymous deployment protection, the intended operator login and MFA, a denied gym owner, no cross-host session reuse, revocation, and continued accounts and gym access. Remove the optional variable and redeploy the prior protected configuration to roll back. No new database permission is required.
