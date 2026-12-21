# Execution plans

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
