# RU-1 · Manager Today

28 December 2026 · Local implementation

The Manager overview uses the [dashboard contract](../features/dashboard/schema.ts) via the [shared loader](../features/dashboard/owner.tsx). [Manager Today](../features/dashboard/manager.tsx) presents branch-local data, outstanding work, seven days of visits, net collections, renewal starts and current dues. The selected branch controls both the role and the results. Owner has precedence when both grants apply. Reception and Trainer cannot inherit this dashboard from a different branch.

The open renewal queue excludes consecutive booked renewals. The ending metric includes them, so it cannot be used for the queue total. The initial view shows five entries. Expand to view the rest of the current page. A plus sign means more rows exist beyond the cursor. Each review calls the same [membership request](../features/memberships/request.ts) as the memberships screen, matches the contract ID and displays the member, terms and dates. The link opens the memberships workspace for manual lookup. Member identifiers stay out of the URL.

|Screen|Manager scope|
|---|---|
|Overview and reports|Selected branch only, with directory and reports grants|
|Members and memberships|Directory and existing plans. Owner controls bulk transfer and plan creation|
|Attendance and finance|Eligibility, visits, invoice and receipt workflows. Owner controls expired overrides, refunds, expenses and close|
|Staff|Roster, branch hours and eligible trainer assignments. Owner controls staff grants|
|Leads and website|Entitled branches only. Website publishing stays with the owner|
|Settings, subscription, support, email|Owner-only desk pages|

## Local evidence

- [Desktop dark](evidence/role-ui/manager/1440-dark.png) · [Desktop light](evidence/role-ui/manager/1440-light.png) · [Mobile dark](evidence/role-ui/manager/390-dark.png) · [Mobile light](evidence/role-ui/manager/390-light.png)
- [Fixture](../scripts/test_owner_shell.py) with the manager argument replaces the setup grants with two manager branches before browser sign-in checks. Local disposable Auth and database only. The initial Owner fixture has already completed MFA.
- [Browser assertions](../scripts/check_owner_shell.mjs) cover 21 open renewals across two pages, expansion, contract review, branch switching to an empty queue, both themes at 320/390/1440 px and axe on the dashboard. Staff checks include changing Monday hours and assigning a trainer, followed by independent reads. Shared screens are smoke-tested. Four restricted deep links show access denied.
- The overview argument covers mixed Owner and Reception grants, Owner Today and CRM unavailable. Full production capacity and every possible write on shared screens remain outside this check. No schema change or live promotion.

[Run results](evidence/role-ui/manager/checks.txt) include the manager and overview fixtures and the separate local scripts/test_auth.py suite. Manager registration through invoice and 64 denials on another branch passed. Build, typecheck, lint and 394 unit tests passed. The production deployment is unchanged.
