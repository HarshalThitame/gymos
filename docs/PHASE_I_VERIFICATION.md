# Phase I · Release candidate review

22 December 2026 · staging-app · local working tree and read-only staging checks

**Decision — hold release and final UI sign-off.** The [16-control review](BACKEND_RELEASE_CHECKLIST.md) has four verified within scope, ten partial and two blocked. No business approval, release commit, deployment, charge or provider change was made.

## Candidate and evidence

- Base commit 78111f4957dbf422989446b9aca17cc39137fc62 plus uncommitted work. All 248 entries in the [H source manifest](evidence/phase-h/candidate.sha256) verified with sha256sum. Manifest digest 10002af8ec17888e488b10eaeb64bcde491703b1cdc9e74d8121f1e628552621. The manifest covers recorded code and test paths. It excludes this review and cannot detect additional files on its own.
- [H test evidence](PHASE_H_VERIFICATION.md) reused after verifying the manifest. The full timed suite was not rerun for this documentation-only review. The individual transaction counts sum to 45,125 and the SQL visit count matches 8,952. The pgbench per-script summary remains short by 46.
- Repository, local Supabase and hosted staging have 30 matching migration versions through 20261222045503. The ordered catalog comparison of 82 gymos routines matched on name, input types, definer flag, volatility, configuration and source. This does not establish byte-for-byte equivalence of all schema objects.
- [Grant assertions](../tests/db/grants.sql) passed locally and on staging in a read-only transaction. All 69 gymos tables have RLS enabled. Supabase flagged 65 tables with no policy. Keep their default-deny behavior. Do not add broad policies to silence information notices. Review each future direct grant against the runtime and worker allowlists.
- Hosted advisor snapshot showed leaked-password protection disabled, one duplicate invoice index pair, 15 foreign-key indexing notices and 52 unused-index notices. Health advisor returned no findings. Review Auth settings with the project owner. Compare index dependencies and representative query plans before changing indexes. No DDL applied.
- Fresh Razorpay test GET check found three verified payment periods across the provider inventory and zero subscriptions with two separate verified periods. Hosted paid invoices showed zero contiguous pairs. Nine outbox rows had no disposition, one webhook remained in review and the automation status table was empty. The existing temporary evidence checker was active at review time. Its cutoff remains as described in [E](PHASE_E_VERIFICATION.md).

## Proposed contract baseline for approval

Use **v1 candidate** as a documentation identifier for the current [dispatcher and route inventory](API_INVENTORY.md) plus [G schemas](../features/dashboard/schema.ts). This introduces no version prefix, header or endpoint. The historical proposed /api/v1 routes are not a deployed interface. The [role matrix](ROLE_FEATURE_MATRIX.md) supplies the screen IDs.

|Decision|Candidate behavior awaiting owner acceptance|
|---|---|
|Identity and access|Resolve tenant from the verified host and session. A requested branch or view confers no rights. Preserve MFA, live grants, expiry checks and restricted worker access.|
|Membership and booking|Local dates use an exclusive end. New terms apply prospectively. Cancel the latest queued period first. One trial per branch per UTC half-hour slot. Exact conversion retry returns the original member. [C](PHASE_C_VERIFICATION.md)|
|Gym money|Integer INR paise. Confirmed receipts fully allocated to invoices. Reasoned owner adjustments and linked refunds retain history. Refunds reopen dues. Cancellation is separate. Debt blocks archive. No automatic debt-based access removal, unapplied funds or standalone discounts. Approve numbering, GST handling and credit-note process separately.|
|Close and reports|Use incurred dates for expenses and confirmed payment dates for cash. First close locks completed history through the chosen month. Later closes are consecutive with no reopen. Dues are a current snapshot. Net collections exclude refunds and do not represent profit.|
|Trainer and privacy|Growth and Professional use the PWA entitlement. Only active assignments grant trainer access. Private notes stay with their author. Determine retention, correction, deletion, export and support ownership before expanding scope. [D](PHASE_D_VERIFICATION.md)|
|SaaS subscriptions|Preserve existing plan versions and zero default extra grace. Grace only on eligible past-due agreements. Cycle-end changes need fresh checkout. No immediate proration. Confirm the final catalog, caps and transition terms. Paid conversion requires linked unreversed evidence. [E](PHASE_E_VERIFICATION.md)|
|Automation and dashboard|Require current consent and eligibility at dispatch. Hold uncertain delivery for review. Separate unavailable values from zero and empty lists. Keep 366-day inclusive ranges, 20-row keyset pages and source limitations. [F](PHASE_F_VERIFICATION.md), [G](PHASE_G_VERIFICATION.md)|

### Compatibility and recovery

1. Preserve current action names, host and role checks, idempotency keys, error categories, units, date boundaries and cursor precision. Strict schemas can reject added fields. Test producer and consumer together before any additive change. A changed required field, enum, money meaning, eligibility rule or permission needs a separately reviewed contract revision and migration plan.
2. Before any authorized rollout, identify an immutable app and worker revision, verify its manifest, record schema versions and test backward compatibility against a restored copy. Keep prior RPC wrappers while callers still depend on them. Verify a restore point and retain a separate log of later revocations. The base commit alone is not an established rollback target.
3. On an isolation, ledger or duplicate-delivery incident, stop affected writes and workers, preserve receipts and audit history and restrict access to the affected scope. Roll back application code only to a version proven compatible with the current database. Disable new RPC access selectively if needed. Prefer a tested forward correction to dropping tables or rewriting posted payments.
4. For recovery, restore into an isolated environment, replay revocations, validate grants, tenant isolation, media and ledger counts. Reconcile provider facts since the restore point before resuming workers. Follow [F replay rules](PHASE_F_VERIFICATION.md). Never replay a charge or uncertain email as a recovery test. Recheck dashboards, expired access and duplicate suppression before reopening.

## Evidence needed to change the decision

- Owner and finance reviewer record decisions against the table above and controls 01, 04 and 08. Identify the release commit and reviewers before formal sign-off.
- Billing operator matches subscription, second paid invoice, captured payment, amount, service interval and hosted entitlement. Confirm independent settlement data and resolve the unmatched event without forcing a replay.
- Staging operator proves actual scheduler ticks, consented delivery, missed-tick recovery, alert receipt and recovery acknowledgement. Record hosted restore and workload results under separate authorization.
- Security and QA reviewers close remaining coverage and Auth findings, compare dashboard metrics independently and rerun affected tests against the exact nominated candidate. Reassess all 16 controls before any UI or release approval.

### 23 December · Email release review
The [E7 and E8 evidence](PROGRESS.md) supersedes the email migration counts only. Deployment of the two staging functions and local test results do not establish a signed delivery or an operating scheduler. The release decision remains NO-GO.

### Superseding review · 23 December 2026, 08:51 IST
The [E8 snapshot](EMAIL_FOUNDATION.md) and prior signed scheduled send supersede the earlier scheduler hold. Release stays NO-GO. The staging Test ledger has two paid intents with one paid interval each. Neither proves renewal. The isolated Live pilot has separate receipts. The first ₹1 capture and next scheduled debit on 29 December 2026 at 00:00 IST are from the prior pilot record. No new Live provider query or retry was made. Verify the second capture, invoice, mandate, period continuity and settlement before changing control 09.

### Scheduled monitoring active · 23 December 2026, 09:57 IST
[Staging Cron and operator delivery evidence](PROGRESS.md) supersedes the earlier inactive monitor status. Email monitoring is independent of the open global incident. Twelve billing and settlement findings remain. Real global recovery, capacity review and other release gates remain open. Control 11 partial. Sending paused. Phase I NO-GO.

### 23 December · Recurring verification
[Staging Test verifier deployed](PROGRESS.md). Regular billing verification passed. Daily settlement scheduled with two missing matches in signed checks. The cancellation remains quarantined. Global recovery and full reconciliation are outstanding. Phase I remains NO-GO.

### 23 December · Updated review
The cancellation was a documented Starter probe. The [operator disposition](PHASE_F_VERIFICATION.md) preserved payment and entitlement history. The Live pilot has one verified charged receipt and its next period begins 29 December IST. Test settlement evidence remains insufficient. NO-GO.

### 23 December · Phase I non-Razorpay refresh
[Ten-control evidence and outstanding decisions](PHASE_I_REFRESH.md). 328 unit tests, 28 browser cases, 15 restored database suites and 324 foreign-branch denials passed. Hosted recovery, capacity, security and owner approvals remain open. NO-GO.

### Phase I · Owner review on 23 December 2026
[Approved v1 rules, privacy workflow, recovery objectives and new evidence](PHASE_I_DECISIONS.md). Staging candidate only. Hosted recovery, capacity and security clearance remain open. Release NO-GO.

### Phase I · Hosted member and recovery evidence
[Hosted session, password screening and encrypted recovery](PHASE_I_HOSTED.md). [UI work queue by role](UI_HANDOFF.md). 331 local unit tests and 28 browser cases passed. Production remains NO-GO.
