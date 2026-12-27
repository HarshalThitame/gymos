# GymCrest · GO-5 · Manual finance and reconciliation

26 December 2026 · local Next production build and Supabase fixtures

[Desktop dark](../design/owner/go5/1440-dark.png) · [Desktop light](../design/owner/go5/1440-light.png) · [Phone dark](../design/owner/go5/390-dark.png) · [Phone light](../design/owner/go5/390-light.png)

## Branch ledger

The [Finance desk](../features/finance/desk.tsx) uses existing finance commands and branch grants. The all-time expenses card counts incurred costs. Monthly reconciliation uses the branch calendar. Select a month, then review the entire branch or an invoice on the selected member's current page.

- Closing dues equal opening dues plus issued amounts and signed adjustments, less receipts, plus refunds. Net cash equals receipts less refunds and paid expenses. This differs from profit. Invoice views omit branch costs and cash totals.
- An owner can confirm closure of a completed month after reviewing branch totals with zero discrepancies. The first close locks all prior months as well. Later closes must be consecutive. No reopen operation exists. The database serializes the close against postings and rechecks receipts. Another user's changes between review and confirmation can affect the final totals. Review the closed month again after confirmation.
- Owners can enter a payment date when recording an expense or leave the expense unpaid and confirm payment later. The existing API lists the latest 25 expenses by incurred date. Older rows outside this window cannot be settled from this screen. Monthly totals still use the full branch.
- One confirmed cash, UPI or bank receipt can cover two to ten outstanding invoices on one member's current 25-invoice page. Enter each share and the total independently. The [allocation helper](../features/finance/schema.ts) checks individual limits and the exact paise sum. The server checks current revisions and applies the receipt atomically. The same receipt number appears on each invoice with the amount applied there. A manual retry of an uncertain write preserves the request key while the workspace remains open.
- Existing owner adjustments and refunds retain reason and evidence checks. No provider calls, statutory GST invoicing, schema changes or deployment.

## Reproduction

Run GO5_SHOTS=design/owner/go5 python3 scripts/test_owner_shell.py PORT against local Supabase and a loopback production build. Run python3 scripts/test_auth.py PORT separately with enough shared loopback quota. Both use disposable tenants. The Finance stage starts with two ₹500 credit invoices and an owner on the first branch with only reception rights on the second.

## Observed local results

- The eight-stage owner browser run passed with cleanup. A mismatched ₹300 total was rejected. The test then recorded ₹100 and ₹200.25 against two invoices, intercepted the committed response and returned HTTP 503 to the browser. Explicit retry used the same key. SQL confirmed exactly one ₹300.25 receipt and two allocations totalling ₹300.25. Closing dues were ₹699.75 and the first individual invoice showed ₹400 due.
- A ₹99.75 unpaid cost appeared in the prior month. After closure of that month the owner recorded payment in the current month. SQL confirmed the branch cutoff. Current cash was ₹200.50 with no current incurred expense. Reception had neither period controls nor expense detail.
- Populated Finance passed targeted axe WCAG A/AA and document overflow checks at 320, 390, 768 and 1440 CSS pixels in both themes. Screenshots are emulated Chromium viewports. Physical devices and hosted environments were not tested.
- Build, ESLint, TypeScript, 381 unit cases and 28 standard Playwright cases passed. Local test_finance.py, test_core.py and test_reports.py covered refund races, adjustments, rollback, duplicate keys, closed dates, settlement races and reports. SQL rollback checks passed for branch_matrix, desk, revocation, grants and session_guards.
- Full local test_auth.py passed including 324 foreign branch denials, partial and final receipts, refunds, adjustments, expenses, member registration, attendance and QR, Super Admin MFA, support and revocation.
