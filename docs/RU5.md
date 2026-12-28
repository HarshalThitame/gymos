# RU-5 · Combined role verification

28 December 2026 · Local production build with synthetic data

## Branches, roles and expiry

The [transactional matrix](../tests/db/branch_matrix.sql) creates two gyms with two branches each and one identity per branch for each of Owner, Manager, Reception, Trainer and Member. Each of the 20 identities reads its own dashboard and attempts the other four views. The suite checks a sibling branch, a branch of the other gym and a change of host. It checks directory visibility, report and finance access, attendance, fitness, staff and member projections. The 21-receipt fixture verifies pagination. The 1,002-member fixture verifies export bounds and a debtor outside the initial page.

The additional trial check moves only the first gym's trial end into the past, leaving its status trialing. All ten dashboard reads, both trainer rosters and both member portals were denied. All ten dashboards in the second gym remained available. Setup uses local database administration, access assertions run as gymos_runtime and the transaction rolls back.

## One session across two branches

[HTTP and SQL evidence](evidence/role-ui/combined/session.txt) · [Removed branch](evidence/role-ui/combined/removed.png) · [Elapsed trial](evidence/role-ui/combined/expired.png)

| Session state | Result |
| --- | --- |
| Owner and Reception in A, Reception in B | Both A dashboards and B Reception returned 200. B Owner and settings returned 403. |
| Before grant removal | A member created in B returned 200 and appeared once in SQL. |
| B grant deleted | B Reception and another create returned 403. A Owner still returned 200. The saved B selection cleared without a directory request. |
| Trial elapsed | Owner, Reception and a create in A returned 403. SQL retained only the two original members and the one authorised creation. The restricted screen allowed subscription recovery and scoped export. |

## Browser evidence

[Owner](evidence/role-ui/combined/owner/390-dark.png) · [Manager](evidence/role-ui/combined/manager/390-light.png) · [Reception](evidence/role-ui/combined/reception/390-dark.png) · [Trainer](evidence/role-ui/combined/coach/390-light.png) · [Member](evidence/role-ui/combined/member/fitness-390-dark.png)

The browser suites use isolated fixtures. The two-gym, four-branch matrix runs at the database layer. HTTP tests separately use real local Auth and foreign branches. Camera success uses a simulated stream. Physical phones, installed PWAs, manual screen readers and hosted environments are outside this evidence.

## Reproduction

Use a local build and the disposable loopback stack. Run each command from the repository root. The first command captures the two restricted states.

```sh
RU5_SHOTS=docs/evidence/role-ui/combined python3 scripts/test_owner_shell.py PORT ru5
python3 scripts/test_owner_shell.py PORT
python3 scripts/test_owner_shell.py PORT manager
python3 scripts/test_owner_shell.py PORT reception
python3 scripts/test_owner_shell.py PORT coach
GYMOS_MEMBER_SHOTS=docs/evidence/role-ui/combined/member python3 scripts/test_auth.py PORT ru5
for suite in branch_matrix revocation trial_eligibility platform_gyms platform_records grants
do
  docker exec -i supabase_db_gymos psql -X -U supabase_admin -d postgres -v ON_ERROR_STOP=1 < "tests/db/$suite.sql" || exit 1
done
```

The database scripts need a local test administrator that can switch to the restricted runtime role. Default local postgres lacked SET ROLE. The existing local supabase_admin account ran the fixtures without changing grants. JIT was disabled for the extended matrix connection only. [Database results](evidence/role-ui/combined/database.txt) · [Staff results](evidence/role-ui/combined/staff.txt)

## Regression notes

- The standalone Owner attendance form clears the number after check-in. Reception retains the selected member. The original Owner regression attempted to inspect an empty required field. The revised test asserts the reset, enters the number again and checks for HTTP 409 on duplicate entry. Reception separately checks its disabled entry button.
- Concurrent local runs reached the shared five-minute per-action loopback limits for dashboard and members. A directory assertion also timed out in that window. The repeat used the next window with unchanged rate limits. The ru5 Auth mode reuses the two existing accounts for Home and Fitness after checkout. The member-only mode still checks an open visit.

## Final results

[Build and unit tests](evidence/role-ui/combined/checks.txt) · [Owner regression](evidence/role-ui/combined/owner.txt) · [Auth and Admin regression](evidence/role-ui/combined/auth.txt)

The final runs exited successfully. The default Owner suite passed nine stages including operations, finance, administration and restricted states. The standalone duplicate request returned 409 with one open visit. The HTTP suite verified 324 foreign-branch denials (68 Owner and 64 each for Manager, Reception, Trainer and Member). Admin checks covered MFA, keyboard and responsive access, dashboard totals against SQL, support, retry and removal of platform access on refresh. The website test includes an invalid image upload and reports 422 before checking a valid upload.

Local scope only. Existing application permissions, rate limits, migrations, live billing and deployment remain unchanged. No further phase is listed in the role UI plan.
