# Delivery status

Phases 00–12 and 14–15 complete locally. 15 of 19 phases. Phase 13 remains open for successful Razorpay renewal evidence. Phase 16 local review recorded. Real-data pilot NO-GO. Production checklist 0/19.

## Phase 00 review record

Static checks cover the 19-file inventory, README links, 81 dictionary entries against the ER views, phase fields and prerequisite order, launch checklist count and pricing arithmetic. Diagram rendering and database enforcement remain untested.

Started with empty main, no commits or remote. Only Markdown in scope. Reviewed phase sequence, trust boundaries, release packaging, entity relationships and payment separation. Mermaid syntax checked for 12 ER views and one architecture flow. No live database, rendered UI, integrations, provider accounts, customer interviews or compliance verified. No dependency selection, app tests, build or deployment in this phase.

Resolved sequencing by introducing minimal trial grants in 04 before paid billing in 13, testing payment eligibility in 06 before receipts in 07, testing QR via API in 08 before member scans in 11 and collecting enquiries in 10 before CRM in 12. Use one branch in V1 with branch-safe schema. Trainer remains disabled. Professional replaces Elite. Advanced reports deferred.

## Decisions for review

- Founder and pilot owners — validate name, pricing, Starter website and QR boundary, member cap definition, template pair, manager limits, founding terms and conversion assumptions.
- Operations — agree calendar anchor, credit authority, freeze limits, upgrades, refund effects, trial length, grace duration, reminder schedule and manual outage procedure.
- Engineering — review hosting budget, trusted domains, load targets, recovery objectives and worker scheduling before use.
- Provider and qualified advisers — confirm recurring payment enablement, future merchant route, taxes, invoice rules, privacy, minors, retention, cancellation and agreements before real operations.

## Phase 01 verification

Baseline 922ab5f. Node 24.20.0, pnpm 10.34.10, Next 16.5.3, React 19.3.1, TypeScript 6.0.3, Tailwind 4.3.5 and shadcn 4.24.1. TypeScript 7 exceeds the typescript-eslint peer ceiling. ESLint 10 uses the Next core web vitals plugin, React Hooks and typescript-eslint directly because the preset imports plugins limited to ESLint 9. Strict peer resolution enabled.

- Local Supabase CLI 2.109.0 matched cached Docker images after newer image downloads failed. Changed ports after a bind conflict on 54322. Local start and db reset --local --no-seed passed on an empty gymos instance. Checked zero public tables before and after. Stopped the stack. No hosted connection.
- shadcn info detected App Router, RSC, TypeScript and Tailwind v4. No design system components added yet.
- Clean staged tree exported via git checkout-index, no node_modules or environment files. With CI=true and shared package store, frozen install, lint with zero warnings, typecheck, 12 Vitest checks, optimized build and 2 Playwright Chromium checks passed. Mobile is emulated. Initial anonymous PostCSS export warning fixed before rerun.
- GitHub Actions checked locally for YAML structure, pinned references and read-only permissions. No hosted run, staging credentials, real devices or deployment tested. Production dependency audit reported no known vulnerabilities. Pattern scan is limited to common secret formats.
- Setup instructions in README.md. No gym features or business migrations. Next phase is design system only after review.

## Phase 02 verification

Phase 01 pushed and verified at 270cb4e. Local preview only. Lint, typecheck, 12 Vitest checks, production build and 8 Playwright checks passed. Chromium desktop and emulated mobile captured light and dark screenshots under test-results. Tested widths from 320 to 1280, reduced motion, chart data, form validation, temporary search results, sidebar, drawer and retry. Fixed dialog focus restoration after Escape. Axe WCAG A/AA checks covered the overview in both themes. No physical device, manual screen reader, hosted CI or persistence verification. Stop before Phase 03.

## Phase 03 verification

Baseline 681b05b. Two migrations applied locally with 16 RLS tables. Restricted role tests passed for dual gym membership, separate branch rights, forged writes, platform privacy, denied direct grants, pending domains and reused connections. Local Supabase and the compiled Next server passed verified account login, owner and platform TOTP, backup device recovery, invitation email binding, replay rejection, revocation and audit checks. An early MFA-required response returned 200 for a denied invitation attempt. Corrected it to 403 and reran the integration suite. Zero synthetic users and tenants remained.

Lint, typecheck, production build, 20 Vitest cases and 10 desktop/mobile Playwright cases passed. Mobile Chromium also tested real local login, cookie flags, resume and logout with ephemeral fixtures. No physical device, hosted database, hosted CI, ingress or deployment checked. Login is host scoped. The existing design preview has no private data. Account provisioning and trial grants remain Phase 04. Recovery requires a previously verified backup factor.

## Phase 04 verification

Baseline ba50885. Applied two local migrations. All 21 gymos tables have RLS. Verified parallel slug collisions, concurrent repeated activation, an unauthorized owner, AAL1 denial, single-branch capacity and expired trial writes with scripts/test_onboarding.py. The SQL role isolation regression also passed. Verified compiled mobile signup through local Mailpit, confirmation, TOTP, saved draft after reload, Growth plan, activation replay, resized logo, owner workspace and tenant sign-in page. Phase 03 live local authentication regression passed. Final disposable users and tenants count was zero.

Lint, strict typecheck, 31 Vitest checks, production build and 12 Playwright checks passed. Vite warns about future native config loading of vitest.config.ts. Hosted mail, DNS, real devices, staging, production and payment providers were not exercised. Member quota values are available, with consumption deferred to member creation in 05. No public preview update.

## Phase 05 verification

Baseline bfd14b8. Applied members and member_previews migrations locally. All 23 gymos tables have RLS. Concurrent registrations at 99 of 100 active slots produced one success. SQL fixtures verified isolation, stale revisions, inactive trial denial, archive, restore cap, duplicate phone review, atomic rejection, preview mismatch and replay, and receptionist transfer denial. Local authenticated Chromium covered member creation, edits, archive and restore, search, invalid and valid CSV import, export and duplicate re-preview in both formats. Mobile and desktop screenshots reviewed. XLSX also passed an independent openpyxl 3.1.5 load, save and re-import check.

Lint, strict typecheck, 42 Vitest tests, optimized build and 14 Playwright tests passed. Repeated the local Auth, SQL and onboarding regressions. Zero synthetic accounts, tenants and members remained. No hosted migrations, real customer data, physical phones or desktop Excel tested. File exchange uses bounded new-record imports and synchronous downloads. Emergency contacts, notes and documents remain deferred. Contract and balance checks become applicable with those modules. No Phase 06 implementation.

## Vercel demo build recovery

Reproduced the production target rejection at 681b05b. Added a demo-only route selection and CI manifest check. Locally verified lint, typecheck, 44 unit tests, normal build and 14 Playwright tests. A clean VERCEL_ENV=production build without APP_ENV rendered the synthetic dashboard in Chromium. GET / returned 200 while login, signup, desk/members and POST /api/access returned 404. Hosted verification is pending. Full production remains disabled.

## Phase 06 verification

Baseline f6a34d8 matched GitHub main. Applied one local migration. All 27 gymos tables have RLS. The local transition suite verified month-end, leap year, DST, exclusive expiry, full allocation, denied partial activation, owner-only credit with terms, scheduled access, one winner on concurrent renewal, lapsed restart, stale pricing, freeze across expiry, queue shift, resume, cancellation order, archive guard, isolation and expired trial denial. Mock evidence only. Zero local Auth users, tenants, members and contracts remained after cleanup.

Lint, strict typecheck, 56 Vitest cases, optimized build and 14 desktop/mobile Playwright cases passed. Repeated local identity SQL, onboarding, member and Auth regressions. Authenticated Chromium covered plan creation, pending request and cancellation. Fixed light-theme contrast and verified axe at 320px light and 1280px dark. Active and frozen transitions were exercised in SQL. No physical device test. Public demo build manifest included only the sample root and framework internals. Used existing dependencies for the separate demo build because the offline store lacked the Inter tarball. Vite still warns about future config loading.

No hosted database, push, Actions run or Vercel deployment in this phase. Live integration and commercial approval remain pending. Stop before Phase 07.

## Phase 07 verification

Started with Phase 06 local changes on f6a34d8. Applied 20261221000800 locally. All 37 gymos tables have RLS. The restricted role can call finance_command and cannot execute the private balance, qualification, view or reconciliation helpers. Disposable SQL fixtures verified invoice and receipt replay, changed payload rejection, rollback after allocation mismatch, one activation, split settlement, refund race and over-refund denial, adjustments, member binding, owner credit, expense replay, branch visibility, archive guard and expiry. Three posted receipts reconciled to ₹2,500 gross, ₹300 refunded and ₹800 expenses in the fixture.

Lint, strict typecheck, 75 Vitest cases, production build and 14 Playwright tests passed. Repeated local identity SQL, MFA, onboarding, directory and contracts regressions. The browser harness now waits for Finance navigation before entering the number. Authenticated Chromium issued ₹999.50, recorded ₹600 then ₹399.50, checked pending then active, recorded a ₹100 refund and −₹100 adjustment, and posted an expense. Axe and overflow checks passed at 320px light and 1280px dark. Local public demo manifest contained only root and framework internals using the installed dependencies.

No hosted database, money movement, tax verification, physical devices, push, Actions or deployment. Manual recordkeeping only. Review provisional tax, reference, numbering, credit and post-refund access rules before pilot. Stop before Phase 08.

Final rerun rejected an invoice request without an idempotency key. An intermittent contrast finding on theme switch was traced to the select background transition. Disabled that transition on desk selects and verified the rebuilt app with both axe flows and the 14 browser regressions. No synthetic users, gyms, invoices, payments or command receipts remained.

## Phase 08 verification

Started on f6a34d8 with the local Phase 06 and 07 work preserved. Rechecked 75 baseline tests, both feature suites and eight migrations. Applied 20261221000900 on local Supabase. Nine migrations and 40 gymos tables with RLS verified. Restricted SQL covered permissions, plans, proof mismatch, expired trial, eligibility, audited owner exception, manual idempotency and exit. Fixed a missing SQL statement terminator in the fixture before rerunning. Identity SQL, onboarding, directory, contract and finance regressions passed.

Lint with zero warnings, strict typecheck, 87 Vitest tests, production build and 14 Playwright cases passed. The separate local demo build exposed only root and framework internals. Local compiled Auth and onboarding flows passed. Authenticated Chromium verified manual entry, checkout, QR rendering, revocation, axe and overflow at 320px light and 1280px dark. Two Auth identities used the same QR through the API. Forged selection, wrong branch, replaced, expired, reused and revoked codes failed. Concurrent manual and QR requests yielded one entry. After cleanup the local database had zero Auth users, tenants, tokens and visits.

No hosted integration, push, deployment or hosted CI. The display requires a supervised staff session. Member linking was fixture-only. Physical cameras, member UI, load testing and real devices remain unverified. The existing Vite config loader warning persists. Stop before Phase 09.

## Phase 09 verification

Baseline f6a34d8 with 06–08 local work preserved. Applied 20261221001000 locally. Ten migrations, 40 RLS tables. Verified execution for gymos_runtime and denial for anon and authenticated. Local Starter fixture reconciled ₹2,500 gross, ₹300 refunded, ₹2,200 net, ₹800 expenses, ₹3,000 original invoice value and ₹500 outstanding. A separate date test placed the refund after Kolkata midnight and returned −₹300 net on that day. Owner and manager agreed. Reception, member, other branch and expired trial were denied. Verified two visits for one eligible member, one ending, one confirmed renewal then zero after cancellation. Empty and leap dates passed.

EXPLAIN ANALYZE on six small source predicates showed index scans for payments, invoices, refunds, expenses and attendance and a sequential scan on the tiny membership fixture. Production distribution, full-history balance cost and load are unverified. Lint, typecheck, 100 Vitest cases, optimized build and 14 Playwright cases passed. Compiled Growth desk verified ₹899.50 net, ₹120 expense and one visit, selectable chart, daily figures, date errors, empty state, axe and width at 320px light and 1280px dark. Scoped an ambiguous test alert locator to main and reran successfully. Local identity, Auth, onboarding, member, contract, finance and attendance suites passed. Zero local users, tenants, payments and visits remained. Local demo manifest contained only root and framework internals.

No hosted changes, push, CI, deployment, physical device or pilot owner sign-off. Date bounds and renewal conventions are documented in API_SPECIFICATION.md and BUSINESS_LOGIC.md. Stop before Phase 10.

## Phase 10 verification

Baseline f6a34d8 plus local 06–09 preserved. Verified ten migrations, 40 RLS tables, 100 unit tests and reports before edits. Applied 20261221001100 locally. Now 11 migrations and 43 RLS tables. Verified Starter denial, Growth auto-draft, branch and host isolation, direct table denial, manager draft-only rights, owner restore and republish, stale edits and enquiries, unverified host, expiry and unpublish. Local identity, onboarding, directory, contracts, finance, attendance, reporting and website fixtures passed.

Zero-warning lint, typecheck, 116 Vitest cases, production build and 16 Playwright cases passed. Compiled local Auth and onboarding browser flows passed. Fixed the anonymous axe context and template selector, then reran the full Auth harness with a dedicated server after an interrupted run. Both themes passed overflow and axe checks at 320 and 1280 pixels. Reviewed desktop captures with synthetic media. Verified invalid image rejection, successful upload, private draft, no-store publication, anonymous submission, owner inbox and 404 after unpublish. Demo build manifest contained only root and framework internals. Cleanup left zero Auth users, tenants, sites, versions and enquiries.

No hosted database, push, deployment or CI. Physical devices, actual YouTube playback, real photography, pilot acceptance, media scanning and production load remain unverified. V1 stores bounded derivatives in snapshots and supports one extra gallery photo. Review SECURITY.md before enabling real data. Phase 11 awaits approval.

## Phase 11 verification

Baseline f6a34d8 with local 06–10 retained. Rechecked website regression and 11 migrations. Applied 20261221001200 on loopback, now 12 migrations and 43 RLS tables. Owner-issued numbered invitations replaced fixture-only profile linking. Verified Starter denial, Professional link, reissue, stale record, wrong host and branch, archive, inactive grant and expiry. Growth tests used two verified member identities, separate receipts and visits, refunded amounts and account switching. Local member OTP created no owner setup. Identity, onboarding, members, contracts, finance, attendance, reports and website regressions passed. Cleanup left zero users, tenants and visits.

The first light theme axe run caught inherited dark navigation background. Fixed the canvas and reran all four screens at 320px light and 420px dark. No overflow or tested axe failures. See TESTING.md for synthetic captures. Checked scoped worker, manifest icons, empty Cache Storage, offline hiding, denied camera and visible manual desk fallback. The default headless browser lacked physical webcam support. With device consent, installed Chrome received 28 live USB webcam frames, stopped the track and retained no imagery. A separate synthetic camera stream carrying an actual rotating desk code completed member check-in with the local server. Physical phone installation and optical desk-to-phone scanning remain unverified.

Zero-warning lint, strict typecheck, 131 unit tests, 18 Playwright cases and optimized application build passed. After an interrupted combined run, isolated demo build passed with root and framework internals only. The existing Vitest config loader warning remains. No hosted changes, push, CI or deployment. Stop before Phase 12.

## Phase 12 verification

Baseline f6a34d8 plus local 06–11 preserved. Applied 20261221001300 locally. 13 migrations and 50 RLS tables. Verified branch isolation, one enquiry per lead, staff assignment, stage restrictions, follow-up closure, stale revisions, private opt-in and opt-out. Website fixture cleanup initially hit the new branch FK. Removed the fixture leads before branch cleanup and reran successfully. Zero Auth users, tenants, leads and jobs remained.

Two concurrent schedulers created one job. A committed renewal while dispatch waited on the member lock cancelled the queued reminder. Tested 7 and 1 day offsets, changed expiry, opt-out after claim, timeout and abandoned lease quarantine. A simulated 429 followed by retry produced exactly one matching renewal message in local Mailpit. A simulated provider bounce blocked the next offset. See DEPLOYMENT.md for recovery. No remote Resend call, real recipient, production cron, hosted database, CI, push or deployment. Actual sender reputation, inbox placement, delayed complaints and production-scale throughput are unverified.

Zero-warning lint, strict typecheck, 153 unit tests, 20 Playwright cases and optimized application build passed. Compiled Auth, QR, member preference, lead assignment and history flows passed. Axe and width checks passed for leads at 320 and 1280px and member screens at 320 and 420px. Identity, onboarding, directory, contract, finance, attendance, reports, website and portal regressions passed. Isolated demo included only the sample route and framework internals. Existing Vitest loader warning persists. Stop before Phase 13.

## Phase 13 · Local implementation, sandbox pending

Verified f6a34d8, 153 baseline tests and 13 installed migrations with 50 RLS tables before work. Preserved uncommitted 06–12. Applied 20261221001400 and its local refinements, now 14 migrations and 56 RLS tables. Added owner subscription and recovery, test plan mappings, hosted checkout handoff, isolated worker, signed webhook receipts, payment posting, quotas, cancellation and reversal review. No live keys, scheduler, push or deployment.

Passed zero-warning ESLint, strict typecheck, 164 unit tests, 20 Playwright cases, optimized application build and explicit APP_ENV=demo isolation build. Local development settings initially triggered the deployment guard when demo mode was omitted. Explicit demo mode exposed only the sample route and framework internals. Existing Vitest loader warning remains. Fixed the billing cycle browser selector and reran the full compiled Auth flow including subscription at 320 and 1280px with axe. Passed identity SQL, onboarding, members, contracts, finance, attendance, reports, website, portal and engagement including Mailpit. Local billing fixture and signed HTTP delivery passed. Automated test fixtures cleaned up before the separate sandbox checkout run.

Razorpay test authentication succeeded. With explicit approval, created six version 1 plans in the test account and read back each one. Verified monthly and yearly intervals and exact INR paise for Starter, Growth and Professional through the worker preflight, stopping before any subscription claim. Stored mappings and webhook secret in the ignored app environment. Kept test API credentials and the restricted local worker login in a separate ignored environment. Verified database access as gymos_billing. Configured the same merchant ID for the app and worker. Verified the configured ID and test mode in the provider-hosted checkout response. Local signed delivery accepted the matching account and rejected a different signed account. With approval the worker created one Starter monthly test subscription for a synthetic gym. Provider readback matched plan, intent, hosted URL and 60 cycles. The hosted page returned HTTP 200. A second worker pass retained one checkout and zero payments. The synthetic gym and ignored fixture identifiers remain local for follow-up. After owner test checkout, authenticated Razorpay reads showed active status, one paid invoice and a captured INR 49,900 paise payment with matching subscription, invoice and period. The worker activated Starter through the exclusive 21 January 2027 00:00 IST boundary. Reconciliation replay retained one payment and a 100-member quota. No provider webhook reached the local inbox. Subsequent recurring charges, provider webhook delivery, disputes and bank settlement remain unverified. API replies in unit tests are synthetic. No fresh-stack reset, hosted database, CI or Vercel verification this phase. Retain 13/19 complete. Phase 14 has not started.

The first UPI renewal attempt and one manual retry left the test subscription pending. Razorpay reported two attempts, no payment records for the renewal order and zero paid on the new invoice. API reconciliation retained one captured payment and marked access past_due through the original paid boundary. No provider receipt after replay. The monitored retry produced no new request at the tunnel. The public endpoint accepted a locally signed probe. Cause undetermined. Stop retries on this mandate and use a separate approved test card fixture for comparison.

Separate approved Starter card fixture on 21 December 2026. Razorpay reported active, one captured INR 499 card payment and a matching paid invoice. Two reconciliation runs left one invoice, one payment and one paid outbox entry for that gym. Verified a 100-member limit through the exclusive 21 January 2027 00:00 IST boundary. The UPI fixture remained past_due. No provider delivery observed at the tunnel or inbox during this check. Card renewal and webhook delivery remain open.

Card renewal test on 21 December 2026. Dashboard success simulation produced a failed card payment at card_mandate_notification_creation with card_mandate_current_cycle_allowed_debit_exceeds. Provider status pending, one paid cycle and zero paid on the renewal invoice. API reconciliation preserved one payment and the original entitlement deadline and changed the card fixture to past_due. No matching inbound webhook observed. Do not attribute the UPI failure to the card error. Confirm the supported test procedure and delivery history with Razorpay before further retries.

21 December 2026 cancellation and refund follow-up. Both fixtures were pending after failed renewals. Submitted the UPI owner request and called the test cancellation API directly with cancel_at_cycle_end=1 because the original worker skipped pending mandates. The API returned success. Recorded submission through billing_post. Provider readback remained pending with has_scheduled_changes false and no end timestamp. Final cancellation is unconfirmed. The existing paid interval remains available. Updated worker handling for pending mandates and clarified owner copy.

Razorpay processed the full INR 499 card test refund. Verified refunded payment status and one processed refund. The worker recovered the reversal via provider reads without a webhook. Two passes retained one payment, one reversal, one refund outbox entry and restricted review access. The card subscription itself remains pending. No provider receipts arrived. No live transaction. Billing fixture, 166 unit tests, 20 Playwright tests, typecheck, lint and production build passed. ESLint initially scanned generated demo assets, so excluded the out directory alongside .next. Phase 13 remains open.

Staging preparation on a separate branch. Verified restricted project-bound runtime connections and staging-only webhook host selection. Local ESLint, typecheck, 168 unit tests, production application build, 20 Playwright tests and signed webhook HTTP fixture passed. Hosted Supabase and Vercel configuration require authorized sessions in the matching accounts. The local test fixtures have not been copied.

Staging follow-up. GitHub Actions passed on 94069ac. Initial Vercel preview correctly rejected missing staging configuration. Confirmed the previously supplied project was empty before setup. Rehearsed migrations with rollback, then applied all fourteen in a transaction using verified TLS. Verified 56 RLS tables, no anonymous reads, and restricted pooler access for the runtime login. No production or local test data copied. Scoped the Vercel variables to staging previews. Tested the isolated webhook build against hosted staging with synthetic submissions. Tampering returned 400, initial and replayed receipts 204, conflicting digest 409. 169 local unit tests passed. Full Auth preview needs separate project client settings.

Full app preview preparation on staging-app. Supabase Auth settings accepted the publishable key and require email verification. Applied migration 01500 locally and in dedicated staging. Verified 57 RLS tables and denied runtime registry updates. Local preview host SQL fixture, lint, typecheck, 170 unit tests and the full app build with staging settings passed. Staging-app is distinct from the signed webhook branch and production main.

Protected preview 1f218dc passed GitHub Actions and reached Ready after branch configuration and redeploy. Hosted QA with a pre-confirmed disposable owner verified MFA, onboarding, Growth trial, gym login, eight desks, subscription read and logout. Mobile Chromium at 360px verified registration form access, login, MFA and Members. External email delivery, checkout worker and genuine Razorpay renewal webhooks remain unverified. Requested Seoul functions for staging-app to reduce the database round trip. Production and webhook branches remain separate.

Hosted billing follow-up. Verified one hosted Auth confirmation after the email send timestamp. External SMTP and Resend delivery are separate and unverified. Verified six test mappings by provider reads. Restricted staging worker connected through the Seoul pooler. Private worker commit 0acd614 passed manual GitHub Actions run 50786725937 against an empty queue. Fifteen-minute schedule configured. Separate approved Starter probe was cancelled before authorization with zero payments. No cancellation receipt observed on initial checks. Both older mandates still pending. Do not retry them or infer successful renewal from this probe.

21 December 2026, 17:10:56 IST. Razorpay Test Mode retried the first hosted Starter payment events after staging f4bf95a added signed acc_ merchant matching. All three genuine subscription.authenticated, subscription.activated and subscription.charged events were persisted and processed. The worker had already reconciled the initial INR 499 payment. After processing the retry batch the tenant still had exactly one payment and active access until 21 January 2027 00:00 IST exclusive. The webhook branch remains separate from staging-app. A successful subsequent renewal still needs provider evidence. Keep Phase 13 open.

## Phase 14 · Super Admin

Started on clean staging-app 9d3899c with 15 local migrations and 173 passing baseline tests. Applied 01600 locally. Verified 16 recorded migrations and RLS on all 61 gymos tables. Added platform subscription and tenant controls, sales stages, support threads, owner support and platform audit. Reviewed recovery and billing boundaries in SECURITY.md.

Passed ESLint, strict typecheck, 177 unit tests, optimized build and 22 desktop/mobile Playwright cases. Three transactional SQL suites and ten feature scripts passed. The operations fixture verified private member denial, AAL1 denial, live admin revocation, cross-gym ticket isolation, closure, stale revisions, suspension, restoration, audit evidence, sales progression and MRR of 91,558 paise, then zero after cancellation request and past due. Local signed webhook replay, owner and member registration and compiled Auth regressions passed. The authenticated owner opened a ticket, the platform operator answered and the owner saw the reply. Chromium checked 320px light and 1280px dark with axe on owner support and the four platform views.

Local synthetic data only. No hosted migration, physical device test, hosted CI, push, deployment or provider action. The separate Phase 13 renewal remains pending due to the Razorpay billing-cycle debit restriction. No Phase 15 work.

## Phase 15 · Marketing

Started on staging-app 9d3899c with the uncommitted Phase 14 work preserved. Confirmed 177 baseline unit cases and 16 migrations. Added local migration 01700. All 61 gymos tables still have RLS. The www site includes a sample desk, product tour, Performance and Luxury style previews, monthly ROI, monthly and annual plans, FAQ, callback forms, owner trial links and preview policies. No testimonials, client logos or performance claims. See [desktop](evidence/phase-15/home-1280.png) and [mobile](evidence/phase-15/home-320.png).

Verified the three displayed monthly and annual prices and active member caps directly against the local PostgreSQL catalog. The compiled mobile demo form produced one qualified lead with consent and follow-up. Bot input, missing consent, concurrent repeats and throttling were checked. Chromium reported 394,992 subresource transfer bytes on a cold local 360px homepage visit. No physical device or field performance measurement.

Passed lint, typecheck, 180 Vitest cases, optimized build and 26 Playwright cases including both themes, reduced motion, 320px width, axe and owner signup navigation. Fixed a heading-order finding before the final run. Four SQL suites, ten feature scripts, synthetic webhook replay, compiled Auth, Super Admin, owner onboarding and member signup checks passed locally. No provider requests, hosted migrations, hosted CI, push or deployment. Retain draft policy labels pending qualified review. Phase 13 renewal remains open. Phase 16 requires separate approval.

## Phase 16 · Local assurance performed, pilot blocked

Retained all Phase 14 and 15 changes on staging-app 9d3899c. Applied migration 01800 locally. The [review and pilot decision](evidence/phase-16/review.md) records the test matrix, initial CI failure, load wrapper error, successful retests, incident exercise and remaining gates. Lint, typecheck, 180 unit tests, build, 28 Playwright tests, seven SQL suites and ten feature scripts passed locally. No push, hosted migration, deployment, Phase 17 or change to Razorpay integration. Successful provider renewal remains pending.

## Phase 17 · Synthetic rehearsal complete, field pilot on hold

Authorized test data only on staging-app 9d3899c with earlier local work retained. Three disposable trials reconciled nine imports, six synthetic receipts totalling INR 3,000, six visits and three closed support threads. Zero gyms retained. Added three import files, staff exercises, readiness, daily close and feedback templates. See [pilot report](evidence/phase-17/report.md).

Passed lint, strict typecheck, 183 Vitest cases, 28 Playwright cases, compiled local onboarding and Auth flows and the isolated restore regression. Reused the Phase 16 app build because only tests, scripts and documentation changed. No real onboarding, live money movement, hosted migration, provider action, push, deployment or Phase 18. The real-data gate and Phase 13 renewal hold remain open.

### 2026-12-21 · Local UI review

[Three synthetic gyms](LOCAL_DEMO.md) with 150 members, 150 payments, 12 expenses and 1,449 attendance records. Corrected misleading onboarding labels and added owner and desk navigation. [Mobile workspace](evidence/local-demo/forge-login-320.png) and [desktop reports](evidence/local-demo/forge-reports-1280.png).

42 signed-in viewport checks passed across 21 views. Lint, typecheck, production build, 183 unit tests, 28 Playwright tests and local authentication integration passed. Phase 13 renewal remains pending. Phase 16 real-data hold remains. No live pilot or Phase 18.

## V1 desk follow-up · local only

Added overview from branch reports, manager roster and owner staff controls, gym display name and branch address with conflict checks. Lint and production build including TypeScript passed. Migration 01900 has not been applied. Sandbox loopback initialization blocked unit, Playwright and isolated SQL runs. Real-data pilot and launch remain on hold. No hosted changes.
## V1 follow-up · 21 December 2026

Local edits include an optional inclusive tax snapshot (02000), internal ledger disclosure, support requests for export and closure, stricter mail worker staging boundaries and checked billing sync acknowledgements. Added aggregate diagnostics, CI database rehearsals, synthetic second-cycle and tax tests, and more browser checks.

Lint and production build with TypeScript passed. Unit, Playwright, isolated pilot and restore commands stopped before starting because bwrap could not initialize loopback. No migration applied here. No provider call, message, commit, push or deployment. Real data and release remain on hold. Prior counts predate this work.
## Hosted migration verification · 21 December 2026

Project rvgwcajtzkzjhgdzggum, main. The 01600 through 02000 rehearsal passed its guards and deliberately aborted. Verified rollback to 15 versions and 57 tables. Applied the batch through Supabase MCP and aligned the generated final history entry to 20261221002000. All 20 version and name pairs match the repository. All 61 gymos tables have RLS. Direct anonymous and authenticated table reads were absent. The grants suite passed. Missing MFA was rejected for staff and settings. The MCP user could not switch to gymos_runtime, so runtime integration remains separate. Counts unchanged for tenants, members, session bindings, invoice items, SaaS invoices and SaaS payments. No tax policy activated. No app deploy. Prior session bindings may need sign-in again. Keep the real-data hold.

## 21 December · V1 verification follow-up

Migration 02100 applied locally and on hosted Supabase. Restricted pooler checks passed. The previous local sandbox blocker is resolved. [Test evidence and remaining external dependencies](evidence/v1-followup/report.md) include 187 unit tests, 28 browser cases, ten feature suites, Auth, 48 viewport checks, isolated pilot and recovery. No app or worker release. Keep Phase 13 and the Phase 16 field hold open.

## 22 December 2026 · Phase B local review

[Phase B verification](PHASE_B_VERIFICATION.md) records migration 02200, session and invitation controls, mixed-role MFA, authorization before checkout availability, diagnostics, branch and support regression coverage. Local Auth and Mailpit harnesses passed. 189 unit and 28 browser tests passed, plus the signed-in journeys, 46 cross-gym denials and nine restored SQL suites. Hosted status unchanged by this work. Stop before C.

## 22 December 2026 · Phase C local review

[Phase C verification](PHASE_C_VERIFICATION.md) covers branch hours, trial booking, linked registration, ledger aging, expense settlement and branch close through 02400 on isolated databases. Local checks passed. Business defaults await review. Stop before D. No final UI, push or deployment.

## 22 December 2026 · Hosted migration follow-up

Applied 02200–02400 in one authorized Supabase MCP batch on rvgwcajtzkzjhgdzggum. Grants assertions passed. Aligned generated periods version 20261221212424 to 20261221002400. All 24 version/name pairs match the checkout. All 61 gymos tables retain RLS. Counts unchanged for tenants (2), members (1), invoices (0) and payments (0). Existing session bindings may require sign-in again. No app deployment or Git push. Phase D remains gated.

## 22 December 2026 · Phase D

Phase D backend complete locally through 02500. Hosted remains at 02400. Reviewed 35–39. All nine SQL suites, trainer and core regressions, Auth, 220 unit tests, 28 browser tests, lint, typecheck and build passed. Phase E awaits explicit approval. [Rules and evidence](PHASE_D_VERIFICATION.md).

## 22 December 2026 · D hosted and E started

Verified 02500 on hosted Supabase with 25 matching migration names and versions, 67 RLS tables and unchanged gym counts. [Phase E initial evidence](PHASE_E_VERIFICATION.md) covers local 02600, onboarding, website and subscription tests, and read-only provider reconciliation. A second provider-paid period is still missing. No push or deployment.

## 22 December 2026 · Hosted 02600

All 26 migrations match hosted Supabase. [Verification](PHASE_E_VERIFICATION.md) includes grants and RLS checks. Phase E remains in progress.

## 22 December 2026 · Phase E catalog and conversion

Phase E local backend implemented through 02700. Hosted stays at 02600. Catalog, plan changes, grace and attribution passed local checks. Ten SQL suites, five Python regressions, authenticated commercial flow, synthetic webhook, 231 unit tests, 28 browser tests, lint, typecheck and build passed. Test provider renewal evidence remains open. No Phase F. [Contracts and evidence](PHASE_E_VERIFICATION.md).

## 22 December 2026 · Phase E hosted follow-up

Hosted 02800 verified, 28 of 28 migration pairs match. Catalog and conversion plus contiguous renewal checks applied. Local worker ordering fix tested. [Evidence and hold](PHASE_E_VERIFICATION.md) records the two test mandate failures. Genuine second-payment proof and staging reconciliation remain outstanding. No Phase F or app deployment.

## Phase F · 22 December 2026

[Automation evidence and remaining operational checks](PHASE_F_VERIFICATION.md). Hosted migration 20261222040351 verified. Local worker, monitoring, replay and restore checks passed. External delivery, schedule, settlement and Phase E second payment evidence remain open. Hold G.

## Phase G · 22 December 2026

[Dashboard contracts and verification](PHASE_G_VERIFICATION.md) implemented locally. Local and staging migrations aligned through 20261222045503. Six private views passed authenticated local checks alongside public site and onboarding regression tests. Keep E renewal and F external evidence open. Hold H.

## Phase H · 22 December 2026

[Local verification and evidence](PHASE_H_VERIFICATION.md) completed on the working tree through 20261222045503. Both linked journeys, 243 unit tests, 28 browser cases, the authenticated regression, 11 restored SQL suites and the 900-second database workload passed. The report records the pgbench summary discrepancy and open provider and hosted evidence. Hold Phase I.

## Phase I · 22 December 2026

[Release review](PHASE_I_VERIFICATION.md) and [16 controls](BACKEND_RELEASE_CHECKLIST.md) reviewed against the Phase H manifest. Four verified within scope, ten partial, two blocked. Hold release and final UI approval pending external evidence and recorded decisions.

### Razorpay follow-up 2026-12-22
GET-only Test inventory showed four pending subscriptions, one cancelled, three eligible periods, zero contiguous pairs and three failed attempts with card_mandate_current_cycle_allowed_debit_exceeds. Provider charge_at values fall on 22 January 2027 IST (three) and 23 January IST (one). These timestamps do not guarantee collection. Python evidence regression and 17 billing tests passed. No retries or hosted changes.

### 2026-12-22 isolated Live pilot
Approved standalone gymos-live-pilot deployment on Vercel. Live plan plan_UF0lu7gOSCccB6 and subscription sub_UF0mBHzcJoWKKp created for INR 1 weekly, two cycles, no notification. Checkout expires 23 Dec 2026 13:03 IST if unused. Provider reported created and zero payments. Webhook UF0o5JOLxWMknF active with seven subscription events. Initial deployment had an unsupported Blob import, fixed on redeploy. One transient 500 during probes, then invalid signature 401, unrelated signed payload 204, signed pilot probe and replay 204. No genuine charge event yet. Main app unchanged.

### 2026-12-22 first Live payment verified
Provider confirmed active card subscription, one of two payments, INR 1 captured without refund and linked paid invoice. Private receipts confirmed authenticated, activated and charged for the matching period. Next charge scheduled 29 December 2026 00:00 IST. Renewal and main ledger reconciliation remain open.

### Staging email sender
Local renewal payload uses GYMOS display name. Engagement and worker guards passed 25 tests. External delivery, Mailpit rerun and scheduled execution remain open.

### 2026-12-22 controlled mail test
One labeled reminder sent via deliver to the approved inbox. Resend accepted (HTTP 200). Status GET returned 401 restricted_api_key. Do not resend. Recipient screenshot confirms Gmail Inbox delivery at 14:46 IST from GYMOS with TLS. Address status polling before scheduling. No queue or timer exercised.

### Automatic email E1 · local foundation
Added isolated staging configuration and [recipient rules](EMAIL_FOUNDATION.md). 259 unit tests passed including 16 new cases. Typecheck, changed-file lint and production build passed. Full lint reported five pre-existing errors in pilot/razorpay/api/razorpay.js. No hosted changes, sends, browser or database runs. Provider rotation and scope confirmation require account administration. Scheduler remains disabled. Hold E2.

### E2 · operational email outbox
Local migration 20261222050000 tested on disposable PostgreSQL 17 with 31 migrations and 71 RLS tables. Restore and 12 SQL suites passed including all eight triggers. 16 clients executed 192 transactions with zero failures, 160 distinct leases for 160 jobs. 271 unit tests, typecheck, targeted worker/test lint, build and static scan passed. SQL and transport tested separately. No browser or live delivery run. Full lint retains the prior unrelated pilot finding. No hosted changes. Key rotation remains open.

### E3 · local template verification
32 migrations and 72 RLS tables in disposable PostgreSQL. Restore and all 12 SQL suites passed. 286 unit tests passed. Typecheck, changed-file lint, Next build and asset scan passed. Chromium checked 10 variants at 320, 390 and 900 pixels in light and dark modes. No external email, hosted migration or deployment. No live inbox or Mailpit verification of E3. Existing unrelated pilot lint issues excluded.

### E4 · local signed receipt verification
33 migrations and 73 RLS tables verified on disposable PostgreSQL. 12 SQL suites passed after restore, plus both lifecycle journeys. 301 unit tests passed including 15 signature, routing and failure tests. Deno check and signed synthetic request with stub storage passed (204). Changed-file lint, typecheck, build and static scan passed. Full lint has a prior unrelated pilot finding. No Mailpit rerun, hosted migration, endpoint registration, external send or provider callback. Keep scheduler disabled.

### 2026-12-23 · E5 local verification
34 migrations and 75 RLS tables in isolated PostgreSQL. Backup/restore and all 13 SQL suites passed. An earlier slow candidate scan was stopped and replaced with consent-first selection. Both lifecycle journeys passed. 313 unit tests, targeted lint, typecheck, Deno check and authentication/template smoke, 72 Chromium layout checks, production build and static scan passed. Prior unrelated pilot lint findings remain outside the targeted run.

The network-isolated cron harness used real pg_cron and pg_net with a dummy Vault value. Verified five-minute registration, transactional rollback, coalescing, removal and one accelerated one-second SQL tick. Dispatch used injected transport separately. No live Resend request, hosted changes or end-to-end scheduled inbox proof. Hold E6.

### E6 · Email preferences and dashboards · 23 December 2026
Member renewal and dues choices, owner trial consent, verified Reply-To selection and scoped delivery history added. Platform Email shows aggregate queue, usage, failures and scheduler state. Migration 35 tested in disposable PostgreSQL. Existing 75 RLS tables verified. Restore and 14 database suites passed, including dual-tenant owner separation, branch revocation, suppression, queued cancellation and mailbox changes.

315 unit tests, typecheck, changed-file lint, production build, asset scan and 72 email layout checks passed. Chromium with mocked API responses passed 18 overflow and automated accessibility checks across member, owner and platform at 320, 390 and 1024 pixels in light and dark themes. Full lint still reports five existing errors in pilot/razorpay/api/razorpay.js. No hosted verification or end-to-end live Auth delivery test in E6.

Hosted migration 30 remains the last reported checkpoint. Migrations 31–35 are local only. Key rotation, hosted webhook and scheduler activation are pending. No billing action. Phase I remains NO-GO. E7 has not started.

### E7 and E8 · 23 December 2026
Staging and local Supabase migrated from 30 to 37. All file versions and names aligned with staging, including Supabase-assigned timestamps for the seven new migrations. Staging has 77 of 77 tables protected by RLS. Verified restricted runtime and worker access. Both Edge Functions deployed to staging v1, missing configuration returns 503. No hosted email claims, scheduler completion or provider receipts observed. Staging caps remain zero. No cron activation, paid service, billing action, app deployment or push.

Full lint, typecheck, 315 unit tests, production build, static scan, 28 Playwright tests, 72 email layouts and 18 mocked responsive accessibility cases passed. The pilot webhook lint fix declares existing globals and drops an unused catch binding. No payment behavior changed. Local Auth passed member and owner opt-in and withdrawal, session binding, manager denial, platform aggregation, MFA and 67 foreign branch denials. Local Mailpit renewal, retry and bounce passed. Disposable restore passed 15 SQL suites. Pilot simulation, both lifecycle journeys, accelerated isolated Cron and 60-second workload passed. The load run covered 2,426 reads and 645 visits with no failed transactions. A separate 16-client run made 192 claims against a limit of 160. Exactly 160 reservations committed and 32 jobs remained queued. Final migration coverage includes repeatable-read denial.

E8 release assessment remains NO-GO. See EMAIL_FOUNDATION.md for remaining gates. Supabase CLI lacks a login for managing hosted secrets. External key rotation, verified free capacity, signed webhook delivery, live scheduling, alert receipt and recovery are unconfirmed. Staging advisors flagged leaked password protection disabled and a duplicate invoice index. No unrelated schema or Auth policy changes were made.

### E8 staging credential follow-up · 23 December
Supabase CLI login verified. Set eight staging Edge secrets and verified their digests. Verified the scheduler token matches the Vault entry without logging it. Tested TLS and distinct role privileges against the staging transaction pooler from Node. The public Supabase Root 2021 CA is included in the shared mail TLS module. Both functions now report ACTIVE version 3. Unsigned requests returned 503 with private Resend configuration absent. Full lint, typecheck, 315 tests and static scan passed. No email sent. No scheduled jobs enabled. Both activation flags remain off. Outstanding items are key rotation, webhook secret, allowlist, reviewed shared capacity and hosted delivery and recovery evidence.

### E8 · One-time staging delivery · 23 December 2026
One authorized Gmail test used an isolated staging support event and a temporary authenticated sender with a fixed recipient hash, job and tenant check. The mail role claimed and prepared one job. Resend accepted the test message over HTTP 200. The deployed resend-events function recorded an applied delivered event for that provider ID at 03:28:28 IST. One attempt and one reservation. No inbox placement or scheduled execution inferred. The dedicated tenant is inactive, the temporary sender was removed and the budget is paused. Scheduled delivery, recovery and external alerts remain open.

### E8 · Inbox confirmation and scheduler verification
User confirmed Gmail receipt. Migration 38 applied locally and on staging. The linked staging database reported 38 migrations and the new function before a redundant local Docker image pull was stopped. Installed pg_cron and pg_net. Applied single-use scheduler authentication before any staging wake-up. Verified one manual wake-up and two accelerated Cron requests with HTTP 204 responses and an updated worker heartbeat. Temporary jobs removed. Only the five-minute staging mail schedule remains. The reviewed budget stays paused at zero, with the original single reservation, job and receipt unchanged. No second email sent. A scheduled send requires separate recipient authorization and reviewed capacity.

316 unit tests, 15 restored database suites, local Cron simulation, lint, typecheck, production build and static scan passed. Release remains NO-GO pending an actual scheduled delivery, recovery and external incident evidence.

### E8 · Regular scheduled delivery · 23 December 2026
A single isolated staging support event was queued at 08:22:15 IST. The immediate wake-up completed at 08:22:16 while paused, leaving it queued at attempt zero. A four-minute review window allowed exactly one additional reservation. Normal five-minute Cron ran at 08:25:00, the worker completed at 08:25:03 and the matching signed delivered receipt was applied at 08:25:06. One attempt. The database was paused again and the test tenant deactivated. A follow-up authenticated wake-up returned 204 with zero queued jobs and one attempt on this job. No duplicate observed. This proves catch-up after a paused wake-up. It does not simulate a provider outage or an actual Cron failure. The recipient confirmed the earlier manual test only.

316 unit tests, 15 restored database suites, accelerated Cron, lint, typecheck, build, static scan and 28 browser tests passed. The new CI loopback HTTPS test verified alert rejection, retry and recovery. No external operator destination was configured. No payment or production actions. Release remains NO-GO.

### 23 December 2026 · E8 audit at 08:51 IST
Read-only [staging checks](EMAIL_FOUNDATION.md) confirm mail activity and missing monitor, billing and settlement heartbeats. [Phase I](BACKEND_RELEASE_CHECKLIST.md) remains NO-GO. Local lint, typecheck, build, static scan, 316 unit tests, 15 restored DB suites, accelerated Cron and concurrency checks passed (160 unique claims, 32 deferred). Loopback HTTPS now rejects the first recovery attempt as well as the first open attempt and checks stable keys on both retries. The earlier 28 browser results were not rerun. No hosted changes, charge retry or external message.

### 23 December · Telegram monitor
Added private Marathi open and recovery messages, a local pairing helper and CI pairing checks. 320 unit tests, typecheck, lint, production build, static scan, HTTPS loopback retry and offline pairing checks passed. Invalid token input failed without creating a credentials file. Telegram responses were simulated. No live pairing, monitor activation or external delivery. E8 remains partial and Phase I remains NO-GO.

### Telegram follow-up · 23 December 2026
Private challenge matched. In a disposable PostgreSQL cluster with all migrations, missing heartbeats opened incident 1. Telegram accepted the labelled test open at 09:48:30 IST and recovery at 09:48:33 IST for the paired private chat. Each monitor acknowledgement cleared the pending notice. Final check found one closed, acknowledged and recovered incident. Fixture heartbeats were confined to the disposable cluster. Credentials saved locally in the ignored mode 0600 pairing file. No hosted incident changes. Human receipt and unattended staging operation remain unconfirmed.

### Operator confirmation · 23 December 2026, 09:50 IST
The operator confirmed receipt of both Telegram test messages. This closes the external delivery and recovery receipt check for the isolated incident. The read-only staging recheck found no active monitor Cron entry and no monitor heartbeat. Local systemd monitor timer inactive. Mail Cron had 12 successful runs in the preceding hour. Sending remained paused. Nine overdue billing items, one webhook under review and missing billing and settlement heartbeats remain. A single global incident can stay open across subsequent mail failures while these issues persist. No hosted changes or charge retries.

### Automatic monitoring deployed · 23 December 2026, 09:57 IST
Staging ops-monitor v1 ACTIVE. Unsigned POST returned 401. Signed request 81 returned 204. Monitor heartbeat at 09:54:44 and Telegram acknowledgement at 09:54:45 for one real global incident. The ordinary five-minute Cron job first ran at 09:57:00 and the worker recorded completion at 09:57:01. Same acknowledgement, zero pending alerts and no outstanding tickets. No mail incident. Mail heartbeat at 09:55:03. Budget paused. Twelve findings comprise nine overdue billing outbox items, one webhook under review and missing billing and settlement heartbeats. No charge or queue replay. Hosted global recovery awaits real resolution. Human receipt confirmed earlier for isolated alerts only.

322 unit tests, 15 restored database suites, independent mail recovery and retry, accelerated Cron, loopback HTTPS, offline pairing, typecheck, lint, build and static scan passed. Browser tests were not rerun. Only the staging monitoring infrastructure was deployed. No push, production deployment or paid service. [Review and stop procedures](PHASE_F_VERIFICATION.md).

### 23 December · Operator notification language
Chat with the owner in Marathi. Keep application copy, email and Telegram alerts in English. Updated both Telegram transitions and channel labels on staging. 322 tests, typecheck and lint passed. No new test message or budget change.

### 23 December · Staging email allocation
Owner approved limits of 90 attempts per rolling 24 hours and 2,700 per rolling 744 hours. Saved both on staging. Two reservations in each window, two delivered records and no queued work. Sender and single recipient secret digests matched the approved sender and delivered inbox. Review timestamps remain null pending provider-wide usage evidence. Verified paused status and mail_slot() false. No email sent during the change.

### Staging activation · 23 December 2026, 10:31 IST
Enabled the approved 90 and 2,700 rolling attempt limits until 24 December 2026 at 10:31:20 IST. The owner estimated about 2,990 monthly sends remaining. Provider balances were not independently verified. The single approved recipient and sender digests matched. No queued or in-flight work, two prior deliveries, healthy mail heartbeat. Verified ready and mail_slot() true with unchanged reservation counts. No automatic extension. Production remains NO-GO.

### 23 December 2026 · 10:37 IST billing checkpoint
[Staging billing investigation](PHASE_F_VERIFICATION.md) matched nine outbox entries and verified two Test captures. Scheduled issues fell from 12 to 2 at this snapshot. The one-time billing heartbeat expires after 15 minutes. Unmapped cancellation remains quarantined and the provider report lacked both captures. No charge, webhook replay, settlement acknowledgement or global recovery. Monitoring is active. Recurring provider reconciliation remains outstanding. Added a read-only monthly report checker, CI fixtures and expanded diagnostic SQL. Local billing, renewal evidence, settlement fixtures, lint and diff checks passed. No UI changes.

### 23 December 2026 · 10:55 IST Test verifier
Deployed verify-billing v2 on staging only. Both schedules active. Unsigned POST returned 401. Ordinary billing Cron started 10:55:00 IST, finished 10:55:05 with HTTP 204 and zero discrepancies. Signed settlement checks at 10:51 and 10:53 IST both completed with two missing matches. Daily activation verified, first ordinary 06:00 IST run still pending. The existing global incident remains open for settlement and the unmatched cancelled webhook. No recovery claimed. No retry, provider mutation, ledger, entitlement, webhook, budget or Live pilot change.

Hosted grants denied the verification login payment writes, billing_work and Vault reads. Application runtime could not take a ticket. 328 unit tests, 15 restored suites, isolated Cron tests, typecheck, lint, production build, static scan and diff checks passed. No UI changes or new browser run. See [scope and stop instructions](PHASE_F_VERIFICATION.md).

### 23 December · Probe disposition and isolated pilot
[Cancellation investigation](PHASE_F_VERIFICATION.md) identified the separate pre-authorization Starter probe and resolved one receipt with zero retries. Rechecked the December Test recon report, 14 rows and two staging captures absent. The [pilot checker](PAYMENTS.md) read one captured ₹1 charged receipt, no contiguous pair and zero adverse events. Local verification scheduled for 29 December 2026 at 09:00 IST, subject to computer and Vercel access. No changes to Live, provider configuration, entitlements or release status. Offline receipt checks and lint passed.

At 11:00 IST the scheduled billing check returned 503 unavailable, with no recorded root cause. A fresh read-only signed wake at 11:02:29 returned 204 with zero discrepancies. Monitor refresh at 11:03:06 confirmed one unhealthy task (settlement), zero webhook reviews, no outbox backlog and one open global incident. No recovery notification due. 328 unit tests and offline settlement checks passed.

### 23 December · Phase I non-Razorpay refresh
[Ten-control evidence and outstanding decisions](PHASE_I_REFRESH.md). 328 unit tests, 28 browser cases, 15 restored database suites and 324 foreign-branch denials passed. Hosted recovery, capacity, security and owner approvals remain open. NO-GO.

### Phase I · Owner review on 23 December 2026
[Approved v1 rules, privacy workflow, recovery objectives and new evidence](PHASE_I_DECISIONS.md). Staging candidate only. Hosted recovery, capacity and security clearance remain open. Release NO-GO.

### Phase I · Hosted member and recovery evidence
[Hosted session, password screening and encrypted recovery](PHASE_I_HOSTED.md). [UI work queue by role](UI_HANDOFF.md). 331 local unit tests and 28 browser cases passed. Production remains NO-GO.

### SA-2 · 24 December 2026 · Management shell ready for review
[Implementation, component inventory and evidence](SA2.md) · [Application and Concept D comparison](evidence/sa2/index.html). Local build, lint, typecheck, 335 unit tests, 28 browser cases, 12 authenticated Chromium layouts, MFA and support round trip, 324 cross-branch denials and 15 restored database suites passed. Preserved backend contracts and preview assets. SA-3 requires review and approval. No push, deployment or change to the production NO-GO.

### SA-3 · 24 December 2026 · Overview ready for review

[Report and contract map](SA3.md) · [Comparison gallery](evidence/sa3/index.html) · [Review ZIP](../design/sa3/GYMOS-SA3-review.zip). SA-2 visually approved. Local lint, type checking, production build, 341 unit tests, 28 Playwright tests, 12 authenticated theme and viewport combinations, 15 restored SQL suites and the MFA harness with 324 cross-branch denials passed. No deployment. Phase I production hold, Razorpay and Supabase Free deferrals remain. Stop before SA-4.

### SA-4 · 24 December 2026 · Gym Management ready for review

[Backend map and verification](SA4.md) · [48 application screenshots](evidence/sa4/index.html) · [Review archive](../design/sa4/GYMOS-SA4-review.zip). The P0 directory and detail migration was applied locally. The existing status writer remains authoritative. Local checks passed for lint, types, production build, 353 unit cases, 28 Playwright cases, 16 restored database suites, empty and single gym databases, 12 directory and detail layouts, 324 foreign-branch denials, live admin revocation and unchanged billing during suspension. The 23 temporary gym records were removed. No hosted migration, push or deployment. Stop before SA-5. Production remains NO-GO.

### 24 December 2026 · SA-5 local review
Subscriptions and pricing ready for review. Local read extension only. Lint, type checking, production build, 370 unit tests, 28 browser tests, 18 database suites, 24 pricing layout checks and full authenticated regression passed. Hosted changes and provider checks remain deferred. SA-6 awaits approval.

[Report](SA5.md) · [Gallery](evidence/sa5/index.html) · [ZIP](../design/sa5/GYMOS-SA5-review.zip)

## SA-6 · Sales and demos

[Local verification](SA6.md) passed for the approved read migration, queue filters, trial linking and attribution safeguards. Build, lint, typecheck, 371 unit tests, 28 browser tests, 19 restored database suites, authenticated Sales and full regression passed. No push or deployment. SA-7 awaits approval.

## SA-7 · Support inbox

[Local review](SA7.md) ready. Existing API only. Lint, typecheck, build, 374 unit cases, 28 browser cases, 19 restored SQL suites, 24 layout and theme checks plus closure confirmation and full authenticated regression passed. SA-8 awaits approval.

## SA-8 · Monitoring and account

[Review and evidence](SA8.md). Build, typecheck, lint, 374 unit tests, 28 browser tests, 20 database suites, 36 authenticated layout and theme checks plus sign-out confirmation and full regression passed. No deployment. SA-9 awaits approval.

## SA-9 · History and search

[Local review](SA9.md) ready. Approved platform_records migration applied locally only. 375 unit tests, 28 browser tests, 21 restored SQL suites, 30 authenticated layout scans, build, lint, typecheck and full local auth regression passed. No push or deployment. SA-10 pending approval.

## SA-10 · 25 December 2026
[Super Admin verification](SA10.md) is ready for local review. Approved trial-link migration applied locally, stale writes denied and sales date handling corrected. 375 unit tests, 28 browser tests and 22 restored SQL suites, 324 foreign-branch denials, isolated price publication, 4,500 workload transactions and 224 gallery images. Production NO-GO. No deployment, push or next role.

## GymCrest · 2026-12-26
Local rebrand passed lint, typecheck, build, 375 unit tests and 12 desktop/mobile home and marketing checks. Authenticated dashboards and hosted emails were not verified live. No deployment.

[GymCrest owner concept review](ENTERPRISE_EXPERIENCE.md) · 30 local viewport and theme checks. Await direction selection. Device benchmarks pending.

### 26 December 2026 · Owner layout approved
Option A (Today) selected. [Selected preview](../design/owner/Today.html). Keep daily metrics first, weekly trend and follow-up visible, with follow-up before trend on phones. Primary device unspecified. UX-2 design system next. No production change.

### 26 December 2026 · UX-2
[Owner design system](OWNER_UX2.md) and [offline examples](../design/owner/System.html) ready for review. Five widths in both themes and four automated accessibility scans passed. No production edits. Hardware benchmarks pending. Next approval covers UX-3 motion and focus rules.

### 26 December 2026 · UX-3
[Owner motion and focus](OWNER_UX3.md) and [offline study](../design/owner/Motion.html) ready for review. Keyboard, interruption and reduced motion checks passed at five widths. Device benchmarks pending. UX-4 rendering and data planning awaits approval.

### 26 December 2026 · UX-4
[Owner rendering and data plan](OWNER_UX4.md) ready. Existing local build measured at 349,560 gzip bytes across 13 desk JS chunks. No runtime benchmarks or production changes. UX-5 isolated synthetic prototype awaits approval.

### 26 December 2026 · UX-5
[Isolated owner prototype](../design/owner/Owner.html) ready. [Review steps and results](OWNER_UX5.md). All 1,000 synthetic members checked across 40 pages. Production untouched. UX-6 benchmarks await approval.

### 26 December 2026 · UX-6
[Owner lab results](OWNER_UX6.md) ready. 40 completed loads and 60 automated accessibility scans. Paint reporting retries, initial chart reflow and physical-device gaps documented. GO-0 owner audit awaits approval.

### 26 December 2026 · GO-0
[Owner audit and proposed delivery order](GO0.md) ready for review. Local owner reads on 13 routes, 375 unit tests, six rollback SQL suites and ten fixture scripts passed. Outstanding browser write, mixed-grant and migration-history checks remain. GO-1 branch context and navigation await approval.

### 26 December 2026 · GO-1
[Owner shell and branch verification](GO1.md) ready for local review. Mixed roles, removed grants, restricted subscription export, logout, full local Auth, 379 unit and 28 browser tests passed. No deployment. GO-2 awaits approval.

### 26 December 2026 · GO-2

[Live owner Today](GO2.md) verified locally with Supabase, five owner stages and regression checks. No provider work or deployment. GO-3 awaits approval.

### 26 December 2026 · GO-3

[Owner directory, details and transfers](GO3.md) verified locally. Local read-only migration, six authenticated owner stages, 380 unit cases and 28 browser cases passed. GO-4 awaits approval.

### 26 December 2026 · GO-4

[Memberships and attendance](GO4.md) verified locally with seven owner stages, Auth and database regression checks. No schema change or deployment. Stopped after GO-4.

### 26 December 2026 · GO-5

[Manual finance and reconciliation](GO5.md) verified locally. Eight owner stages, full Auth and ledger regressions passed. Expense controls cover the latest 25 entries. No provider actions, migration or deployment. Stopped after GO-5.

### 26 December 2026 · GO-6

[Staff, settings, hours and trainer assignments](GO6.md) verified locally. Nine owner stages and Auth passed. Concurrent display-name edits from different branches remain a shared-name limitation. Stopped before GO-7.

### GO-7 · 26 December 2026

[Website publishing, CRM, trial booking, registration and email consent](GO7.md) verified locally. No migration or deployment. The GO-6 shared gym name limitation remains. Stopped before GO-8.

### GO-8 · 27 December 2026

[Owner setup, recovery, subscription and support](GO8.md) verified locally. Backup authenticator and expired access passed. Suspension denied host access. No migration, provider changes, push or deployment. Stopped before GO-9.

## GO-9 · 27 December 2026

[Local regression and release decision](GO9.md) · Production NO-GO. Clean isolated replay passed. Resolve session latency at 1,002 members, the cross-branch name overwrite, password recovery and the six-entry ledger gap before release review. Provider work deferred. No push or deployment.

### GO-9 follow-up · 27 December 2026

[Four local findings retested](GO9.md). Stale app saves now conflict across branches. Password recovery with MFA and global logout passed on local Auth. All 30 concurrent-suite navigations at 1,002 members completed. Local ledger reconciled to 44/44. Hosted recovery, device and production load evidence remain open. No new migration, provider billing, push or deployment.

### 27 December 2026 · Production preparation

[Local build and host checks](PRODUCTION_SETUP.md) passed with synthetic configuration. Original Vercel team access, separate Free database capacity and DNS verification remain outstanding. No hosted configuration, migration or release.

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

[Role UI master plan](ROLE_UI_MASTER_PLAN.md) maps 13 workflows for Manager, Reception, Trainer and Member against 9733f5e. Six unit suites passed 68 tests. No new browser or database runs. Proposed next step is RU-1 Manager design review. No application or hosted changes.

### 28 December 2026 · RU-1 Manager design review

[Manager Today preview](../design/manager/Manager.html) uses synthetic branch data. Three branch states, theme switching, renewal detail and horizontal fit checked at 320, 390 and 1440 px with Chromium using node design/manager/check.mjs. No API integration or release. Staff hours and assignment flows remain outside this first-screen preview.

### 28 December 2026 · RU-1 local implementation

[Manager Today](RU1.md) uses the existing dashboard and membership APIs. Manager, mixed-role overview and local Auth browser checks passed. No migration, push or deployment.

## RU-2 Reception · 28 December 2026

[Reception Front desk](RU2.md) passed local search, eligibility, entry, exit, renewal, invoice and receipt checks without Reports. The lost-response test verified one payment after explicit retry. No schema change, push or deployment.

## RU-3 Trainer · 28 December 2026

[Coach workspace](RU3.md) passed local invite acceptance, active roster, workout and nutrition publication, logs, measurements, private notes and stale revision checks. Reassignment denied the former trainer’s open-tab write and cleared the detail. Manager and Reception regressions passed. No migration, push or deployment. RU-4 remains pending.

## RU-4 Member · 28 December 2026

[Member Home and Fitness](RU4.md) passed two-account local verification for membership, receipts, visits, preferences, simulated camera scan, published plans, progress, stale session markers and logout. No migration, push or deployment. RU-5 remains pending.

## RU-5 Joint verification · 28 December 2026

[Combined role verification](RU5.md) passed locally across 20 database identities in two gyms, 324 foreign-branch HTTP denials, mixed grants, elapsed trial and revocation. Owner and Admin regressions passed after the documented reruns. Role UI phases RU-1 through RU-5 are complete locally. No hosted sign-off, migration, push or deployment.

### 28 December 2026 · Local launch audit

[Audit and 43-row review](FINAL_LAUNCH_AUDIT.md) recorded 30 local scenarios, eight partial, two bounded and three deferred. Twenty audit checks passed. Prepare a clean candidate and resolve protected staging Admin access before hosted verification. Production promotion on hold. No release or provider changes.

### 28 December 2026 · Staging readiness

[Local candidate 959418e](STAGING_READINESS.md) passed clean and synthetic preview builds, 397 unit tests and 28 browser cases. Protected Admin alias remains opt-in. No push, deployment or hosted verification.

## 29 December · Navigation and session recovery
Local production build, lint, typecheck, 397 unit tests and 46 Playwright checks passed. The [audit and rerun notes](NAVIGATION_SESSION_AUDIT.md) identify fixture boundaries and remaining real-device checks. No push, deployment or migration.

## 29 December · Owner link latency
The [local comparison](OWNER_NAVIGATION_SPEED.md) measured median click-to-content at 467 ms on a 390 px viewport and 451 ms on desktop under simulated delay. Build, lint, typecheck, 408 unit tests, 46 browser tests and the disposable authenticated Owner run passed. Hosted measurement is pending.

### 29 December 2026 · Audit follow-up on 3f29afa
Closed five local findings in the [role audit](SYSTEM_AUDIT_2026-12-29.md). Checked automatic gym resume and retry after an injected 503, duplicate registration and reload, Manager draft and contact persistence, Reception trial conversion, expired account support, credit without payment and a synthetic profile correction with a single audit entry. Setup button background now switches with the foreground to prevent transient low contrast. See [results and limits](evidence/audit-3f29afa.txt), including failed attempts. No hosted writes or release.

## Owner registration · 29 December 2026
Local Chromium 360 and 1280 px, disposable MFA owner and PostgreSQL passed. Run `python3 scripts/test_auth.py 3498 registration` with local server. API 400 is expected for short phone. [Evidence](evidence/owner-registration-local.txt). Desk 2 steps 1.1–1.7 user-reported, age and lifecycle checks local only.

## Owner E2E steps 2–7 · 29 December 2026
Local build on 3f29afa with existing workspace changes. [Run output](evidence/owner-journey-local.txt). Reproduce against local Supabase and a local Next server using the appropriate port.
- `python3 scripts/test_auth.py 3498 owner-journey` covers BASE plan, cancellation and reassignment, manual ₹600 and ₹399.50 receipts, refund, adjustment, attendance and report totals of ₹899.50 net collections, ₹120 expenses and one check-in.
- `python3 scripts/test_owner_shell.py 3499 operations` covers freeze/resume, pending renewal, expired entry denial, reasoned override, duplicate check-in rejection and QR revocation.
- `python3 scripts/test_owner_shell.py 3501 renewal` uses a separate expired member D130. A ₹500 manual cash receipt restored eligibility. PostgreSQL joined the payment allocation, paid term and completed visit on the new contract.
- Local contracts, finance, attendance and reports Python suites and 62 Vitest cases passed. No hosted verification, external payments or deployment.

## Owner E2E steps 8–13 · 29 December 2026

Local build on 3f29afa with workspace changes, simulated users and local Mailpit. [Run evidence](evidence/owner-8-13-local.txt). No staging or production sign-off.

|Step|Local verification|
|---|---|
|8 Staff|Created and cancelled an invitation. Verified invitation binding, replay rejection, removal of branch access and live revocation. Isolated staff run denied 64 foreign-branch requests per role for Reception and Manager. CSV and XLSX accepted 1,000 records. CSV refused 1,001.|
|9 Trainer|Assigned, replaced and ended assignments. Removing the branch role revoked the remaining assignment. SQL counted three revoked assignments. Separate coach test verified two publications, two entries, one private note and denial after reassignment.|
|10 Leads|Public enquiry with consent, follow-up, trial booking and registration. SQL matched one converted lead to GO701 in the same gym and branch with the expected phone.|
|11 Website|Published snapshot stayed public after a different private draft. Restored version, unpublished and verified branch isolation and stale-write checks.|
|12 Reminders|Owner consent survived reload, unsubscribe and Reply-To removal passed. Verified renewal scheduling, deduplication, retry and simulated bounce with Mailpit. External delivery remains unverified.|
|13 Settings and security|Checked independent branch hours and concurrent gym rename (one success and one conflict). Reset required authenticator, rejected OTP replay and old password, revoked prior session and required MFA on next login. Suspended gym routes and support API returned 404.|

Reproduce with a local server using `python3 scripts/test_owner_shell.py PORT` and separate runs with go7, coach, go9-fixes and go8. Also run scripts/test_{website,engagement,fitness,core_branches}.py and scripts/test_auth.py PORT. Run HTTP suites serially to avoid shared localhost request limits. The isolated staff run used the staff section of test_auth.py with a fresh MFA fixture.

The first combined run missed the oversized-export assertion (original status unavailable). A subsequent run hit HTTP 429 on fitness. Added export status diagnostics. After cooldown the complete serial Auth suite passed, including 324 foreign-branch denials across five roles and export boundaries. No limits changed. Nine targeted Vitest files passed 117 tests. TypeScript and targeted ESLint passed.

## Five role E2E runs · 29 December 2026
[Mobile report](ROLE_E2E_2026-12-29.html) · [Local results](evidence/roles-2026-12-29/results.txt). Existing local build based on 3f29afa with workspace changes. No hosted sign-off. Used disposable accounts, simulated QR camera and local PostgreSQL.

- 408 Vitest tests and 11 transactional SQL suites passed, including two gyms, four branches and 20 identities. The HTTP run verified 324 denials for unrelated branches. Manager hours, assignment and follow-up persisted. Reception registered a trial member and a lost receipt response followed by retry produced exactly one payment.
- Trainer reassignment initially returned 429 under the shared loopback limit. Independent repeat after cooldown verified 403, hidden details and private note isolation. Two Member sessions showed separate fitness plans, receipts and visits. Logout cleared cached data.
- Super Admin MFA, directory, suspension and restoration, sales trial linking, ticket closure, audit paging, mail capacity and sign-out passed. Dashboard figures matched local SQL. Monitor capacity previously included 42 existing local reservations. The revised SQL test moves them outside its time window inside a rolled-back transaction. Before and after the test the counts were 14 daily and 42 monthly, status paused.
- Local reproduction follows RU5.md with test_auth.py PORT ru5, test_owner_shell.py PORT manager, reception, coach and ru5 separately. Also run test_portal.py and test_{monitor,gyms,sales,support,records}.py PORT serially. Report checked with six decoded screenshots at 320, 390 and 1440 px.

## Six-role UI review · 29 December 2026
[Review gallery](GYMCREST_UI_REVIEW.html) · [Checks](evidence/ui-review-2026-12-29.txt). Preserved Owner Option A and Super Admin Concept D. Main review surfaces are Owner Overview, Add member, Manager Today, Reception Front desk, Trainer Coach, Member Home and Super Admin Overview. The gallery embeds local fixture captures at 390 and 1440 px, light and dark. It contains no live sessions.

Aligned desk navigation, improved metric labels and renewal actions, grouped reception and coach tabs, and adapted Member Home to larger screens. The initial member theme transition briefly left low-contrast text on Sign out. Button foreground and background now switch together. Added six registration dialog checks for both themes at 320, 390 and 1440 px. Admin shell and monitor tests used temporary MFA fixtures. Temporary accounts from an interrupted test and a local script naming collision were cleaned up. No permission changes, migration, external messaging, billing or deployment. Physical devices, hosted review and final visual approval remain open.
