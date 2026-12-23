# Gap analysis and retain decisions

References are ROLE_FEATURE_MATRIX.md IDs. A missing standalone workflow can coexist with working primitives. Priority indicates business impact, without asserting an incident.

|Gate|Retain|Improve or add|Acceptance|
|---|---|---|---|
|B P0 01–03,05,07,10,17,22,28,40|host resolver, session binding, branch grants, restricted logins, RLS and function checks|complete Auth rehearsal, operation allow/deny matrix, private-file and privacy policy, auditable support, error traceability|denied operations disclose no fields and produce no business writes. Test active and suspended users, stale links, object access and entitlement transitions|
|C P0 11–22|directory, membership clock, invoice and payment allocations, attendance|resolve finance decisions below, manager hours, staff lifecycle, expense period policy and duplicate operations|concurrent writes reconcile, permission failures roll back and no double activation or open visit|
|C P1 26–27|website-to-lead routing and CRM activities|trial slot, collision constraints, explicit conversion link, idempotent registration|repeat conversion returns same member, preserve consent and history|
|D P0/P1 35–39|reserved trainer role, current deny tests|design assignment scope first, then library, plans, logs, measurements, trends and private notes|assigned-only access, own published records, no note exposure, immediate reassignment loss|
|E P0 04,09,23–25,30–31|onboarding, immutable site versions, billing intent and event processing|provider renewal proof, grace and plan transition rules, publication and catalog decisions|first and second paid periods match independent records, failure and cancellation paths reconcile|
|F P0 29,31–32,43|mail leases, suppression, signature validation, retry and review logic|mail schedule, billing outbox disposition, external alerts, settlement reconciliation, recovery|demonstrate missed tick recovery, duplicate prevention, opt-out, bounce, review and monitored replay|
|G P1 08,28,33–34|branch_report, operations summaries and portal projection|typed outputs and errors, annual reporting, field-limited queues, fitness and growth metrics|fixtures match DB, no unauthorized keys, stable paging and empty states|
|H/I P0 all|local CI, rollback pilot and restore|signed-in full journey, agreed workload, hosted recovery, evidence review|close release checklist on a single candidate|

## Finance decision register · C

Amounts below are ledger semantics observed in 00700, 00800, 01000 and 02000. Review business policy separately.

|Case|Observed evidence or gap|Required test or decision|
|---|---|---|
|Full and partial receipt|scripts/test_finance.py 60–75 verifies 40,000 paise still due then zero with one activation|receipt replay, mixed methods, expiry and credit permission|
|Advance|features/finance/schema.ts requires allocations. Future invoiced periods and unapplied money are distinct|decide unapplied balances, expiry, refund and allocation or explicitly reject|
|Pending and approved credit|credit with reason and due date can activate unpaid access|aging, overdue restriction and reversal policy|
|Discount|signed adjustment affects dues. No separate quoted discount contract seen|approve pre-invoice basis, authorizer, rounding and snapshot|
|GST and invoices|02000 optional inclusive tax snapshot. scripts/assurance/tax.sql asserted 100003 gross and 20001 tax under fixture policy|approve invoice fields, tax treatment, numbering and credit notes. No statutory readiness claim|
|Cancellation|contract cancellation preserves ledger|test cancellation date, queued periods and separate refund|
|Full and partial refunds|finance 76–83 partial refund race reopened 30000 due then negative adjustment cleared it|full refund, repeated references, refund across periods and access policy|
|Upgrade|new period and price snapshot primitives|approve renewal-only versus prorated changes and ensure no silent rewrite|
|Duplicate and reversal|finance replay and mismatch rollback pass. SaaS reversals are in a separate ledger|define gym payment reversal history and allocation compensation|
|Backdated expense|incurred_on drives reports|closed month controls, evidence, expense payment date and authorization|
|Monthly close|midnight tested, no complete close evidence|reconcile opening dues + invoiced face amounts + signed adjustments − allocations + refunds to closing dues. Recheck by branch and invoice|

Observed finance fixture lines 105–115, in rupees, showed issued 3,000, collected 2,500, refunds 300, net collections 2,200, spent 800 and current dues 500. A prior adjustment explains the balance. Dues are a current snapshot. Never infer them from a selected day's sales and cash alone.

For the planning example, ₹170,000 collected less ₹5,000 refunded and ₹80,000 actually paid yields ₹85,000 net cash surplus. ₹30,000 dues on ₹200,000 invoiced requires separate balance evidence if refunds reopen debt. Current expenses use incurred dates. Do not present accrued expense subtraction as paid cash flow or accounting profit.

## Required journey and recovery

Published enquiry → consented CRM lead → trial slot → one linked member → plan and pending period → invoice → receipt or approved credit → eligibility → check-in and assigned training → consent-aware reminder → renewal. Preserve identifiers across steps. Repeat interrupted submissions and confirm no duplicate member, posting, visit or notification. Run a second path for denied entitlement, cancellation, authorized refund, revised dues and suppressed stale email. Keep platform demo leads and SaaS billing separate from gym leads and membership receipts.

## Architecture decisions to review

Reuse transactions and projections. server/access.ts currently coordinates parsing, Auth, rate limits and dispatch across modules. Keep one authorization path and extract typed operation boundaries only where coverage demonstrates safe behavior. SQL JSON, Zod input and client types require paired contract tests. The staging billing worker is a separate local copy and can drift. Add a version comparison before staging sign-off. APP_ENV=demo production packaging in vercel.json requires a separate deployment decision. No rewrite is recommended.

## 22 December 2026 · Phase D

Rows 35–39 are implemented locally through 02500. Commercial entitlement and retention defaults require review. [Rules and evidence](PHASE_D_VERIFICATION.md).

## 22 December 2026 · Phase E catalog and conversion

Local 02700 addresses the catalog, sales attribution, grace and plan transition gaps. Provider renewal remains unverified. [Contracts and evidence](PHASE_E_VERIFICATION.md).

## Phase F · 22 December 2026

[Automation evidence and remaining operational checks](PHASE_F_VERIFICATION.md). Hosted migration 20261222040351 verified. Local worker, monitoring, replay and restore checks passed. External delivery, schedule, settlement and Phase E second payment evidence remain open. Hold G.

## Phase G · 22 December 2026

[Dashboard contracts and verification](PHASE_G_VERIFICATION.md) implemented locally. Local and staging migrations aligned through 20261222045503. Six private views passed authenticated local checks alongside public site and onboarding regression tests. Keep E renewal and F external evidence open. Hold H.

## Phase H · 22 December 2026

[Local verification and evidence](PHASE_H_VERIFICATION.md) completed on the working tree through 20261222045503. Both linked journeys, 243 unit tests, 28 browser cases, the authenticated regression, 11 restored SQL suites and the 900-second database workload passed. The report records the pgbench summary discrepancy and open provider and hosted evidence. Hold Phase I.

## Phase I · 22 December 2026

[Release review](PHASE_I_VERIFICATION.md) and [16 controls](BACKEND_RELEASE_CHECKLIST.md) reviewed against the Phase H manifest. Four verified within scope, ten partial, two blocked. Hold release and final UI approval pending external evidence and recorded decisions.
