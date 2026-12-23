# Phase C · core gym management and finance

22 December 2026 · local review · baseline 78111f4 plus the existing A/B worktree. [Phase B evidence](PHASE_B_VERIFICATION.md) remains historical. The isolated 02200 pilot and finance regression passed before implementation. The existing local Supabase migration history ended at 02100 with seven tenants. It was left untouched. The new tests used disposable databases through 02400, including a second Supabase project on loopback ports 56321–56324. Temporary copies redirected the fixed test ports and container names. No hosted migration, provider activation, UI redesign, push or deployment.

## Local rules and API additions

The following defaults are provisional for business review. Existing clients retain their commands. All new operations use POST /api/access and the existing actor, host, branch, entitlement, rate and MFA checks. RPC wrappers keep prior implementations private. This avoids separate write paths but requires retaining the renamed functions. Grants tests check the runtime inventory.

|Matrix IDs|Contract and evidence|
|---|---|
|11|Owner and manager with MFA use deskAdmin hours or saveHours. Supply revision and seven Monday-first days, each null or a local HH:MM-HH:MM interval. Stale revisions fail. Hours are informational. Website hours remain independently published. No overnight intervals or attendance cutoffs.|
|12–13|Staff registration retains adult confirmation, phone review and tenant cap. test_auth.py and core_http.py cover owner, manager and reception through invoice. A separate authenticated run checked 1,000 CSV identifiers, XLSX integrity and row count, and refusal at 1,001. test_core.py races one preview with two consumers.|
|14–15|New terms apply to new requests. No retroactive proration. Latest queued period cancels first. test_contracts.py covers plan revisions, competing renewals, expiry, freeze and resume. test_core_branches.py starts two periods concurrently on separate branches and rejects a branch mismatch. test_engagement.py suppresses a claimed reminder after cancellation.|
|16–18,20|Only confirmed receipts allocated in full to issued invoices, including future periods. No unapplied balance, standalone discount, in-place payment reversal or runtime tax configuration. Use owner adjustments with a reason and allocation-linked refunds with evidence. No automatic access removal for refunded or overdue debt. Approved credit ages by local date in overdue_days. Any outstanding debt blocks archive. Keep the existing optional inclusive snapshot, rounding and internal numbering. No statutory GST or credit-note claim. See PAYMENTS.md.|
|19|Owner expense accepts optional paidOn. Null means no confirmed payment date. payExpense takes expense and paidOn once. Dates must fall between incurred date and today, with no posting to closed dates. Existing costs remain undated for cash purposes. Expense list returns id and paid_on to the owner. Existing reports continue to use incurred date.|
|16,19|Owner and manager finance period takes month as an ISO first day and optional invoice UUID. Owner close takes month only. All finance mutations require UUID Idempotency-Key. First close locks all dates through the selected completed month, including earlier history. Subsequent closes must be consecutive. No reopen. Replay with the same key and payload returns the stored outcome. Branch advisory locks serialize close against postings.|
|21–22|test_attendance.py flags a 13-hour open visit on a second device and requires checkout. Auth test races QR and manual admission for one member. Two-branch test checks concurrent independent visits and rejects a foreign scan.|
|26–27|Identical enquiries for the same published revision, phone and message within ten minutes are coalesced. Staff leads book takes id, revision, at and assignee. One open trial per branch per UTC half-hour slot. Rebooking updates the slot. Lost and converted stages release it. Existing follow-up horizon applies. Staff convert takes id, revision, number, name, adult true and reviewed boolean from visit stage. Phone comes from the consented enquiry. Conversion and registration commit together. Exact retry returns the same member. Changed replay conflicts. Lead list adds trialAt and member. Legacy stage-only updates remain available and do not imply registration. No historical links guessed.|

## Reconciliation fixture

test_core.py uses a ₹1,000 invoice, a ₹400 UPI payment and ₹200 incurred expense in the prior month. The next month begins with ₹600 due. A ₹600 cash receipt clears it. Paying rent results in ₹400 net cash for that month so far. Cancellation and refunds of both allocations reopen ₹1,000. A separate −₹1,000 adjustment clears the debt. Net cash ends at −₹600. The prior close remains unchanged.

The period read reconstructs opening + issued + adjusted − received + refunded = closing per invoice and branch. It returns integer paise, discrepancies, month and closed. Only branch reads include incurred, paid and netCash. Close cross-checks allocations against receipt totals. Cash excludes expenses with unknown payment dates. It is not accounting profit.

## Verification

- Corepack pnpm typecheck, lint, test and build passed. 195 Vitest cases in 18 files. Playwright passed 28 desktop/mobile cases with two workers.
- All nine tests/db SQL suites passed through 02400. The isolated pilot passed all three plan fixtures including tax snapshot checks. A standalone view reload initially targeted the wrong schema in a scratch DB. Full migration and repeat finance tests confirmed gymos.finance_view and three overdue days.
- Restricted-role core, core_branches, members, contracts, finance, attendance, reports, website and portal suites passed. The engagement harness passed after linking the jobs directory in the temporary copy. Mailpit and simulated responses only.
- Local Auth, browser MFA, revocation, 53 foreign-branch HTTP denials, portal, QR, operations and support passed. Export boundary checks ran separately with the same local MFA setup. Existing CSV formula protection prefixes identifiers with an apostrophe.
- No hosted evidence, full Phase H load/restore rerun, commercial rule approval or release sign-off. Phase D remains gated.
