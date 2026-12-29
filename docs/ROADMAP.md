# V1 roadmap · 00–18

Each section is an independent task brief. Authorize one phase at a time. Dependencies are cumulative. For every exit also meet AGENTS.md, document observed tests and skipped checks in PROGRESS.md, review the diff and stop. A blocked criterion keeps the phase open. Later integration tests complement isolated earlier contracts.

Planning estimate 12–16 weeks. Week 1 planning and interviews, 2–3 foundation, 4–7 operations, 7–10 sites and PWA, 10–12 engagement and billing, 11–13 admin and marketing, 12–15 assurance, 14–16 pilot and release. Windows are estimates. Review gates take precedence.

## Phase 00 — Planning

- Dependencies — none
- Scope and implementation tasks — Write 19 documents, map releases and model relationships.
- Acceptance criteria — Architecture, risks and review decisions traceable.
- Tests — Parse diagrams, check links, entity coverage and arithmetic.
- Definition of done — Reviewed docs checkpoint.

## Phase 01 — Initialization

Local checks passed. Hosted CI remains unobserved. See PROGRESS.md.

- Dependencies — 00
- Scope and implementation tasks — Follow PLANS.md for stable versions, strict Next.js, pnpm, Tailwind, shadcn, local Supabase, env validation, Vitest, Playwright and CI.
- Acceptance criteria — Clean frozen install, lint, typecheck, smoke and production build pass without credentials in Git.
- Tests — Fresh checkout, missing env, local DB reset, CI configuration and secret scan.
- Definition of done — Lockfile and reproducible setup recorded.

## Phase 02 — Design system

Local checks passed. See PROGRESS.md.

- Dependencies — 01
- Scope and implementation tasks — Implement tokens, themes, shell variants, forms, tables and motion primitives.
- Acceptance criteria — Shared responsive states with keyboard access.
- Tests — Visual snapshots, focus, contrast, reduced motion and mobile widths.
- Definition of done — Component examples reviewed in both themes.

## Phase 03 — Auth and RBAC

Local gates passed. See PROGRESS.md and the policy inventory in DATABASE.md.

- Dependencies — 02
- Scope and implementation tasks — Migrate identity, grants and host registry, add login, MFA, invitations, policy helpers and audit.
- Acceptance criteria — Unknown host denied, multi-gym roles isolated, platform has no private access.
- Tests — Two-tenant RLS, forged scope, role revocation, invite replay and MFA recovery.
- Definition of done — Permission evidence and policy inventory recorded.

## Phase 04 — Onboarding

Local gates passed. See PROGRESS.md for evidence.

- Dependencies — 03
- Scope and implementation tasks — Create tenant transaction, first branch, branding, minimal plan catalog, trial grants and resumable checklist.
- Acceptance criteria — One owner and trial per signup, later steps remain gated.
- Tests — Slug races, interrupted signup, grant cap and retry.
- Definition of done — Owner reaches protected shell with trial.

## Phase 05 — Members

Local gates passed. See PROGRESS.md for evidence.

- Dependencies — 04
- Scope and implementation tasks — Add directory CRUD, archive, search, CSV/XLSX preview, import and export.
- Acceptance criteria — Scoped results, cap enforced and invalid batch leaves no rows.
- Tests — Concurrent quota, duplicate phones, formula injection and unauthorized download.
- Definition of done — Round-trip fixture reconciled.

## Phase 06 — Membership engine

Local transition and desk checks passed. See PROGRESS.md.

- Dependencies — 05
- Scope and implementation tasks — Version plans, implement eligibility, renewals, freezes, cancellations and history.
- Acceptance criteria — Deterministic local dates and no unpaid activation without credit.
- Tests — Clock fixtures, concurrent renewals, mocked payment evidence and credit denial.
- Definition of done — Transition table passes before real billing.

## Phase 07 — Finance

Local ledger and authenticated desk checks passed. See PROGRESS.md.

- Dependencies — 06
- Scope and implementation tasks — Issue invoices, allocate manual receipts, authorize credit, post refunds, adjustments and expenses.
- Acceptance criteria — Atomic activation and accurate dues with immutable history.
- Tests — Partial, replay, refund race, rollback and reconciliation.
- Definition of done — Receipt and membership agree after retry.

## Phase 08 — Attendance

Local API, restricted SQL and authenticated desk checks passed. See PROGRESS.md.

- Dependencies — 07
- Scope and implementation tasks — Provision display, token rotation, scan service, manual entry, exit and desk refresh.
- Acceptance criteria — Only valid entries or audited overrides, no duplicate visits.
- Tests — Expired tokens, wrong branch, multiple members, manual race via API.
- Definition of done — Desk and API verified before PWA.

## Phase 09 — Analytics

Local ledger, attendance and report checks passed. See PROGRESS.md.

- Dependencies — 08
- Scope and implementation tasks — Aggregate collections, expenses, renewals and attendance with filters and charts.
- Acceptance criteria — Role-filtered numbers match ledger and local periods.
- Tests — Empty, refunds, midnight, restricted role and query plans.
- Definition of done — Fixture totals signed off.

## Phase 10 — Website builder

Local publishing and rollback checks passed. See PROGRESS.md.

- Dependencies — 09
- Scope and implementation tasks — Create automatic draft, Performance and Luxury templates, editor, media, publish, enquiries and rollback.
- Acceptance criteria — Only published revision visible on correct host.
- Tests — Cache isolation, draft URLs, invalid assets, mobile and rollback.
- Definition of done — Both templates reviewed and recoverable.

## Phase 11 — Member PWA
Local member linking, browser QR and scoped shell checks passed. See PROGRESS.md and TESTING.md. Phase 12 requires approval.

- Dependencies — 10
- Scope and implementation tasks — Link member login, manifest, scoped shell, pass, scan, attendance and receipts.
- Acceptance criteria — Own data only, no offline writes or sensitive cache.
- Tests — Real camera test, denied camera, account switch, QR end to end.
- Definition of done — Mobile evidence and manual fallback recorded.

## Phase 12 — CRM and notifications

Local CRM, consent and controlled renewal delivery checks passed. See PROGRESS.md and DEPLOYMENT.md. Phase 13 authorized.

- Dependencies — 11
- Scope and implementation tasks — Convert enquiries, track follow-ups, preferences, consent, Resend renewal jobs and retries.
- Acceptance criteria — One eligible reminder per offset, no stale sends.
- Tests — Renewal race, opt-out, bounce, timeout and controlled delivery.
- Definition of done — Delivery evidence and queue recovery documented.

## Phase 13 — SaaS subscriptions

Initial hosted payment and signed webhook retries verified. Successful subsequent renewal evidence remains pending due to the provider billing-cycle debit restriction. Phase 14 was separately authorized.

- Dependencies — 12
- Scope and implementation tasks — Extend trial model with monthly and annual Razorpay billing, webhook inbox, reversals, quotas and cancellation.
- Acceptance criteria — Verified payment grants once, restricted tenants retain recovery.
- Tests — Sandbox lifecycle, replay, reordering, downtime and downgrade.
- Definition of done — Reconciliation and provider limitations recorded.

## Phase 14 — Super Admin

Local implementation and regression checks passed. See PROGRESS.md and SECURITY.md for evidence and recovery. Phase 15 was separately authorized.

- Dependencies — 13
- Scope and implementation tasks — Build tenant controls, subscription metrics, sales funnel, support and platform audit.
- Acceptance criteria — MFA admin sees only authorized platform records.
- Tests — Private data denial, suspension, ticket isolation and MRR fixtures.
- Definition of done — Admin audit and recovery reviewed.

## Phase 15 — Marketing
Local implementation, content and catalog checks passed. See PROGRESS.md. Public legal and commercial approval remains outstanding. Stop before Phase 16.

- Dependencies — 14
- Scope and implementation tasks — Build hero, tour, templates, ROI, pricing, proof, demo, trial and legal routes.
- Acceptance criteria — Prices match catalog, qualified leads recorded, no fabricated proof.
- Tests — Calculator fixtures, CTA flows, spam, accessibility and mobile performance.
- Definition of done — Content and pricing reviewed.

## Phase 16 — Security and regression
Local review recorded. **Pilot NO-GO.** See [evidence and outstanding gates](evidence/phase-16/review.md). Do not begin Phase 17.

- Dependencies — 15
- Scope and implementation tasks — Run TESTING.md matrix, load, restore, incident drills and fix findings.
- Acceptance criteria — All real-data prerequisites satisfied, no open Critical or High.
- Tests — Full CI, adversarial policies, financial replay, backup restore and accessibility.
- Definition of done — Evidence and explicit pilot go/no-go recorded.

## Phase 17 — Pilot
Test-data rehearsal passed. [Field pilot remains on hold](evidence/phase-17/report.md). No Phase 18 approval.

- Dependencies — 16
- Scope and implementation tasks — With approval onboard 3–5 consenting gyms, train staff, monitor and triage.
- Acceptance criteria — Each pilot reconciles imports, collections and attendance, feedback tracked.
- Tests — Supervised onboarding, daily reconciliation, support drill and regression.
- Definition of done — Pilot report, blockers resolved and launch recommendation.

## Phase 18 — Commercial launch

- Dependencies — 17
- Scope and implementation tasks — Confirm provider and legal readiness, release with approval, monitor and activate support.
- Acceptance criteria — All 19 checks evidenced, paid journey and recovery operational.
- Tests — Authorized production smoke, first settlement reconciliation and alert checks.
- Definition of done — Release record, owner rota and post-launch review scheduled.

Local Phase 17 [demo review](LOCAL_DEMO.md) completed with synthetic records only. Real-data readiness and live pilot remain open.

Local V1 follow-up added overview, staff roles and basic gym profile settings. Migration 01900 and signed-in workflows require isolated verification before lifting any Phase 16 hold.
The local follow-up includes migrations 01900 and 02000. Do not mark Phases 13 or 16 complete on build success. Recheck isolated CI, hosted recovery, payment, delivery and privacy controls before field onboarding.
Hosted follow-up verified migration history 00100 through 02000 and the grants suite. Runtime integration, provider and pilot gates remain open. Do not rerun the 01500 baseline SQL bundles.

Local regression, isolated recovery and hosted restricted access rechecked through migration 02100. See [follow-up](evidence/v1-followup/report.md). A successful recurring debit, controlled external mail, hosted operational checks and real gym validation remain open.

## Backend-first overlay · Phase B

[Local scope and verification](PHASE_B_VERIFICATION.md) ready for review. The next proposed gate is C, subject to approval and the [financial decision register](BACKEND_GAP_ANALYSIS.md). Retain the historical numbered release holds and the separate [backend release checklist](BACKEND_RELEASE_CHECKLIST.md).

## 22 December 2026 · Phase C local review

[Phase C verification](PHASE_C_VERIFICATION.md) covers branch hours, trial booking, linked registration, ledger aging, expense settlement and branch close through 02400 on isolated databases. Local checks passed. Business defaults await review. Stop before D. No final UI, push or deployment.

## 22 December 2026 · Phase D

Trainer and fitness backend 35–39 implemented locally. Hold E, final UI, push and deployment. [Rules and evidence](PHASE_D_VERIFICATION.md).

## Phase E authorized · 22 December 2026

D hosted verification is complete. E is in progress. See [initial verification and remaining decisions](PHASE_E_VERIFICATION.md). Hold Phase F.

## 22 December 2026 · Phase E catalog and conversion

E implementation is local. Keep the release gate open for genuine second-period payment and staging reconciliation. F remains unstarted. [Contracts and evidence](PHASE_E_VERIFICATION.md).

## Phase E hosted follow-up

Through 02800 verified. Keep E open for [test renewal and reconciliation](PHASE_E_VERIFICATION.md). No Phase F approval.

## Phase F · 22 December 2026

[Automation evidence and remaining operational checks](PHASE_F_VERIFICATION.md). Hosted migration 20261222040351 verified. Local worker, monitoring, replay and restore checks passed. External delivery, schedule, settlement and Phase E second payment evidence remain open. Hold G.

## Phase G · 22 December 2026

[Dashboard contracts and verification](PHASE_G_VERIFICATION.md) implemented locally. Local and staging migrations aligned through 20261222045503. Six private views passed authenticated local checks alongside public site and onboarding regression tests. Keep E renewal and F external evidence open. Hold H.

## Phase H · 22 December 2026

[Local verification and evidence](PHASE_H_VERIFICATION.md) completed on the working tree through 20261222045503. Both linked journeys, 243 unit tests, 28 browser cases, the authenticated regression, 11 restored SQL suites and the 900-second database workload passed. The report records the pgbench summary discrepancy and open provider and hosted evidence. Hold Phase I.

## Phase I · 22 December 2026

[Release review](PHASE_I_VERIFICATION.md) and [16 controls](BACKEND_RELEASE_CHECKLIST.md) reviewed against the Phase H manifest. Four verified within scope, ten partial, two blocked. Hold release and final UI approval pending external evidence and recorded decisions.

### Razorpay renewal hold
Recheck Test after the January charge dates and reconcile a contiguous paid pair against the same hosted agreement before closing the renewal gate.

Live pilot checkout issued. Keep the renewal gate open until two real payments and hosted reconciliation are verified.

Staging renewal mail awaits secure provider configuration, approved recipient and scheduled delivery evidence.

### Automatic email E1
Local guard and permission contract tested. Key rotation and provider scope confirmation pending. E2–E8 remain gated as listed in PLANS.md.

### Email E2
[Operational queue](EMAIL_FOUNDATION.md) verified locally for eight events. E3 templates await approval. Keep delivery disabled.

### Email E3
English templates verified locally. E4 signed delivery receipts await approval. Hold real sends and scheduler activation.

### E4
Local signed receipts verified. Hosted callback, key rotation and staging scheduler proof remain open. E5 requires separate approval.

### Email E5
[Scheduler and timing](EMAIL_FOUNDATION.md) verified locally. Staging activation and actual callback evidence remain open. E6 local results follow.

### Email E6
[Preferences and dashboards](EMAIL_FOUNDATION.md) complete locally. Staging activation is pending. See E7 and E8 below.

### Email E7 and E8
Shared claim limits and monitoring implemented. Staging schema and functions provisioned. Local verification passed. E8 remains blocked on [hosted delivery and recovery evidence](EMAIL_FOUNDATION.md). Phase I remains NO-GO.

### E8 follow-up
Ordinary staging Cron delivery, signed receipt and catch-up after a paused wake-up verified. Sending budget paused. External operator receipt and broader Phase I release gates remain open.

### E8 audit · 23 December
[Sending remains paused](EMAIL_FOUNDATION.md). Verify independent monitoring, operator receipt and recovery, reconcile billing and settlement, then review provider capacity. [Phase I remains NO-GO](BACKEND_RELEASE_CHECKLIST.md).

Telegram transport and private pairing are available locally. [Monitor setup and live evidence](PHASE_F_VERIFICATION.md) remain open.

### Telegram follow-up · 23 December 2026
[Paired private chat and isolated incident test](PROGRESS.md) passed with real Telegram API acceptance for open and recovered. The operator confirmed both messages. Scheduled staging monitoring remains inactive. Phase I remains NO-GO.

### Scheduled monitoring active · 23 December 2026, 09:57 IST
[Staging Cron and operator delivery evidence](PROGRESS.md) supersedes the earlier inactive monitor status. Email monitoring is independent of the open global incident. Twelve billing and settlement findings remain. Real global recovery, capacity review and other release gates remain open. Control 11 partial. Sending paused. Phase I NO-GO.

### Billing follow-up · 23 December
[Outbox verified](PHASE_F_VERIFICATION.md). Recurring billing and settlement checks, cancellation disposition and genuine global recovery are outstanding. No automatic charge retries.

### 23 December · Recurring verification
[Staging Test verifier deployed](PROGRESS.md). Regular billing verification passed. Daily settlement scheduled with two missing matches in signed checks. The cancellation remains quarantined. Global recovery and full reconciliation are outstanding. Phase I remains NO-GO.

### 23 December · Cancellation review closed
[Provider evidence](PHASE_F_VERIFICATION.md) identified the staging probe. Independent settlement evidence and real incident recovery are outstanding. Separate Live pilot second-period verification scheduled for 29 December.

### 23 December · Phase I non-Razorpay refresh
[Ten-control evidence and outstanding decisions](PHASE_I_REFRESH.md). 328 unit tests, 28 browser cases, 15 restored database suites and 324 foreign-branch denials passed. Hosted recovery, capacity, security and owner approvals remain open. NO-GO.

### Phase I · Owner review on 23 December 2026
[Approved v1 rules, privacy workflow, recovery objectives and new evidence](PHASE_I_DECISIONS.md). Staging candidate only. Hosted recovery, capacity and security clearance remain open. Release NO-GO.

### Phase I · Hosted member and recovery evidence
[Hosted session, password screening and encrypted recovery](PHASE_I_HOSTED.md). [UI work queue by role](UI_HANDOFF.md). 331 local unit tests and 28 browser cases passed. Production remains NO-GO.

## Super Admin · 24 December 2026

SA-0 approved. SA-1 explored A/B/C and SA-1.5 selected Concept D. [SA-2 implementation and review](SA2.md) covers the management shell and existing operations only. SA-2 visually approved. [SA-3](SA3.md) connects the platform dashboard and current operations data. SA-3 approved for progression. [SA-4 gym search and detail](SA4.md) is ready for review. Stop before SA-5. SA-5 subscription filters, SA-6 sales queues and trial lookup, and SA-7 ticket filters remain paired with their own UI phases. SA-8 covers platform monitoring and account workflows. SA-9 is for separately approved additions and SA-10 for regression and release evidence. Phase I production NO-GO remains unchanged.

### SA-5 · 24 December 2026

SA-4 approved for progression. [SA-5](SA5.md) adds subscription inspection and versioned price review. The P0 filter read was approved and implemented locally. Stop before SA-6.

SA-5 approved for progression. [SA-6 Sales and demos](SA6.md) locally verified and ready for review. Stop before SA-7.

SA-6 approved for progression. [SA-7 Support inbox](SA7.md) locally verified using existing authorized reads. Stop before SA-8.

SA-7 approved for progression. [SA-8 monitoring and account](SA8.md) locally verified. Stop before separately approved SA-9 additions.

SA-8 approved for progression. [SA-9 History and search](SA9.md) verified locally with approved migration. Stop before SA-10.

### SA-10 · 25 December 2026
SA-9 approved for progression. [Final Super Admin verification](SA10.md) ready for local review. Production NO-GO. Stop here pending separate approval for any further role.

## GymCrest branding
Local UI, icons and email copy updated. Existing gymos hostnames and technical identifiers retained. Hosted rollout pending.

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

### Navigation and session recovery · 29 December
[Local navigation work](NAVIGATION_SESSION_AUDIT.md) covers Admin history, login session recovery, Trainer selection and shared directory filters. Hosted review should repeat the signed-in Back, Forward, reload, account and logout paths on Android before release.

### Desk performance · 29 December
[Owner click-path optimization](OWNER_NAVIGATION_SPEED.md) measured locally. After a staging release, repeat Overview → Members → Attendance on Desk 2 and measure phone load time including Back on the same connection.

### 29 December 2026 · Role audit follow-up
[Local regression evidence](SYSTEM_AUDIT_2026-12-29.md) covers the repaired session tests, Manager and Reception CRM, Owner recovery and credit. Hosted verification still needs an authenticated Desk 2 session, authorized platform figures, a controlled inbox and signup. A genuine sales journey and a verified privacy request need participants. Provider work remains deferred.

- Owner registration regression passed locally. Hosted 18+ and edit/archive/restore verification outstanding.

- Owner steps 2–7 passed on local fixtures. Hosted acceptance remains open. See [evidence](evidence/owner-journey-local.txt).

- Owner steps 8–13 passed locally. [Evidence](evidence/owner-8-13-local.txt). Hosted walkthrough and external reminder delivery remain open.

- Local Manager, Reception, Trainer, Member and Super Admin E2E passed. [Role report](ROLE_E2E_2026-12-29.html). Hosted acceptance and physical device checks remain open.

- Six-role [UI review gallery](GYMCREST_UI_REVIEW.html) available locally. Review covers selected role screens and registration. Hosted and physical-device acceptance are still open.
