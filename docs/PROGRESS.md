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
