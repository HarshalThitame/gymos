# Automatic email E1 · staging foundation

## Existing behavior and activation holds

The only application reminder worker currently implemented is the Node renewal worker. Migration 01300 restricts queue RPCs to gymos_mail and stores separate jobs per tenant, contract, exclusive expiry and offset. Candidate selection checks current membership, grant, verified address binding, consent, suppression, future renewal and plan entitlement. The dispatch transaction rechecks eligibility under lock. Preserve these protections. Phase F adds a completion heartbeat. No schema or grants changed in E1.

The December 22 manual delivery verified one approved inbox. The provider accepted the send but denied status reads. Before E4, polling ran before dispatch and could stop the batch. Keep the scheduler disabled until signed receipts are verified on staging and E5 passes staging checks. Never expand the sending key to full account access to work around polling. No previous test message should be replayed.

## Recipient and permission contract

Resolve recipients from current server records at dispatch. Bind every gym event to its tenant, applicable branch, active role, verified email and source record. Invitations and verification challenges may target only the bound pending address. After loss of access, send only a minimal security notice to the previously verified account. Never include private files, secrets, health information or payment details in logs. Link to authorized views. Deny missing or ambiguous scope. Do not infer rights from plan names.

| Event | Recipient and authority | Gate |
|---|---|---|
| Verification, reset, email change, account security | Account subject through Supabase Auth, rate limited and bound to the action | Essential, independent of optional preferences |
| Onboarding, trial expiration at 7/3/1 days | Verified current owner of the trial | Welcome essential, reminders opt-in while trial active |
| Staff and member invitation, role change, revocation | Invited address or affected account, authorized grant change only | Single-use invitation, no role details after revocation |
| Member welcome, activation, freeze, resume, cancellation, renewal | Own linked member, committed membership transition | Transactional, deduplicate by transition |
| Expiry reminders and expiry notice | Own eligible member, no successor or later change | Reminder entitlement and explicit opt-in, 7/1 days before exclusive end and once after expiry |
| Receipt, invoice, refund | Authorized payer or linked member for that posting | Final posted financial event only |
| Dues | Own linked debtor with positive outstanding balance | Opt-in and reminder entitlement, due day and 3/7 days later, stop after payment |
| SaaS payment, failure, plan change, cancellation | Current owner for the matched agreement | Verified billing event, upcoming reminders separately opt-in |
| Enquiry acknowledgement and trial booking | Requesting address for that submission only | Requested confirmation, throttle public forms, no sales campaign |
| CRM follow-up | Assigned active branch staff with CRM access | CRM entitlement and opt-in |
| Support received, reply, resolution | Authorized ticket participant | Transactional, no private ticket text |
| Daily and weekly reports | Current branch-scoped owner or staff with reports permission | Explicit opt-in per frequency and report entitlement |
| Worker, billing, queue incident and recovery | Designated platform operators | Deduplicated incident and independent fallback channel |

Only membership reminders are candidates for the existing queue. The other rows describe future authorization requirements. Do not reuse reminder consent for another purpose. Suppress complaints and hard bounces across sending paths without revealing other gyms. A disabled optional category never blocks account recovery. Provide an alternate verified recovery route for suppressed addresses.

## Credentials and rollout

1. In the Resend team identify the exposed GYMOS key by its dashboard identity. Revoke only that key. Do not change Flux3D keys, domains or webhooks. Issue a fresh staging sending-only key restricted to gymos.harshalcreative.site. Confirm its scope in the provider console. Key format alone cannot prove scope or rotation.
2. Inject GYMOS_STAGING_RESEND_KEY into the private worker secret store only. Use the mail-only subset of .env.staging.example plus APP_ENV and STAGING_SUPABASE_REF. Do not source the entire combined example. Keep renewals off. Never put values into chat, browser variables, logs or source control. Provision separate production, Auth SMTP and signing secrets at their own gates.
3. Use the verified notifications sender. E3 will apply English gym-name via GYMOS branding and verified Reply-To for gym messages. Keep platform security messages branded GYMOS. No marketing or inbound email.
4. Preserve the existing service boundaries when moving scheduled work to Supabase Cron and Edge Functions. Require restricted database grants, authenticated invocations, quota checks shared with Flux3D and a single active scheduler. Stop on missing credentials or unknown capacity. No paid upgrades without approval.
5. Roll back by stopping scheduling and disabling renewals. Preserve jobs and receipts. Investigate uncertain sends before recovery. Never reinstate exposed credentials.

## E2 · operational queue

Migration 20261222210115 captures new invoices, payments, refunds, membership starts and cancellations, ticket opens, staff replies and resolutions. Synchronous AFTER triggers share the originating transaction. A failed enqueue aborts that write. No backfill. Ineligible or unlinked recipients produce no job. A pending membership becoming paid or credit generates a start, while credit settlement does not generate a second start. A later membership is a separate contract. No other E1 catalog entries are wired yet.

Only gymos_mail can invoke the three worker RPCs. Commit email_claim separately, then call email_prepare and email_finish in one transaction. The worker checks current source, identity, verified address hash, active scope and existing bounce suppression. Closed tickets invalidate pending open and reply notices. Cancellation invalidates a queued start. Prepared envelopes contain scoped IDs and an address, never a support body. Unapproved staging recipients and jobs older than 24 hours are cancelled. The age limit is a conservative pilot default requiring review before rollout.

Use gymos/email/<job UUID> for every provider attempt. Only explicit rate limiting is retryable, with delays of 1, 4 and 16 minutes. Hold timeouts, unknown outcomes, malformed successes and expired 60-second leases as uncertain. A crash after claim may therefore require manual investigation even if no send occurred. Do not replay blindly. Provider acceptance does not prove inbox delivery. Transport adapters must enforce the supplied abort signal. No live transport, timer or HTTP route is registered here.

Run bash scripts/assurance/run.sh restore for regression and bash scripts/assurance/run.sh mail for concurrent claims. Both use isolated scratch clusters. Existing reminder and billing workers do not drain this queue.

## E3 · English templates

The shared renderer covers the eight E2 sources and renewal at both offsets. Gym messages carry the gym display name via GYMOS. Platform ticket updates use GYMOS without gym replies, logos or ticket contents. The mail worker resolves presentation facts after preparation within the same transaction. Operational transport receives rendered fields, recipient and display name. The future adapter must combine that name with the approved sender mailbox. HTML and plain text share facts and authenticated portal routes. Links require a verified HTTPS gym host. Missing branding falls back to text. A malformed or absent logo does not block delivery. The current Node adapter converts WebP to an inline PNG with sharp. Verify runtime compatibility or pre-render logos before the Edge move.

Migration 20261222210121 must precede worker rollout. Only an operator may record a mailbox after independent proof of control and gym approval. No automatic mailbox verification UI is included. Leave absent until verified, revoke before reassignment and never infer from customer contact fields. Do not activate scheduling yet. Run node scripts/check_email_layout.mjs with an optional output directory for synthetic preview PNGs. Chromium checks do not establish Gmail or Outlook rendering.

## E4 · signed delivery receipts

Local only. The Supabase function at `/functions/v1/resend-events` replaces GET polling. JWT verification is disabled only for this provider route. Require signed raw UTF-8, timestamp and Svix ID using the dedicated endpoint secret. Body cap is 256 KiB. A shared database throttle permits 3,000 attempts per five minutes. Review ingress rate limits before deployment. Store the event ID, body digest, provider ID, normalized outcome, receipt time, applied flag and suppression hash when needed. Never persist the webhook body, recipient list or bounce detail.

On an approved staging rollout, stop any old polling worker first. Apply migrations in order through the email receipts migration. Provision gymos_receipts separately with verified TLS. Supply APP_ENV=staging, STAGING_SUPABASE_REF, GYMOS_RECEIPTS_URL and GYMOS_RESEND_WEBHOOK_SECRET through private configuration. Do not reuse app, sending or billing keys. Require the injected SUPABASE_URL to match the staging project. Verify available Resend endpoint capacity before registration. Never replace the existing Flux3D endpoint. If capacity is unavailable, hold rollout pending owner decision.

Subscribe to email.delivered, email.delivery_delayed, email.failed, email.bounced, email.complained and email.suppressed. Ignore other sender mailboxes. Only a matching provider UUID may affect a job. Duplicate IDs with identical digests acknowledge without reapplying. Conflicts return 409. Missing provider IDs return 503 for retry because the sender transaction may still be open. Investigate persistent failures in the provider console and reconcile against the original acceptance record. Never resend a message to repair tracking.

Delivery outranks a delay or failure. Permanent bounces, complaints and provider suppression block both queues by address hash, including after delivery. Non-permanent bounces are failures without a permanent block. Renewal jobs retain legacy bounced status for all three blocking events. The receipt preserves the reason. Operational jobs retain acceptance and expose delivery separately. A delivery callback cannot reverse suppression. No open or click tracking. No automatic unsuppression.

Verify one authorized staging delivery and signed replay before enabling scheduling. Use synthetic fixtures for suppression tests. Stop sends if tracking is unavailable, retain receipts and restore the signed endpoint without granting polling privileges.

## E5 · staging scheduler

Migration 20261222210124 installs the queue rules without activating Cron. Both dispatch paths share a 90-second database lease, a 20-job batch and a 35-second soft cutoff for starting more work. A busy request returns 202. An authenticated completed run returns 204 even when an individual attempt has a negative outcome. Check the attempt logs and provider receipts independently. Abandoned runs expire. Uncertain sends remain quarantined.

The five-minute job scans for due work. Transactional inserts also enqueue one immediate pg_net wake per transaction. A rollback discards it. Missing or failed wakes fall back to Cron. Scheduled trial and dues rows never trigger recursive wake-ups. Renewal and dues use the contract timezone. Trial uses tenant settings with Asia/Kolkata fallback. Jobs become due at 09:00 local time on the relevant day. A missed tick is recoverable later that day. Skip obsolete dates instead of backfilling stale reminders.

Renewals retain the existing member preference and 7/1-day offsets. Trial notices at 7/3/1 days before the end and dues at 0/3/7 days after the invoice due date require separate, address-bound consent for the current owner or branch member grant. E6 adds controls below. Do not bulk-enroll existing members. Eligibility is checked again before dispatch, including balance, current trial state and revocation. The staging allowlist applies to both queues.

### Staging activation and rollback

Keep both activation flags off pending separate rollout approval, key rotation, quota review, an isolated test tenant, approved inbox list and verified E4 delivery. Stop any legacy systemd timer. The Node command now uses the same two-queue dispatcher and staging checks as the Edge worker. Use only one scheduler.

After authorization apply migrations in order and configure mail-scheduler on the staging project. Supply the mail-only variables, matching SUPABASE_URL and STAGING_SUPABASE_REF. Generate an independent random 32-byte base64url secret without padding. Store it as GYMOS_SCHEDULER_SECRET and Vault gymos_mail_tick. Restrict Vault and pg_net queue access. The endpoint checks x-gymos-scheduler, never accepts caller-selected recipients and relies on the separate receipt-verification flag. Set GYMOS_RECEIPTS_VERIFIED and GYMOS_ENABLE_RENEWALS to yes only after verifying the prerequisites. With pg_cron and pg_net available, verify the connected staging project and set gymos.enable_staging_mail to its exact reference in that session before applying scripts/staging/mail-scheduler.sql. The session guard is an operator acknowledgement, not proof of the remote identity.

Check cron.job_run_details, pg_net response status, mail_scheduler.completed_at, automation_status and signed receipts. A successful SQL command alone proves only request submission. Verify a scheduled inbox receipt, a missed tick and recovery before release. To stop, disable the worker, apply scripts/staging/stop-mail-scheduler.sql and check in-flight requests. Preserve jobs, consent and evidence. Never automatically replay uncertain messages.

## E6 · Email preferences and dashboards

Members use /me/preferences. Renewal and outstanding payment reminders are independent. A verified owner uses /desk/email from gym settings for their own trial notices and the gym-wide Reply-To. Optional mail links open authenticated settings. GET never changes consent. Users can turn off a category even when delivery is suppressed. Turning it off cancels queued jobs for that category. Dispatch still checks current eligibility. Messages already submitted cannot be recalled. Account recovery and operational messages remain separate.

Reply-To can use the current owner's verified Auth mailbox. The API takes a boolean and never accepts an address. Enabling shares that address with gym message recipients across branches. Existing operator-verified addresses remain usable until removed or replaced. Owner-bound addresses require an active owner, active branch grant and a matching confirmed mailbox at branding time. A different mailbox needs independent verification and cannot be entered here.

The owner sees the latest 25 jobs from assigned branches plus their own branchless events. Super Admin opens Email at /admin for aggregate data and scheduler timestamps only. Both queues contribute. Queued includes future jobs. Due now counts queued jobs whose run time has passed. Expired leases are a subset of sending. Uncertain outcomes stay on hold. The 30-day cohort is based on job creation time. Provider acceptance counts jobs with a provider reference, including later bounces. Delivery counts current delivered outcomes. Failures include failed, bounced, suppressed and complained. These counts overlap and do not represent provider invoices. No replay controls are exposed.

Local checks use scripts/assurance/run.sh restore for database tests and node scripts/check_email_center.mjs <gym.localhost> <port> against a local build with an existing verified gym host. The browser intercepts /api/access using synthetic responses. Live Auth, hosted migrations, scheduled delivery and webhook evidence remain separate release gates.

## E7 · Shared capacity and monitoring

Both claim functions take the same mail_budget row lock in a short READ COMMITTED transaction. An empty queue consumes nothing. Each committed claim, including retries, reserves one attempt even on cancellation or an ambiguous outcome. No contact or message content enters mail_reservations. The rolling windows are 24 and 744 hours. A review lasts at most 24 hours. A zero allocation, expired review, missing row or unsupported snapshot stops new claims. Already claimed work can complete. To pause set both caps to zero and stop the worker as described above.

Use an operator-reviewed GYMOS allocation within the shared Resend free allowance. Account for Flux3D, Auth, other senders and prior usage before setting daily_cap and monthly_cap, reviewed_at and expires_at together. Do not treat provider remaining balance as additional capacity on top of previously approved limits. This is a manual allocation. No Flux3D telemetry, automatic quota increase or paid fallback is connected. Keep the default zero until capacity is verified.

Super Admin sees allocation, reservations, expiry and automation incident state. At 80% of either cap the low warning contributes to monitor_tick. Expired and exhausted budgets, stuck operational jobs, unknown outcomes and delivery problems also feed existing incidents. A deliberately paused budget contributes no capacity warning. A stopped worker can still trigger existing heartbeat checks. Verify actual external incident delivery independently. Review failures before changing capacity. Never resubmit uncertain messages automatically.

## E8 · Staging activation gates

The 23 December staging deployment installed resend-events and mail-scheduler v1. Missing private configuration returns an empty 503 response. These routes authenticate using Svix signatures and the dedicated scheduler token respectively. An ACTIVE deployment is insufficient evidence of a callback. Both routes returned 503 during unsigned smoke checks. The app build remains local.

1. Confirm the replaced GYMOS-only key, sending scope, free webhook capacity and approved inbox. Keep existing Flux3D resources intact. Use the six E4 event types. Configure restricted database connections and secrets in the staging project's Edge Function Secrets. No service role or billing credentials in worker configuration.
2. Confirm a signed receipt against an authorized isolated test record. Check duplicate handling and suppression before setting GYMOS_RECEIPTS_VERIFIED. Confirm the sender and allowlist. Verify all pending jobs before any enablement.
3. Record the reviewed quota. Confirm there is no competing timer. Install the scheduler prerequisites, store the matching secret in Vault and apply the staging activation script only after the earlier checks. Verify inbox, webhook, missed tick recovery and alert receipt. Stop on unexplained discrepancies and keep the release on hold.

### Staging update after v1
Staging v3 uses the shared mail TLS configuration. Refresh the public Supabase CA before 26 April 2031 or on provider rotation. The scheduler token matches Vault. Keep both activation flags off until the checks above pass. A direct Node connection test proves database credentials and scope only. Edge runtime delivery is still unverified.

### Scheduler security update · Migration 38
Treat the staging pg_net queue as readable by other roles. Its extension owner grants access that the application operator cannot revoke. Never put credentials or recipient data there. The scheduler now signs a fresh UUID with HMAC-SHA256 over the string gymos:mail-tick: followed by the UUID. The nonce travels in x-gymos-nonce and the hex signature in x-gymos-scheduler. The handler rejects raw tokens and consumes each valid nonce once in PostgreSQL before processing. The 60-second expiry limits a captured request to the same predefined wake-up. A reader could race that request or interfere with queue availability. Compare cron logs, HTTP status and worker completion independently.

### Staging sender status · 23 December
The staging account now uses the verified GYMOS subdomain with a separate Resend account. The earlier shared-account review describes the previous setup. Budget reviews must still include any other traffic on the active Resend team. A verified domain and enabled scheduler do not authorize unrestricted sends. Both worker flags are enabled in staging with a single approved recipient. The database budget remains the final gate on new claims.

### E8 decision · 23 December 2026, 08:51 IST
**Partial. Keep sending paused.** Run [review-mail.sql](../scripts/staging/review-mail.sql) against the GYMOS staging project only. This aggregate query reads scheduler, queues, allocation and worker health without claiming work. It flags monitor silence after 15 minutes as an operator check. The monitor cannot report its own absence.

At 08:50 IST the active five-minute schedule had 12 successful SQL runs in the preceding hour. The mail heartbeat at 08:50:02 IST had zero issues. Two accepted outbox records had delivered receipts. No renewal or queued mail remained. Cron SQL success alone cannot prove HTTP success. See [the earlier correlated send](PROGRESS.md). Recovery after a paused wake-up passed. A real scheduler outage and provider outage remain untested.

Both caps were zero. Two reservations counted in each rolling window. The dedicated GYMOS team's reported plan limits are 100 per day and 3,000 per month. Reservations do not establish provider usage. Before opening the gate, verify both remaining balances on that team, reserve headroom for other traffic, recheck the allowlist, queue and in-flight work, and agree a bounded review window. For one additional test claim, set each absolute cap to its fresh rolling count plus one only if the resulting limits satisfy the plan and reviewed allocation. Expire the review within 24 hours. Recheck the receipt and restore zero caps immediately after the test. Do not reuse snapshot counts. Keep Flux3D separate.

Only mail had a heartbeat. A protected receiver, restricted monitor connection and independently observed monitor schedule are outstanding. Test both transitions with an isolated incident and capture receiver timestamps and matching event keys. Confirm database acknowledgement after each successful response and no repeat after acknowledgement. Real billing and settlement issues must clear before expecting global recovery. Never fabricate healthy heartbeats or close an incident manually to demonstrate recovery.

The [Telegram option](PHASE_F_VERIFICATION.md) uses the separate monitor process. Its local tests do not clear the E8 external receipt gate.

### Telegram follow-up · 23 December 2026
[Paired private chat and isolated incident test](PROGRESS.md) passed with real Telegram API acceptance for open and recovered. The operator confirmed both messages. Scheduled staging monitoring remains inactive. Phase I remains NO-GO.

### Scheduled monitoring active · 23 December 2026, 09:57 IST
[Staging Cron and operator delivery evidence](PROGRESS.md) supersedes the earlier inactive monitor status. Email monitoring is independent of the open global incident. Twelve billing and settlement findings remain. Real global recovery, capacity review and other release gates remain open. Control 11 partial. Sending paused. Phase I NO-GO.

### 23 December · Approved limits
Staging limits are now 90 per rolling 24 hours and 2,700 per rolling 31 days across both queues including retries. The initial allocation is paused pending account-wide daily and monthly usage verification. The review must expire within 24 hours. See [progress](PROGRESS.md).

### Staging activation · 23 December 2026, 10:31 IST
Enabled the approved 90 and 2,700 rolling attempt limits until 24 December 2026 at 10:31:20 IST. The owner estimated about 2,990 monthly sends remaining. Provider balances were not independently verified. The single approved recipient and sender digests matched. No queued or in-flight work, two prior deliveries, healthy mail heartbeat. Verified ready and mail_slot() true with unchanged reservation counts. No automatic extension. Production remains NO-GO.
