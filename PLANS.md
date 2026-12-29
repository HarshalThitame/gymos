# Execution plans

## Phase B · local access controls

[Local verification recorded](docs/PHASE_B_VERIFICATION.md) on 22 December 2026. Phase C was subsequently authorized for local work. See [Phase C verification](docs/PHASE_C_VERIFICATION.md).

Baseline 78111f4 plus Phase A documents. Preserve local SQL helpers and HTML. Recheck host, session, grant and branch rules. Run isolated PostgreSQL, Auth and mail fixtures, 2×2 negative and positive checks, worker grants and scoped HTTP journeys. Address confirmed authorization gaps, add safe diagnostics and record policy and remaining proof. Rehearse forward migration from 02100 and restore. No private media upload, trainer activation or financial feature work. Stop for review.

## Backend-first review · 21 December 2026

Phase A audit recorded against 78111f4. See [audit](docs/BACKEND_AUDIT.md), [screen contracts](docs/ROLE_FEATURE_MATRIX.md), [proposed sequence](docs/BACKEND_COMPLETION_ROADMAP.md) and [candidate gates](docs/BACKEND_RELEASE_CHECKLIST.md). Historical numbered phases and observations remain below. This proposal takes precedence over the earlier backend ordering for future planning.

A audit and dashboard specifications → B authentication, security, privacy and permissions → C gym management and ledger → D trainer and fitness → E SaaS, onboarding, publishing and payments → F automation, monitoring and recovery → G role dashboards and API contracts → H regression, load and restore → I reviewed backend release candidate. Trainer is now planned before final UI. Each phase needs relevant verification and separate approval. Freeze versioned contracts and approved rules at I, allow compatible fixes.

After approval map every final UI screen to its contract, then run full application journeys, pilot gyms and a separate commercial launch review. Phases B and C authorized locally. Stop before D. Hosted changes, push and deployment remain outside this authorization.

## V1 verification and integrations

Retain local desk work. Add disposable PostgreSQL CI and restore coverage, protect staging mail recipients, check recurring billing evidence, clarify ledger tax treatment and privacy requests. Keep hosted changes, live data and commercial activation on hold.

## Local V1 follow-up

Preserve existing work. Review desk routes, invitations and settings, verify local checks and record pilot holds.

## 00 · Documentation only

Inspect repository → inventory requirements → reconcile release and phase dependencies → model data and trust boundaries → define testable contracts → check references, diagrams, pricing and staged files → local checkpoint. See docs/PROGRESS.md for evidence.

## Phase execution template

Copy the matching docs/ROADMAP.md entry here when requested. Record baseline commit, prerequisites and observed gaps, affected routes/modules/data, tasks in order, risks, migration recovery, test fixtures and expected outcomes. Keep a running record of decisions and command outcomes. Compare the diff to scope, update progress and stop for review.

## 01 · Approved boundary

Verify stable compatibility via official release information and peer requirements for runtime, pnpm, framework, React, types, styling, tooling and local Supabase. Record versions and pin runtime/package manager. Scaffold in place preserving docs. Configure strict compilation, Tailwind and shadcn foundations, lint, placeholder root, server/public environment validation, ignored local secrets and blank example, separate local/staging configuration and production guard. Set up local Supabase without domain migrations. Add Vitest config checks, Playwright smoke and GitHub Actions with frozen install and production build. Verify in clean checkout, record local vs hosted checks separately and include pnpm-lock.yaml in checkpoint. No business UI, auth flows, billing, cloud provisioning or deployment.

## 01 · Completed execution

Baseline 922ab5f. Phase 00 present. Resolve stable packages against peers, configure tooling and environment boundaries, exercise isolated local database and clean production smoke, review staged files and record evidence. Recovery is removal of generated local artifacts only. No hosted changes.

Local checks passed in a clean index export. See docs/PROGRESS.md for versions, evidence and hosted limitations. Stop before Phase 02.

## 02 · Design system

Baseline 270cb4e. Build semantic tokens and local typography, responsive desk and compact shells, accessible controls, form and table patterns, motion and state examples. Use synthetic local data only. Check keyboard, theme, reduced motion, contrast, snapshots and core suites. Stop before authentication.
Local preview verified. See docs/PROGRESS.md. No database changes.

## 03 · Identity and access

Baseline 681b05b. Keep synthetic preview isolated. Add scoped identity migration, dedicated runtime role and local Auth configuration, host-bound login and MFA, invitation and audit paths. Verify real local Auth, adversarial SQL fixtures and browser flows. Preserve production and existing volumes. Stop before onboarding.

Local gates passed as recorded in docs/PROGRESS.md. No hosted migrations. Next scope requires Phase 04 authorization.

## 04 · Gym onboarding

Baseline ba50885. Extend verified host login with an accounts-only registration and OTP flow. Require owner MFA. Save gym details before atomic reservation, trial and branding. Verify slug collisions, retry, expiry, cross-tenant denial, interrupted setup and the protected workspace. Local migrations only. Stop before member management.
Local verification passed. See docs/PROGRESS.md. No hosted changes or Phase 05 implementation.

## 05 · Member directory

Baseline bfd14b8. Use verified gym sessions, RLS and serialized tenant quotas. Implement branch-scoped member CRUD with archival and explicit owner-only file exchange. Verify concurrent writes, cross-tenant and role denial, spreadsheet safety, round trips and mobile browser flows on local synthetic data. Stop before contracts.
Local gates passed. See docs/PROGRESS.md. Stop before Phase 06.

## After every authorized push

Verify the remote branch SHA and follow both GitHub check runs and Vercel commit statuses for that exact SHA to a terminal result. Check the project and target environment before reporting deployment success. Report missing, pending or inaccessible checks separately. For a failure inspect build logs and record the failed step, URL and any unverified cause. A working standalone static preview does not verify the Git-connected deployment. Keep the production guard in place until the release is explicitly authorized and configured.

## 06 · Membership engine

Baseline f6a34d8 matches origin. Six local migrations, 44 tests and directory race suite verified. Add branch-scoped versioned plans and member-locked periods, then private evidence checks, desk commands and history. Exercise clock boundaries, stale requests, competing renewals, archive and credit denial with disposable fixtures. Verify compiled app and regressions. Disable command grants and forward-fix on migration issues, preserving snapshots. Stop before finance.

Local gates passed as recorded in docs/PROGRESS.md. One access family and latest-first cancellation keep schedule changes explicit. No hosted changes. Stop before Phase 07.

## 07 · Finance

Starting from f6a34d8 plus the local Phase 06 work. Verified seven migrations and the contract suite. Add a private INR ledger, scoped invoice and manual collection commands, owner credit, adjustments, evidenced refunds and expenses. Lock the member before invoices and allocations. Verify replay, conflicting payloads, rollback, partial payments, refund races, reconciliation and archive denial. Exercise /desk/finance under authenticated Chromium and check public demo isolation. On failure disable finance writes and forward-fix without deleting ledger entries. Stop before attendance.

Phase 07 local gates passed. See docs/PROGRESS.md and docs/PAYMENTS.md. Manual posting only. No hosted changes. Stop before Phase 08.

## 08 · Attendance

Baseline f6a34d8 with local 06 and 07 retained. Verified eight migrations, 37 RLS tables, 75 tests and contract and finance fixtures. Add default-deny device, token and visit tables. Bind display to verified staff session, serialize entries with member changes, test entitlement, expiry, replay and concurrent API calls. Build polling /desk/attendance and check authenticated layout and demo exclusion. Revoke command execution and forward-fix on failure, preserving visits and audit. No member UI, hosting or Phase 09.

Phase 08 local gates passed. See docs/PROGRESS.md and docs/ARCHITECTURE.md for results and trade-offs. Member PWA remains deferred. No push or deployment. Stop before Phase 09.

## 09 · Analytics

Baseline f6a34d8 with local 06–08 retained. Verified nine migrations and restricted attendance suite. Aggregate existing facts under branch report permissions in a bounded stable database function. Add local date controls and accessible Recharts trends on /desk/reports with operational navigation. Test ledger reconciliation, empty days, midnight, scope denial and query plans. Check compiled app, demo isolation and desk regressions. Revoke report function access and forward-fix on failure. No hosted changes or Phase 10.

Local Phase 09 gates passed. Fixture totals, query-plan observations and limits are recorded in docs/PROGRESS.md. No hosted changes. Stop before Phase 10.

## 10 · Website builder

Baseline f6a34d8 with local 06–09 preserved. Verified ten migrations, 40 RLS tables, 100 tests and report fixture. Add automatic trial drafts, tenant-scoped snapshots, same-origin enquiries and audited owner publishing. Build Performance and Luxury with private editor, constrained media and public host routes. Verify isolation, stale edits, revocation, rollback and mobile layouts on disposable gyms. Disable website functions and forward-fix on failure while retaining versions. Stop before 11.

Local Phase 10 checks passed as recorded in docs/PROGRESS.md. Fixed sections and embedded derivatives keep each version self-contained. Review payload cost before scaling. No hosted changes. Stop before Phase 11.

## 11 · Member PWA

Baseline f6a34d8 with local 06–10 retained. Verified 11 migrations and website regression. Bind a member to an owner-issued invitation at verified redemption. Add a self-only pass, visits and ledger projection. Reuse the attendance command for camera scans. Serve a scoped online-only installable shell. Test two accounts, cache and offline behaviour, denied camera, rotating QR, manual fallback and responsive accessibility. Disable member commands and forward-fix on failure while retaining links and ledger history. Stop before Phase 12.

Phase 11 local checks passed. See docs/PROGRESS.md for browser, camera and regression evidence. No hosted changes. Stop before Phase 12.

## 12 · CRM and notifications

Baseline f6a34d8 with local 06–11 intact. Verified twelve migrations and the member portal fixture. Route website enquiries to branch leads once, add audited follow-ups and private member preferences. Deliver renewal jobs through an isolated worker with locked eligibility checks, bounded retries and quarantine. Test local delivery, stale renewals, opt-out, bounces, tenant scope and mobile UI. Disable worker and command grants on failure and forward-fix preserving history. No external mail or hosted changes. Stop before Phase 13.

Phase 12 local gates passed. See docs/PROGRESS.md for controlled delivery and docs/DEPLOYMENT.md for recovery. No external mail or deployment. Stop before Phase 13.

## 13 · SaaS subscriptions

Baseline f6a34d8 with local 06–12 preserved. Confirmed 153 tests, 13 applied migrations and 50 RLS tables. Add a version-bound intent, owner recovery and usage view, isolated Razorpay test adapter, durable event ingestion and atomic reconciliation. Exercise duplicate deliveries, wrong scope, late payment, expiry, downgrade and reversal with local fixtures. Check build and browser suites. Disable billing credentials and revoke execution on failure, retain ledger and forward-fix. No hosted changes or Phase 14.

Local checks passed including 164 unit tests, 20 Playwright tests, signed HTTP receipts, MFA browser automation and billing role fixtures. See docs/PROGRESS.md and docs/PAYMENTS.md. Test authentication and all six approved provider plan checks passed. Merchant binding and one approved Starter monthly sandbox checkout verified. First test payment captured and Starter access activated once through API reconciliation. Provider webhook delivery and remaining lifecycle evidence pending. Stop before Phase 14.

Approved sandbox operations on distinct fixtures. Submitted UPI cycle-end cancellation and processed a full card refund. Added API recovery for missed refund events and verified one reversal after repeated runs. Track final provider cancellation separately from API acknowledgement. No new charge, immediate cancellation or production operation.

## Phase 13 staging preparation

Approved staging branch push, preview and isolated Supabase setup. Keep main, production and local test data intact. Check restricted connection routing, branch workflow and external signature enforcement. Verify the GitHub ref, CI and actual Vercel status after push. Stop before Phase 14.

The prior GYMOS credentials enabled dedicated database setup and branch-scoped Vercel settings. Build the signed webhook only until tenant domains and the hosted Auth publishable key are configured. Keep deployment protection and the default app validation intact.

## Phase 13 protected app preview

Keep the staging webhook deployment separate. On staging-app map the account origin to the protected branch and allocate only operator-verified gym aliases. Use the hosted project publishable key with server-scoped runtime permissions. Verify isolated owner setup, MFA, sign-in and inaccessible arbitrary hosts. No production deployment or Phase 14.

## 14 · Super Admin

Authorized on staging-app 9d3899c with Phase 13 renewal verification explicitly deferred. Verify local baseline, reuse host-bound MFA sessions, add scoped operations and audit in migration 01600, expose tenant controls, normalized subscription metrics, sales and support. Test restricted roles, recovery, fixtures, browser accessibility and regression locally. No provider changes, hosted writes, push, deployment or Phase 15.

Phase 14 local gates passed. See docs/PROGRESS.md for results. Keep Phase 13 renewal verification open and stop before Phase 15.

## 15 · Marketing

Authorized on staging-app 9d3899c with local Phase 14 retained. Verified 16 local migrations. Reserve www for the public site, preserve gym and account routing, connect a validated demo form to platform sales, test pricing against the catalog and verify responsive flows. Keep Phase 13 renewal pending. Stop before Phase 16 without push or deployment.

Phase 15 local implementation and regression checks passed. See docs/PROGRESS.md. No hosted changes. Stop before Phase 16.

## 16 · Security and regression

Authorized on staging-app 9d3899c with local 14 and 15 preserved. Confirmed 17 migrations. Run the TESTING matrix locally, repeat fresh and upgrade migrations with synthetic data, exercise load, recovery and incident controls, fix confirmed defects, rerun regressions and record pilot decision with limitations. No hosted writes, push, deployment, provider action or Phase 17.

Local checks and incident rehearsal recorded in docs/evidence/phase-16/review.md. Real-data acceptance remains blocked. Keep Phase 13 renewal verification pending and stop before Phase 17.

## 17 · Pilot preparation

Authorized to start on staging-app 9d3899c with local Phases 14–16 retained. The Phase 16 real-data NO-GO remains in effect. Prepare staff exercises, consent and readiness tracking, daily reconciliation and feedback triage. Run a rollback-only three-gym simulation and local regressions. No participant contact, real data, hosted changes, push, deployment, Phase 13 provider actions or Phase 18.

Phase 17 test-data rehearsal passed. Staff materials and evidence are under docs/pilot and docs/evidence/phase-17. Real-data onboarding remains on hold. Stop before Phase 18.

## Local demo and UI review

After Phase 17 rehearsal, create persistent synthetic gyms in the loopback stack, with dedicated local accounts, real MFA and isolated historical fixtures. Inspect signed-in responsive surfaces, fix verified presentation issues and record evidence. Preserve previous local work. No real outreach, billing, hosted change or Phase 18.

Local demo review completed. See docs/LOCAL_DEMO.md and docs/evidence/local-demo for the 42 viewport checks. Live pilot remains on hold.

## 21 December · Verification results

Rechecked local and hosted schema, isolated tests, restricted pooler access and provider evidence. See docs/evidence/v1-followup/report.md. No push, deployment or field pilot.

## Historical backend proposal · superseded by Phase A review, 2026-12-21

Planning only. Baseline 78111f4 through migration 02100. Keep existing screens working. Follow docs/RBAC.md and reconcile actual grants with its proposed defaults before expanding access. Preserve roadmap numbering. Review each batch separately.

### Data contracts to verify

| Actor | Required reads | Allowed operations and limits |
|---|---|---|
| Visitor / prospect | Published gym version, public plans, hours and contact | Submit consented enquiry or platform demo request. Keep the two queues separate. No directory access. |
| New owner | Verified identity, onboarding progress, gym and trial state | Resume onboarding safely after interruption. Retry creates one gym, branch and trial. |
| Platform admin | Tenant status, catalog, trials, subscriptions, invoices, reconciliation exceptions, demos, tickets and SaaS metrics | Manage platform operations with audit. Exclude private gym records. |
| Gym owner | Gym settings, staff grants, member lifecycle, dues, expenses, collections, reports, leads, site, subscription and support | Manage authorized gym, publish, invite, export, adjust and refund. Protect last owner. |
| Manager | Granted branch roster, members, renewals, attendance, leads, branch totals and reports | Operate branch, collect, edit hours and site draft. Deny publishing, refunds and staff grants. |
| Reception | Minimum lookup fields, visits, dues, receipts and follow-ups | Register, renew, collect, check in and manage leads. Deny revenue totals and bulk export. |
| Member | Linked self profile, contract dates and state, own receipts, visits and preferences | Redeem invite, scan if eligible, change own preferences and request data rights. Retain permitted history after expiry. |
| Trainer (V2) | Assigned members only, attendance, workouts, diet and progress | Keep access disabled in V1. Before activation define assignment dates, reassignment, plan revisions, member visibility and immediate revocation. Deny finance. |

### Execution order and acceptance

1. Inventory docs/API_SPECIFICATION.md, server/access.ts, feature schemas, SQL functions, RLS and tests. Trace each operation from actor to returned fields. Classify verified, partial, absent, blocked or deferred with evidence. Record required fields, nullable values, source, filters, pagination, ordering, error codes and permitted actions. Identify any hardcoded or fixture-only values. Review missing permissions before implementation.
2. Verify shared identity and isolation. Exercise two gyms, multiple branch grants in fixtures, one multi-role login, revoked staff, expired invitations and suspended subscriptions. Test direct requests and database policies. Verify file access, audit records and plan limits. Keep V1 single-branch onboarding.
3. Complete gym workflows. Trace enquiry to lead, conversion, membership, partial payment, receipt, visit, freeze, expiry and renewal. Reconcile owner and manager totals to the ledger in paise across refunds and local day boundaries. Check duplicate submissions and concurrent scans. Reuse one service per operation.
4. Complete member, public and platform workflows. Test invitation replay, self-only reads, publication changes, consent withdrawal, worker retries, trial expiry, billing events and support boundaries. Separate SaaS invoices from gym receipts. Track provider evidence independently.
5. Freeze V1 contracts only after every required read and write has a passing allowed case and forbidden cases where applicable. Supply synthetic populated and empty datasets, sample responses and regression tests. Run lint, typecheck, unit, SQL, integration, browser and build checks. Rehearse migration and restore on disposable data. Record evidence and open dependencies in docs/PROGRESS.md. Hold final UI until review. If Trainer is required at first launch, complete its separate scope before freeze.

For each schema change record migration dependencies, backfill checks and recovery before applying locally. No hosted changes in this plan. UI readiness requires stable contracts for pending, failed and unavailable integrations. Live release separately requires successful renewal evidence, hosted mail and scheduling, recovery, monitoring, policy and pilot checks. See docs/evidence/v1-followup/report.md.

## Phase C · local execution
Verify A/B on an isolated database through 02200. Extend existing dispatchers with branch hours, consent-linked trial and registration, paid expenses and period reconciliation. Keep existing role checks and posting rules. Exercise races, denials, ledger and journey fixtures, regression and build. Record remaining evidence and stop before D. No final UI or remote operations.

## Phase D · Trainer and fitness
Recheck A–C through 02400. Extend existing invitations and staff removal, enforce branch and assignment scope, add versioned plans, exercise catalog, progress and private notes via one access action. Verify reassignment, stale writes, isolation and earlier suites on disposable data. Record defaults and stop before E. No final UI, hosted writes, push or deployment.

## Phase E · SaaS and integrations
Authorized after D hosted verification. Start with onboarding resume, trial and publication boundaries, then reconcile checkout, renewal, cancellation and downgrade under the existing PAYMENTS.md defaults. Compare independent test provider evidence. Keep catalog pricing unchanged pending decisions. No new mandates, deployment, push, UI or F.

## Phase E completion pass
Preserve existing version 1 subscriptions and zero extra grace. Implement audited platform pricing revisions, version-bound checkout, explicit cycle-end changes, configurable renewal grace and verified sales attribution. Test the complete path locally, compare test provider facts without charges and record any missing external evidence. No final UI, deployment, push or Phase F.

## Phase E hosted follow-up
Applied 02700 and 02800 after isolated checks. Keep renewal evidence open until a verified Razorpay second period matches staging. Do not create a replacement mandate or retry a charge automatically. Hold F.

## Phase F · authorized 22 December
Preserve local A–E, verify through 02800, keep second capture open. Test the automation migration after 02800 on disposable PostgreSQL before staging. Add restricted worker completion, ledger checks, bounded outbox reconciliation, scheduled monitoring and incident recovery. Preserve evidence on rollback by stopping timers and revoking new grants. No deployment, UI, push or G.

## Phase G · 22 December 2026
Authorized after staging history check (29 versions through 20261222040351). Preserve A–F. Add role dashboards, annual ranges, typed responses and private paged history. Verify grants, isolation, aggregates, pagination, failures and fresh restore before applying additive migration on staging. Revoke dashboard execution to roll back. Keep F operational evidence and second capture open. No H, final UI, push or deployment.

G implementation and local verification completed through 20261222045503. See docs/PHASE_G_VERIFICATION.md. H remains gated.

## Phase H · authorized 22 December
Check all three migration inventories, fingerprint the dirty candidate and run isolated pilot, restore, 900-second mixed load, role, finance, workflow, worker, HTTP, browser and contract regression suites. Fix confirmed failures and retain evidence without credentials. Track provider and operational gaps separately. No Phase I, deployment, push or final UI.

Phase H local verification completed against the working tree. See docs/PHASE_H_VERIFICATION.md. Keep the external evidence gates open and stop before I.

## Phase I · authorized 22 December 2026
Verify the Phase H source manifest and compare local and hosted inventories read-only. Review all 16 controls. Record the candidate business rules and contract baseline, compatibility, rollback and unresolved sign-offs. No release, UI implementation, push or deployment.

Phase I review recorded in docs/PHASE_I_VERIFICATION.md. Release and UI sign-off remain on hold. No migration changes.

### Razorpay follow-up after Phase I
Check test subscriptions read-only, align provider evidence with migration 02800, test gaps and overlaps and report provider blocks separately. No charge, new mandate or deployment.

### Approved isolated Live pilot
Deploy a separate receipt endpoint, check merchant identity and signature validation, then configure a weekly INR 1 plan and one two-cycle checkout. No gym entitlement, Test ledger writes or card entry.

### Staging renewal email
Apply the approved GYMOS display name, test the provider payload and keep delivery limited to an approved inbox.

### Automatic email E1–E8
E1 only now. Audit grants and credential boundaries, isolate staging configuration, document event permissions and verify fail-closed behavior. Hold activation for key rotation and delivery tracking.
Later gates in order: E2 transactional outbox, E3 English templates and verified Reply-To, E4 signed Resend receipts, E5 Supabase Cron and Edge dispatch, E6 preferences and dashboards, E7 quota and monitoring, E8 scheduled delivery and recovery evidence. Separate approval per phase. No campaigns or paid services.

### E2 authorized
Build the isolated operational outbox, atomic source triggers, restricted claim and dispatch lifecycle, retries, stale checks and ambiguous-send quarantine. Verify locally with disposable PostgreSQL and fake transport. No hosted migration, real dispatch or E3.

### E3 authorized
Build English HTML and text templates for renewal and all eight E2 events. Resolve branding and facts only for leased jobs, omit unverified replies and links, and test responsive light/dark previews. No real send, deployment, hosted changes or E4.

### E4 authorized
Verify raw Resend signatures in a dedicated Supabase Edge endpoint. Store minimal deduplicated receipts and update both queues monotonically. Enforce cross-queue suppression, remove GET polling from the sending worker and test without provider traffic. No hosted changes or E5.

### E5 authorized
Implement a staging-only Supabase Cron and authenticated Edge worker for both queues. Add a post-commit wake-up for operational events, timed renewal, dues and trial candidates with explicit permission, catch-up, lease and recovery tests. No hosted changes, provider calls or E6.

### E6 authorized
Preserve renewal preferences. Add separate dues and trial consent, verified owner mailbox selection, scoped two-queue history and platform aggregates. Verify revocation, tenant and branch isolation, responsive themes and local build. Stop before E7.

E6 completed locally. See docs/PROGRESS.md for verification and outstanding hosted gates. Stop before E7.

### E7 and E8 authorized · 23 December
Match staging migration history, gate both queues on verified shared capacity, expose alerts and test concurrency. Verify staging schema, prepare authenticated staging functions and run local release checks. Keep unverified delivery disabled. No payment, paid upgrades, production release or push.

E7 implementation and E8 local verification complete. Staging schema and function versions verified. E8 hosted activation remains blocked on private configuration, capacity and signed delivery evidence. Maintain NO-GO.

### E8 follow-up · 23 December
Verify one allowlisted support notification after a paused wake-up using the ordinary five-minute Cron schedule. Check a matching provider receipt, restore the paused budget and retire the fixture. Test operator alert outage and recovery over isolated HTTPS without contacting a third party.

Regular Cron delivery and deferred job recovery verified on staging. Alert transport tested over local HTTPS. External receipt needs a protected operator destination. Sending budget restored to zero.

### 23 December · E8 and Phase I recheck
Review the current candidate, verify staging without writes, exercise retry for both incident transitions and reconcile the release controls. Completed the local checks and staging snapshot. Hold activation until provider headroom, monitor operation and independent operator receipt are verified. No billing replay or release.

### Telegram follow-up
Implement private staging alerts and pairing. Verify failure and recovery with mocked responses. Keep live verification open until the operator pairs a dedicated bot and the restricted monitor is provisioned.

Operator confirmed both private Telegram notifications. Before enabling the staging monitor, account for the existing global billing and settlement issues and verify independent detection of new mail failures. Scheduled monitor deployment remains pending.

### Hosted monitor · 23 December
Authorized staging-only deployment. Added a separate signed schedule and least-privilege login, verified mail recovery while a global incident remained open in an isolated cluster, deployed ops-monitor and checked the real Telegram acknowledgement. Preserve paused sending, unchanged billing and Phase I NO-GO.

### 23 December · Billing and settlement follow-up
Verified Test evidence, matched nine staging outbox rows and checked subsequent monitor output. Retain unmatched cancellation quarantine. Recheck provider settlement evidence before any import. Require recurring reconciliation without provider mutations and real incident closure before confirming global recovery.

### 23 December · Scheduled Test verification
Deploy an isolated staging worker for GET-only recurring Razorpay Test checks. Verify invoices, payments and mandate mapping every five minutes and gross settlement evidence daily at 06:00 IST. Write only monitoring results and one-time scheduler state. Preserve quarantined events, billing history and the separate Live pilot. Validate restricted grants, negative fixtures and actual hosted runs.

### 23 December · Remaining evidence
Close only the provider-identified cancellation probe with immutable receipt details preserved. Verify scheduled monitoring afterward. Check the isolated pilot receipts without retrying any payment and schedule the second-period check for 29 December. Hold genuine global recovery for independent settlement evidence.

### Phase I · Non-Razorpay evidence refresh
Inventory candidate and contracts, rerun isolated regression, compare dashboard and ledger sources, verify recovery and access boundaries, record each remaining decision and hosted gap. Preserve NO-GO.

### Phase I · Follow-through
Reproduce counter drift with a fixed transaction control, independently exercise member and follow-up metrics, replay historical payloads and audit hosted prerequisites. Keep provider operations and UI changes out of scope. Record decisions and any remaining release holds.

### Phase I · Hosted member and recovery follow-through
Use a disposable isolated staging member, check session confinement, dashboard output, latency and revocation, remove only the new fixtures. Exercise a private logical restore against staging data in an isolated scratch cluster. Keep Free plan, provider and production settings unchanged. Separate UI planning from release clearance.

### SA-2 · Approved Concept D application shell
Implement scoped semantic tokens, reusable management controls, and responsive navigation for the five existing operations views. Retain host and MFA gates, use server-readable appearance preferences, and validate against local Auth, Playwright, axe and the production build. Stop before SA-3 analytics. Preserve the isolated design directories, provider configuration and release hold.

SA-2 local implementation and verification complete. See [review evidence](docs/SA2.md). Visual approval received for SA-2.

### SA-3 · Approved Platform Overview
SA-2 visually approved. Verify local shell and contracts, compose Overview from the platform dashboard and operations summaries, exercise authenticated themes and database isolation, package local evidence in design/sa3 and stop for review before SA-4. No release or migration.

SA-3 implementation and local verification complete. [Review report](docs/SA3.md). Await approval before SA-4. Keep each future review archive under its own design/saX directory.

### SA-4 · Gym Management
SA-3 approved for progression. Existing operations exposes slug-paged tenants, plan and cycle, platform summary, global audit and revision-checked status changes. Missing global name search, combined filters, matching counts and a bounded detail projection require an additive platform read. Use the existing operations action and limits. Retain the status writer unchanged. Scope owner information to verified active owner email, usage to counts and history to targeted access changes. Verify isolated SQL, authenticated responsive interaction and regressions. Stop before SA-5.

SA-4 local implementation and verification complete. [Review evidence](docs/SA4.md). Stop for SA-4 review before SA-5.

### SA-5 · Subscriptions and pricing
SA-4 approved for progression. Preserve Overview, Gyms and the existing subscription status writer. Add a current and historical catalog, precise INR input, review and audited successor publication through catalog and revisePlan. No actual commercial rate changes or provider work. The existing list has no status or cycle predicates. A separately scoped read projection would filter before pagination while retaining the existing summary. Verify authenticated layouts, SQL rollback and existing suites. Stop before SA-6.

SA-5 local P0 extension approved. Add only the paged subscription status and running cycle read. Reuse the existing tenant list for the gate, audit and global metrics, including MRR. Keep older migrations, writers, provider and hosted schema untouched.

SA-5 local verification passed. See docs/SA5.md for scope and evidence. Stop for review before SA-6.

## SA-6 · Sales and demos

SA-5 approved. Preserve Concept D and existing writers. Implement stage, source, due queue and authorized trial selection, verify duplicate and paid denial, MFA, responsive themes and regressions. No migration without approval. Stop before SA-7.

The user approved the local read migration only. SA-6 verification and review files are in docs/SA6.md, docs/evidence/sa6 and design/sa6. Stop before SA-7.

## SA-7 · Support inbox

SA-6 approved for progression. Add platform open and closed filters, retain owner scope, Overview focus, replies and closure. Check cross-gym denial, stale and closed writes, themes, keyboard, responsive layout and regression. Stop before SA-8.

SA-7 verified using existing operations without migration. See docs/SA7.md for bounded paging and evidence. Stop before SA-8.

## SA-8 · Platform monitoring and account

SA-7 approved for progression. Reuse platform email read, operations audit, session and sign-out. Check capacity thresholds, platform grant loss, MFA and mobile themes. No delivery controls, audit filters, provider or schema changes. Stop before SA-9.

SA-8 locally verified. See docs/SA8.md for checks and limitations. Stop before SA-9.

## SA-9 · History and search

SA-8 approved for progression. Scope includes gym access, lead and conversation history, audit date/action/operator filters, record search and server-side ticket filters. Preserve Concept D, existing writes and owner scope. Await explicit local migration approval. Stop before SA-10.

Local migration approved and applied. SA-9 verification passed. See docs/SA9.md and design/sa9 for evidence and review. Stop before SA-10.

## SA-10 · Final Super Admin verification
SA-9 approved. Inventory Concept D requirements and existing changes, replay isolated SQL and local production checks, exercise authenticated workflows and viewport/theme states, correct confirmed defects and repeat affected checks. Record traceability and release gates. No new migration, hosted change, push, deployment or next role. Razorpay and Free plan constraints deferred.

SA-10 outcome · [Local verification and release decision](docs/SA10.md). Approved local-only trial eligibility migration and regression checks completed. Local review GO, production NO-GO. Stop before any new role.

## Enterprise Experience Foundation · planning
[Multi-session roadmap and checkpoint](docs/ENTERPRISE_EXPERIENCE.md). Preserve Super Admin. Discuss the owner landing experience before UX-0. No implementation started.

Option D approved for design direction across marketing, gym sites, operational dashboards and member experience. Super Admin stays unchanged. Resume visual discussion from the master plan.

Option E approved for visual identity alongside Option D. Dark palette A selected — Pure Black #000000 and Electric Lime #C1FA42. Light preview accepted with white surfaces, black text and Electric Lime. Default mode and gym branding scope remain open.

## GymCrest rebrand
Update visible identity, email and app icons. Preserve infrastructure identifiers and tenant branding. Verify responsive headers and run project checks.

GymCrest owner visual review · A/B/C with sample metrics in design/owner. Await layout selection. No production changes.

### 26 December 2026 · Owner layout approved
Option A (Today) selected. [Selected preview](design/owner/Today.html). Keep daily metrics first, weekly trend and follow-up visible, with follow-up before trend on phones. Primary device unspecified. UX-2 design system next. No production change.

## UX-2 · 26 December 2026
Owner design system and isolated examples complete. See docs/OWNER_UX2.md for observed checks. Await UX-3 approval.

## UX-3 · 26 December 2026
Owner motion study complete in design/owner/Motion.html. See docs/OWNER_UX3.md for checks and limits. Production unchanged. Stop before UX-4.

## UX-4 · 26 December 2026
Owner rendering, data freshness, prefetch, pagination and measurement plan complete in docs/OWNER_UX4.md. No dependency or runtime changes. Stop before UX-5.

## UX-5 · 26 December 2026
Standalone owner prototype and four screenshots in design/owner. See docs/OWNER_UX5.md for checks. Stop before UX-6.

## UX-6 · 26 December 2026
Owner benchmark results and local evidence in docs/OWNER_UX6.md and design/owner/ux6. No production edits. Stop before GO-0.

## GO-0 · 26 December 2026
[Owner UI, API, database and permission audit](docs/GO0.md) complete. Reviewed local authenticated route reads and fixture evidence. No application changes. Await GO-1 approval.

## GO-1 · Owner shell and branch context
Approved after GO-0. Group live grants by branch, revalidate navigation, preserve recovery, apply Today styling only in owner scope and test isolated local roles. No GO-2 metrics, deployment or provider changes.

GO-1 completed locally. [Evidence and limits](docs/GO1.md). Stop before GO-2.

## GO-2 · Live owner Today
Approved locally. Use the existing owner dashboard and scoped navigation, verify populated and restricted branches, responsive themes, accessibility and regression suites. Keep provider work and deployment deferred. Stop before GO-3.

GO-2 verified locally. [Evidence and limits](docs/GO2.md). Stop before GO-3.

## GO-3 · Member directory, details and transfer
Approved continuation. Preserve grants and existing writes, implement branch-wide matching and stable paging, owner detail and CSV/XLSX recovery. Verify with disposable data and role, quota, accessibility and regression checks. Seek separate approval for any new migration. Stop before GO-4.

GO-3 verified locally. [Evidence and limits](docs/GO3.md). Local migration only. Stop before GO-4.

## GO-4 · Owner memberships and visits
Reuse branch commands for plan revisions, pending periods and lifecycle changes. Show validity at lookup, separate visit searches from entry and verify QR, checkout, expiry and regression paths on disposable local data. Stop after GO-4. No provider or deployment work.

GO-4 verified locally. [Evidence and limits](docs/GO4.md). No migration, push or deployment. Stopped here.

## GO-5 · Manual finance and reconciliation
Use the existing ledger commands for split receipts, expenses, monthly branch and invoice review, and confirmed closure. Verify against local fixtures, including races, access, mobile and prior phases. No provider action or deployment. Stop after GO-5.

GO-5 verified locally. [Evidence and limits](docs/GO5.md). Stop before GO-6.

## GO-6 · Staff and settings
Use existing deskAdmin and fitness operations for staff invites, removal, gym settings, shared-revision branch hours and trainer assignments. Keep manager hours on Staff and preserve owner profile restrictions. Test conflicts, scope, revocation and private notes with local fixtures. Stop before GO-7.

GO-6 locally verified. [Evidence and limitations](docs/GO6.md). No migration, push or deployment. Stopped before GO-7.

## GO-7 · Owner website, enquiries and email

Use existing website snapshots, lead_command book and convert, and session-bound emailCenter. Keep profile writes separate. Verify local publish isolation, registration, consent and layout, then stop before GO-8. No provider or release work.

### GO-7 · 26 December 2026

[Website publishing, CRM, trial booking, registration and email consent](docs/GO7.md) verified locally. No migration or deployment. The GO-6 shared gym name limitation remains. Stopped before GO-8.

## GO-8 · Owner setup, recovery, subscription and support

Reuse verified signup, MFA and backup enrollment, recover restricted owner navigation, show gym usage and branch export scope, and integrate gym support into the desk. Test expired and suspended hosts independently. Preserve provider boundaries and stop before GO-9.

### GO-8 · 27 December 2026

[Owner setup, recovery, subscription and support](docs/GO8.md) verified locally. Backup authenticator and expired access passed. Suspension denied host access. No migration, provider changes, push or deployment. Stopped before GO-9.

## GO-9 · 27 December 2026

Verify the working tree on loopback. Separate UI, API, SQL and source evidence, measure populated screens, reconcile migration versions read-only, reproduce stale branch saves and inspect password recovery. Record release holds. No provider work, migration, push or deployment.

[GO-9 local verification](docs/GO9.md) completed with release holds for session performance, shared-name conflicts, password recovery and migration history. No production changes. Stop for review.

## GO-9 follow-up · local fixes

Protect branch profile saves against stale shared names, bound repeated grant evaluation, implement Supabase email recovery with MFA enforcement, compare the local ledger with isolated replay and retest. Preserve local data and provider boundaries.

### GO-9 follow-up · 27 December 2026

[Four local findings retested](docs/GO9.md). Stale app saves now conflict across branches. Password recovery with MFA and global logout passed on local Auth. All 30 concurrent-suite navigations at 1,002 members completed. Local ledger reconciled to 44/44. Hosted recovery, device and production load evidence remain open. No new migration, provider billing, push or deployment.

## GymCrest production setup · 27 December 2026

Prepare a separate full application target for harshalcreative.site, preserving the existing Apex site, static demo and protected staging. Keep Supabase Free, require separate production credentials and test the host, TLS, auth and billing boundaries. No paid resources, staging reuse, provider billing, customer data or DNS cutover without verified prerequisites.

### 27 December 2026 · Production preparation

[Local build and host checks](docs/PRODUCTION_SETUP.md) passed with synthetic configuration. Original Vercel team access, separate Free database capacity and DNS verification remain outstanding. No hosted configuration, migration or release.

### 27 December 2026 · Vercel access and domain registration

Original gymos team access confirmed. Both GymCrest domain entries registered in Vercel. External DNS, TLS and a separate Supabase Free project remain unverified. The live application was not promoted. See PRODUCTION_SETUP.md for DNS values.

### 27 December 2026 · Production preflight

Four HTTPS hosts passed on demo. Recheck secondary ACME delegation. Three Vercel host variables added. Supabase rejected creation at the two-project Free limit. Resume with a separate eligible empty project before migrations, activation and hosted E2E. See PRODUCTION_SETUP.md.

### 27 December 2026 · Isolated production build ready

Separate Free database provisioned, 44 migrations matched, 77 tables with RLS, nine production variables set. CLI deployment 9733f5e ready without domain promotion. Public demo retained pending dedicated SMTP, OTP templates, Git release and hosted E2E. See docs/PRODUCTION_SETUP.md.

### GymCrest public launch

Production 9733f5e promoted. Live host checks, mobile signup, inbox delivery and separate Auth API checks passed. See PRODUCTION_SETUP.md for test boundaries and outstanding Git synchronization.

### 27 December 2026 · Main synchronized and live owner checks

GitHub main and Vercel match 9733f5e. CI passed. Two hosted onboarding and branch isolation trials passed and were cleaned up. Bounded HTTP smoke passed 30/30 with peaks above five seconds. Operator identity pending. See PRODUCTION_SETUP.md.

### 27 December 2026 · RU-0 role UI planning

[Role UI master plan](docs/ROLE_UI_MASTER_PLAN.md) maps 13 workflows for Manager, Reception, Trainer and Member against 9733f5e. Six unit suites passed 68 tests. No new browser or database runs. Proposed next step is RU-1 Manager design review. No application or hosted changes.

### 28 December 2026 · RU-1 Manager design review

[Manager Today preview](design/manager/Manager.html) uses synthetic branch data. Three branch states, theme switching, renewal detail and horizontal fit checked at 320, 390 and 1440 px with Chromium using node design/manager/check.mjs. No API integration or release. Staff hours and assignment flows remain outside this first-screen preview.

### 28 December 2026 · RU-1 local implementation

[Manager Today](docs/RU1.md) uses the existing dashboard and membership APIs. Manager, mixed-role overview and local Auth browser checks passed. No migration, push or deployment.

## RU-2 Reception
Use branch grants and the reception dashboard, embed existing attendance, membership and finance workflows for one selected member. Verify local browser flows, denials, themes and build. Stop before RU-3.

[Reception Front desk](docs/RU2.md) passed local search, eligibility, entry, exit, renewal, invoice and receipt checks without Reports. The lost-response test verified one payment after explicit retry. No schema change, push or deployment.

## RU-3 Trainer
Use trainer-only branch selection and existing fitness contracts. Implement roster, versioned plan editing, publication, entries and private notes. Verify invite, branch isolation and reassignment against local Auth, then stop before RU-4.

[Coach workspace](docs/RU3.md) passed local invite acceptance, active roster, workout and nutrition publication, logs, measurements, private notes and stale revision checks. Reassignment denied the former trainer’s open-tab write and cleared the detail. Manager and Reception regressions passed. No migration, push or deployment. RU-4 remains pending.

## RU-4 Member
Extend the gym portal with Home and read-only Fitness. Preserve pass and scanner URLs, bind secondary reads to the portal session, verify two local members and stop before RU-5.

[Member Home and Fitness](docs/RU4.md) passed two-account local verification for membership, receipts, visits, preferences, simulated camera scan, published plans, progress, stale session markers and logout. No migration, push or deployment. RU-5 remains pending.

## RU-5 Joint verification
Run the two-gym branch matrix, browser and HTTP regressions, expired trial and grant removal checks on local synthetic accounts. Preserve existing permissions and record limitations.

[Combined role verification](docs/RU5.md) passed locally across 20 database identities in two gyms, 324 foreign-branch HTTP denials, mixed grants, elapsed trial and revocation. Owner and Admin regressions passed after the documented reruns. Role UI phases RU-1 through RU-5 are complete locally. No hosted sign-off, migration, push or deployment.

## Final launch audit · local review
Reconcile the role matrix with UI, API, database and test evidence. Check the release candidate and record unresolved launch gates. No external writes or release.

### 28 December 2026 · Local launch audit

[Audit and 43-row review](docs/FINAL_LAUNCH_AUDIT.md) recorded 30 local scenarios, eight partial, two bounded and three deferred. Twenty audit checks passed. Prepare a clean candidate and resolve protected staging Admin access before hosted verification. Production promotion on hold. No release or provider changes.

## Staging readiness · 28 December 2026
Prepare a local release branch from verified main, include scoped RU files, add opt-in protected Admin routing and test the clean candidate. Stop before remote changes.

### 28 December 2026 · Staging readiness

[Local candidate 959418e](docs/STAGING_READINESS.md) passed clean and synthetic preview builds, 397 unit tests and 28 browser cases. Protected Admin alias remains opt-in. No push, deployment or hosted verification.

## Navigation and session recovery
Work locally from staging-app 2bfa64a. Reproduce lost history, make workspace selection addressable, preserve authorized context on Back and refresh, and check login recovery, detail views and denied access. Run unit, browser, lint, types and build checks before any staging handoff. No deployment or data changes.

## Desk navigation latency
Measure the authenticated Owner sequence Overview → Members → Attendance under repeatable latency. Overlap route work with a fresh session read, keep branch and grant checks, and compare mobile and desktop rendering before release. No production changes.

## 29 Dec 2026 · Audit follow-up
Update local login regression tests, verify duplicate member handling, staff CRM, recovery and onboarding on disposable data. Record evidence and separate hosted or manual checks. No release or provider changes.
- Local follow-up recorded in docs/SYSTEM_AUDIT_2026-12-29.md. Remaining hosted and participant checks are listed separately from the local results.

## Owner E2E Step 1 · Registration
Run disposable Owner MFA tests for required fields, consent, invalid input, duplicate IDs, shared phone review, persistence and directory changes. Stop before memberships. Track hosted evidence separately.

## Owner E2E steps 2–7
Run local plan, assignment, manual receipts, attendance, expiry, renewal and reporting against isolated fixtures. No provider calls or hosted writes.

## Owner E2E steps 8–13
Verify local staff and permissions, trainer lifecycle, enquiry conversion, public website, reminder consent and delivery to Mailpit, settings and session recovery. Separate local evidence from hosted acceptance.

## Remaining role E2E · 29 December
Run Manager, Reception, Trainer, Member and Super Admin locally with isolated tenants. Check role and branch boundaries, expiry, revocation and accessible layouts. Keep external providers and hosted data untouched.

## Visual review and polish · six roles
Preserve Option A, Concept D, existing permissions and real data. Review narrow navigation, action placement, metric hierarchy, desktop Member Home and mobile form wrapping. Rebuild and run responsive, accessibility and role checks locally. No hosted changes.
