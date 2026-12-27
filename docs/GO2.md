# GymCrest · GO-2 · Owner Today

26 December 2026 · local verification only

[Desktop dark](../design/owner/go2/1440-dark.png) · [Desktop light](../design/owner/go2/1440-light.png) · [Phone dark](../design/owner/go2/390-dark.png) · [Phone light](../design/owner/go2/390-light.png)

## Implementation

- [DeskShell](../components/ui/desk-shell.tsx) passes the selected branch grants into the workspace. [Overview](../features/analytics/desk.tsx) renders [Today](../features/dashboard/owner.tsx) for the owner role. Managers retain their reports summary. Existing server checks enforce identity, host, MFA, subscription and live grants. No new SQL, service credentials or provider calls.
- One owner dashboard read returns the branch calendar, balances, seven days and first 20 renewal tasks. The initial range uses the SQL default of today minus six through today. Previous week requests fourteen days ending on the same branch date. This keeps today's cards and historical chart consistent in one response. The report link passes only the seven displayed dates. The destination checks the selected branch and the existing 92-day range validator. Leads accepts only the due filter for the matching branch.
- Refresh starts over at the current week and first queue page. Subsequent reads crossing the branch date boundary discard the old cursor and reload. This is a database snapshot on navigation or interaction with an as-of time. No polling or automatic midnight update. Queue pages are live reads and may change if staff edit memberships between requests.
- The chart uses signed net receipts in paise, a zero baseline and an expandable exact daily breakdown. Unavailable CRM has no link. Finance opens the existing ledger. No claim of a branch-wide debtor list. The queue shows member numbers and last valid dates as supplied by the API.

## Local verification

The [fixture](../scripts/test_owner_shell.py) and [browser checks](../scripts/check_owner_shell.mjs) use disposable local Supabase identities and actual MFA. Run against a local Next production build with GO2_SHOTS=design/owner/go2 python3 scripts/test_owner_shell.py PORT.

- ₹200 received one second before branch midnight, one visit exactly at midnight and ₹50.25 refunded today. Expected today −₹50.25, current week ₹149.75, previous week ₹200 and outstanding dues ₹150.25. One renewal starts today. 22 eligible and 22 expiring, including one booked successor. The queue must contain exactly Q101 through Q121 across two pages.
- Growth has one due follow-up. Starter lacks CRM. Check the due filter, report dates, 503 retry, branch removal, restricted subscription, export and logout. Check overflow and targeted axe rules at 320, 390, 768, 1024 and 1440 CSS pixels in both themes. The first screenshot review caught inherited lime text on the lime card. The corrected foreground has a dedicated computed-color assertion.

The production build, TypeScript, 379 unit cases and 28 standard Playwright cases passed. Local test_reports.py and the branch_matrix, desk, revocation, grants and session_guards rollback suites passed. The full local test_auth.py run covered 324 foreign branch denials, owner and platform MFA, membership, attendance, finance, reports, CRM, platform keyboard and theme checks, support, revocation and recovery. This regression run preceded the final owner-only contrast and focus adjustments.

Screenshots use Chromium viewport emulation. Hosted data, physical devices, provider payments and the GO-0 migration ledger discrepancy remain outside these results. Stop before GO-3.

Final ESLint and all five owner stages passed together, including cleanup. An earlier concurrent run exceeded the five-second report assertion. Browser assertions now allow 20 seconds. This verifies correctness, with no latency guarantee. Failed-run fixture tenants were removed and checked separately.
