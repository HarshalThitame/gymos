# GYMOS Phase A · backend audit

21 December 2026 · 78111f4957dbf422989446b9aca17cc39137fc62 · **Hold backend approval, final UI and real-data pilot.** Retain the existing implementation and close verified gaps in stages. Only documentation changed in the working tree. No hosted queries, integrations, migrations, deployments or provider transactions were initiated against shared environments.

## Decision summary

The modular Next.js App Router application uses trusted host routing, Supabase Auth, server-side Zod validation, a restricted PostgreSQL connection, transaction-local context and SQL business functions. Public web pages use a published projection. Service jobs have separate billing and mail roles. SaaS subscriptions and gym member payments use different ledgers. Public marketing samples, localhost preview and the Vercel demo export are distinct from protected desk data.

[Database catalog](DATABASE_AUDIT.md) covers 21 migrated versions, 61 tables, 63 functions, 221 indexes, 105 FKs, four policies and nine triggers. [Transport inventory](API_INVENTORY.md) covers six route handlers, 26 access actions, their subcommands, module sources, workers and integrations. No Next server action directives identified. Private photos, trainer records and scheduled trials have no equivalent implemented data path in this baseline.

[Traceability matrix](ROLE_FEATURE_MATRIX.md) has 43 scoped checks. One COMPLETE is a deliberately narrow SQL denial assertion. 29 PARTIAL have working components with missing behavior or incomplete end-to-end evidence. Nine MISSING lack an identified dedicated workflow. Two BLOCKED need external verification. Two DEFERRED cover later technology or conditional business scope. Counts are not a completion percentage. Treat the historic Trainer V2 status as superseded for planning. Its implementation remains absent.

## Role readiness

|Role|Observed strengths|Principal gap before approval|
|---|---|---|
|Platform Super Admin|tenant status, sales, support, audit, aggregate MRR query|nonzero MRR reconciliation, catalog control and operator audit coverage|
|Gym Owner|resumable workspace, staff, ledger, reports, website and billing|financial policy, monthly close and hosted renewal|
|Gym Manager|branch operations, reports and website drafts|complete branch matrix and hours capability|
|Receptionist|registration, receipts, attendance and restricted finance|linked booking and conversion, authenticated end-to-end proof|
|Trainer|reserved identity denied today|assignment, authoring, logs, measurements, notes and progress absent|
|Gym Member|self portal, pass, receipts, QR and preferences|two active identities over HTTP, fitness and confidential data|
|Visitor|marketing callbacks, published site and enquiry|publication boundary across caches and trial booking|
|New Gym Owner|slug and activation races tested|disposable real Auth through first payment and interrupted resume|

## Module findings by urgency

- **P0 security and privacy** — [Security report](SECURITY_AUDIT.md). The additional two-gym, four-branch SQL fixture passed for ten identities. Existing tests cover restricted grants, selected revocations and tenant isolation. Comprehensive signed-in operation tests, private-file controls and a full provider session rehearsal remain open. No confirmed critical disclosure in the exercised scope.
- **P0 finance and contracts** — transactional posting, eligibility, shift, cancellation, idempotency, split receipts, refund races and dues have local evidence. Approve unapplied advances, discounts, gym reversals, invoice and GST requirements, closed periods and plan changes. Current daily sales, receipt net and outstanding snapshots have different meanings. [Finance register](BACKEND_GAP_ANALYSIS.md).
- **P0 subscriptions and automation** — signed synthetic webhook, replay, provider simulations and DB reversal passed. Real second period, settlement, grace, outbox disposition, hosted schedule health, email delivery and recovery alerts remain open. The local staging worker copy matches. Remote deployment was not checked.
- **P1 core journey and dashboards** — CRM visit stage lacks a dedicated booking and conversion link. Directory, attendance, reports and website modules have useful local evidence. Daily report range is limited to 92 inclusive dates. Annual and role-specific dashboards need agreed aggregation, error and access contracts after D–F.
- **Pre-UI scope** — D must replace the trainer deny-only baseline with assignment-controlled access. Keep AI and wearables later. PT and commission policy are conditional.

## Current evidence and boundaries

[Verification matrix](TEST_COVERAGE_MATRIX.md) records lint, type generation, typecheck, 187 unit tests, production app build, 28 browser tests, ten integration scripts, clean pilot, eight restored SQL suites and a 60-second 3,048-transaction DB smoke test with no failures. Auth and engagement harnesses require additional isolation. Tests ran on an archive and disposable clusters. No production readiness inference from sample routes, mock provider responses or previous reports.

Source review included the repository instructions and historical plan, product, business model and logic, architecture, ERD, database, design, API, routes, access, security, payments, local demo, testing, deployment, roadmap and progress documents. Existing untracked SQL helpers and architecture HTML were left untouched. The historical provider observations in docs/evidence/v1-followup/report.md were not counted as fresh evidence.

## Recommended decision

Review [B–I roadmap and exact B boundary](BACKEND_COMPLETION_ROADMAP.md) and [release checklist](BACKEND_RELEASE_CHECKLIST.md). Start with permission evidence and verified access defects only after approval. Resolve financial policy before C, the trainer access model before D and independent staging evidence before I. Retain core transaction services. No Phase B implementation authorized or started.
