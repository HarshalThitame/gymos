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
