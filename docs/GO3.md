# GymCrest · GO-3 · Member directory

26 December 2026 · local Supabase and loopback Next production build

[Desktop](../design/owner/go3/1440-dark.png) · [Phone](../design/owner/go3/390-light.png) · [Member details](../design/owner/go3/detail-dark.png)

## Branch data and access

The [owner directory](../features/members/directory.tsx) uses the existing members list and export operations. The optional owner query is validated in [schema.ts](../features/members/schema.ts). The [local migration](../supabase/migrations/20261226120100_owner_directory.sql) adds one stable function. It checks the live owner grant, directory eligibility and export rights for export. The server still checks the host, session, MFA and existing transfer policy. No new direct table read privilege. The prior staff query and mutation commands remain in place.

The SQL function derives the branch date, visits since local midnight, member invoice dues and committed plan state. Current active or frozen coverage takes precedence over the next scheduled period and then the latest expired period. A missing plan is distinct from an expired plan. The ending filter uses the displayed last valid day through today plus six. Today on the dashboard counts contracts, while the directory returns one row per member. Checked in today includes visits already checked out. Awaiting check-in means eligible with zero visits today.

Search, status, task and ordering apply before pagination. Equal names, dates and dues use member number as the final key. The cursor is the preceding member number. Lists return up to 25 rows with a next cursor. A missing cursor gives a conflict and Retry starts from the first page. Live edits between requests can reorder rows. Computing full-result counts and financial ordering requires processing the branch's matching records. No production latency claim.

The detail dialog uses the selected record from the last list read. Refresh to see concurrent changes. Contact numbers are hidden in the owner table and available in details and authorized downloads. The Overview dues link opens all statuses in the matching branch, highest dues first. Attendance writes remain in Attendance. GO-3 transfer means CSV/XLSX import and export. No member reassignment or new financial writes.

## Reproduction

Run python3 scripts/test_owner_shell.py PORT with GO3_SHOTS=design/owner/go3 for the [owner fixture](../scripts/test_owner_shell.py) and [browser checks](../scripts/check_owner_shell.mjs). Use a loopback build and disposable local Supabase. The local migration was applied in one transaction to the local container. No remote migration, ledger repair or reset. Reconcile the local migration history noted in GO-0 before any release.

- The 52-member branch includes 30 equal names, 22 eligible members, 22 ending, one expired, one debtor, one with a visit and 21 awaiting check-in. The second branch contributes one additional member to gym capacity only.
- The browser exercises all three pages, the filtered CSV, member details, keyboard return, theme changes, responsive overflow and targeted axe checks. The reception-only branch must reject a forged owner query.
- [Branch matrix](../tests/db/branch_matrix.sql) checks foreign tenants, other branches, non-owner roles and invalid cursors. [Grants](../tests/db/grants.sql) checks the function allowlist and direct access boundaries.

The extended rollback matrix also checks a 1,002-member branch, the 1,001-row export overflow sentinel, equal-name pagination and a nonzero balance isolated from a second tenant. The local quota race, stale edit, archive, restore cap, atomic rejection, preview reuse, transfer denial and expiry tests passed. The full local Auth regression passed including CRUD, invalid import correction, shared-phone review, export limits, staff registration, Super Admin, live revocation and 324 foreign-branch denials. This run preceded the final changes to request cancellation, preview recovery, focus and the dashboard link.

A combined run reached the shared loopback members quota on request 121 in five minutes. The server responded 429 before the final role assertion. Run the authenticated suites separately with available quota. No rate limits or grants were relaxed.

The final independent run passed all six stages and cleanup. The reception branch returned 403 for the owner query. A second preview invalidated the first confirmation, the user previewed again and the list increased by exactly one. The dashboard link selected all statuses and the single debtor. Directory and details passed targeted axe and overflow checks at 320, 390, 768 and 1440 pixels in both themes. ESLint, TypeScript, production build, 380 Vitest cases and 28 Playwright cases passed. Physical devices and hosted verification remain untested. No payment provider work or deployment.
