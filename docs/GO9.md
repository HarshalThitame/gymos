# GymCrest GO-9 · 27 December 2026

## Follow-up · 27 December 2026

**Local fixes verified. Production sign-off pending.** Build TkY1ntNJOgxkJe6taOu4V, local PostgreSQL, Supabase Auth, Mailpit and Chromium. This section supersedes the initial findings below for the running app. No new migration, hosted action, Razorpay work, push or deployment.

|Finding|Change and latest proof|
|---|---|
|Shared gym name|[Settings](../features/administration.tsx) passes the observed name. [Server](../server/access.ts) serializes saves using a transaction-scoped advisory lock on the resolved tenant, then checks the authorized settings read before writing. A stale address form on B received 409 and left B's revision unchanged. Simultaneous renames returned one 200 and one 409, with the same winner on both branches. [Browser and race](evidence/go9/followup/recovery.txt). The guarantee covers app writes. Direct SQL callers bypass this server guard. The original rollback probe still illustrates that database-level limitation.|
|Session latency|The server deduplicates roles before computing rights, materializes branch results and only resolves the portal for self.read. No cross-request permission cache. The [first 1,002-member run](evidence/go9/followup/large.txt) reached median 371.5 ms, maximum 1,392 ms. [During the Auth suite](evidence/go9/followup/loaded.txt) all 30 Today, Members and Reports navigations finished, median 631.5 ms, nearest-rank p95 999 ms and maximum 1,063 ms. The old session.sql reproduces the previous query. These synthetic samples are not a production load guarantee.|
|Migration history|[Schema comparison](evidence/go9/followup/ledger.txt) verified all six versions against an isolated replay using the real Auth email column type. The existing local-only inbox_pending index was preserved. Supabase migration repair ran with --local --status applied for those six versions only. All 44 version IDs now match, with identical gymos schema and grants before and after. No application migration replay against the existing DB.|
|Forgot Password|[Login](../app/login/login.tsx) requests an email code and accepts a new password. The server requires TOTP when enrolled, uses the recovery session only for the change, then signs out globally. [Recovery evidence](evidence/go9/followup/recovery.txt) covers expired and reused OTP, old password rejection, missing MFA, old session denial, re-login requiring MFA, non-enrolled reset, response parity, throttling and a 320 px axe check. The local stack was restarted to activate the [template](../supabase/templates/recovery.html). The UI offers devices 1 and 2. Losing all authenticators still requires separate identity verification.|

Before hosted use, configure the [Supabase recovery template](https://supabase.com/docs/guides/auth/auth-email-templates) with the same code format, verify real email delivery and session revocation, exercise actual devices and repeat the load checks on representative infrastructure. No hosted parity is inferred. [Quality gates](evidence/go9/followup/checks.txt) and [cross-role regression](evidence/go9/followup/auth.txt) are the post-change logs.

Run the following with a loopback production build on 3429 and local Mailpit. For the concurrent trace, overlap only the final two commands.

```sh
python3 scripts/test_owner_shell.py 3429 go9-fixes
node scripts/check_onboarding.mjs 3429 --member --reset
python3 scripts/test_auth.py 3429
python3 scripts/test_owner_shell.py 3429 go9-large
```

## Original GO-9 baseline · before fixes


**Production NO-GO.** Local verification of working tree 812b59b plus existing changes, Next production build mp9gAiFtMP-4AjJ_gmiMT, loopback Auth, PostgreSQL and Chromium. Synthetic data only. No production code, shared schema or migration ledger changes. No push, deployment or Razorpay exercise.

## Original release blockers

1. **Silent gym name loss across branches.** [Rollback reproduction](evidence/go9/overwrite.sql) uses one MFA owner with two grants. B reads Original Gym at revision 0. A saves Updated Gym. B submits its unchanged name and a new address at revision 0. A now reads Original Gym again. [Observed output](evidence/go9/overwrite.txt). The same-branch stale revision is rejected by [desk.sql](../tests/db/desk.sql). The branch revision protects the address and hours, while the [name update](../supabase/migrations/20261221001900_desk.sql) targets tenant_settings without a tenant revision. Require an atomic shared-name conflict check and a two-tab regression before enabling multi-branch edits. No unauthorized cross-tenant access demonstrated.
2. **Session latency at 1,002 members.** A gym with 1,001 extra active members failed to render Today within 20 seconds. A grant query was active for over 63 seconds while cleanup waited. A separate [runtime role reproduction](evidence/go9/session.sql) with two owner grants timed out after [25 seconds](evidence/go9/session-timeout.txt). A [second run](evidence/go9/grants-repeat.txt) also timed out. This diagnostic cap is specific to the test. After the other suites ended, [the same query](evidence/go9/session-idle.txt) completed in 796 ms. The stack includes portal_branch, allowed, grants_for_actor and scope. Inspect repeated permission evaluation in the [session query](../server/access.ts#L717) and repeat under controlled load before release. The stack alone cannot establish the entire cause. An earlier attempt timed out at MFA before seeding.
3. **Database provenance.** [Version comparison and privileges](evidence/go9/database.txt) show 44 files, 38 recorded versions and six missing entries, including owner_directory. Function presence and the trial guard marker cannot establish exact schema parity. Compare full definitions and permissions with a fresh replay, then review a reconciliation plan before modifying any ledger. Avoid blind replay on an existing DB.
4. **Forgot Password is absent.** [Login](../app/login/login.tsx) and [access dispatcher](../server/access.ts) contain password sign-in, signup confirmation and MFA. No reset request or new-password completion flow was found. Backup TOTP still requires the password. A signed-out owner who forgets it cannot self-recover here. Lost authenticators require separately verified help. Require an approved recovery path, expiry, one-use, session revocation and abuse protections before claiming recovery coverage.

## Database and security evidence

- [Clean replay](evidence/go9/replay.txt) used `GYMOS_GO9=1 python3 scripts/test_lifecycle.py` inside a new network-isolated PostgreSQL container. All 44 migrations, 21 rollback suites and both delivered/renewed and cancelled/refunded lifecycle journeys passed. The combined automation suite exercises deferred settlement and was skipped. Existing local mail_scheduler and monitor_capacity initially failed against 7 daily and 14 monthly reservations. Both passed with prior reservations isolated within rollback and unchanged on the fresh database.
- 77/77 ordinary gymos tables have RLS enabled. The seven sampled functions granted runtime execution and denied anon and authenticated direct execution. Policy evidence comes from branch_matrix, grants, identity, revocation, session_guards and operations. The [matrix](../tests/db/branch_matrix.sql) includes 1,002 rows with a 1,001-row export sentinel. That directory query does not exercise session loading.
- The local environment restarted during testing. Three interrupted owner fixtures and one platform test identity were cleaned up using the fixture teardown logic. Earlier temporary logs were lost. All twelve fixture scripts below were repeated successfully. See [rerun output](evidence/go9/fixtures.txt).

|Local script under scripts/test_*.py|Observed passing assertions|
|---|---|
|core, core_branches|Hours, booking, conversion, manual receipt, close, two-branch starts and scoped admission|
|members|Quota race, stale write, archive, restore cap, transfer denial and expiry|
|contracts, attendance|Eligibility, resume, cancellation, freezes, override audit, replay and checkout|
|finance, reports|Split allocation, refund race, rollback, adjustments, dues and midnight reconciliation|
|fitness, portal|Trainer publication race, private access, replacement, profile link, archive and revocation|
|website, engagement|Draft isolation, stale writes, enquiry, consent, renewal retries, Mailpit and bounce|
|onboarding|Slug race, activation replay, MFA, scope and branch cap|

## Performance and accessibility

[52-member trace](evidence/go9/small.txt) from `python3 scripts/test_owner_shell.py 3429 go9`. Five full navigations per cell in one Chromium context, 390 first, until the first metric, member button or Daily trend heading became visible. These numbers include authentication, hydration and Playwright scheduling. Rerun the larger case with `go9-large`. Use only a local test server. Other suites were active during sampling.

|Screen|390 px median / max, ms|1440 px median / max, ms|
|---|---:|---:|
|Today|2,380 / 14,109|2,359 / 2,397|
|Members|2,416 / 2,434|3,421 / 3,488|
|Reports|2,978 / 4,097|2,952 / 2,990|

[1,002-member rerun](evidence/go9/large.txt) after other suites ended passed all 30 navigations. Median 1,357.5 ms, nearest-rank p95 1,426 ms, maximum 1,505 ms. Conditions changed between runs. The branch size alone cannot explain the earlier timeouts. Recheck at fixed concurrency and database statistics with production-like activity before sign-off.

The first two Today samples exceeded 14 seconds. These small samples cannot establish a hosted percentile. Eight platform API operations returned medians of 94.3–121.4 ms across four calls each. [Platform trace](evidence/go9/platform.txt) includes 390 px keyboard navigation, reduced motion, disabled refresh, injected 503 and recovery. API duration and browser rendering are measured separately.

The [owner checker](../scripts/check_owner_shell.mjs) inspects horizontal document overflow and axe tags wcag2a, wcag2aa and wcag21aa. The Reports matrix passed at 320, 390, 768 and 1440 px in both themes. Browser emulation cannot certify screen-reader usability, physical devices, every dialog, native camera behavior or WCAG compliance.

## Quality gates

[Static checks](evidence/go9/static.txt) passed lint, type generation, TypeScript and 360 unit tests in 32 files with `corepack pnpm exec vitest run --exclude '**/*billing*'`. Vite warned about a future config loader change. [28 Playwright checks](evidence/go9/e2e.txt) passed on desktop Chromium and emulated Pixel 7 including origin and host checks, CSP hydration, marketing, pricing display, responsive shell and keyboard behavior. The original production build completed all 38 static pages.

## Owner feature matrix

The [browser assertions](../scripts/check_owner_shell.mjs) and [fixture checks](../scripts/test_owner_shell.py) identify the tested actions. [First six stages](evidence/go9/owner-first-six.txt) and [additional owner runs](evidence/go9/owner.txt) record outcomes. A process termination after Finance required a separate disposable fixture for the last three stages. Stage-level coverage does not establish uninterrupted completion.

|Area|Observed evidence and limits|
|---|---|
|GO-0 / GO-1 navigation|Mixed grants, branch selection, reload, denied deep link, focus restoration and retry. Manager and reception checks cover selected workflows.|
|GO-2 Today and Reports|Negative ₹50.25 day, ₹149.75 weekly net, ₹150.25 dues, 22 ending, renewal paging, due leads, no CRM and date handoff. Midnight coverage uses fixtures.|
|GO-3 Members|52 records, ties and all three pages, task counts, due sort, filtered export, detail and focus. No unrestricted cross-branch transfer.|
|GO-4 Memberships and attendance|Plan creation, membership request, cancellation, freeze, resume, visits and checkout. Camera checks require separate portal evidence.|
|GO-5 Manual finance|Split receipt and uncertain response retry. SQL confirms two allocations totalling ₹300.25 against one payment. Expense payment, prior month close and role limits checked. UI still limits payment of older expenses and split allocations to the loaded page.|
|GO-6 Staff and Settings|Branch address, Monday and Sunday hours, stale same-branch save, trainer invite and cancellation, assignment changes, three retired assignments, removal and expired navigation passed. Shared name failed across branches.|
|GO-7 Website, leads, email|Public snapshot versus draft, enquiry, restore, unpublish, contact, trial and registration. SQL verifies one linked member. Consent and verified Reply-To changed and removed. 18 mocked email layouts checked separately. No hosted delivery claim.|
|GO-8 Setup and subscription|Expired signup OTP, resend, draft resume, logo, single trial, first manually paid membership, backup authenticator, restricted access and selected-branch export. Member signup verified separately.|
|GO-8 Support|Ticket creation, reply, close, privacy review request and suspended route/API denial. Ticket submission alone does not fulfil a privacy request.|

## Cross-role and platform regression

- The [full local Auth run](evidence/go9/owner.txt) passed 324 foreign-branch HTTP denials, 68 for the owner and 64 each for member, reception, manager and trainer. [Assertions](../scripts/branch_access.py) check that the foreign member revision and audit count did not change. MFA, mixed grants, revoked platform access, trainer note privacy and role escalation checks passed.
- Member portal, scoped service worker, camera denial, simulated QR scan, rotation, replay, expiry, manual check-in race, offline behavior and revocation passed. Staff registration through invoice and manager hours passed. CSV and XLSX allowed 1,000 rows and refused 1,001. The website API 422 followed a deliberately malformed [image fixture](../scripts/check_members.mjs#L325).
- Thirty dashboard HTTP reads with six workers across one owner and two member sessions preserved snapshots at p95 266.1 ms. This excludes full page navigation and applies only to the small Auth fixture.
- Platform shell keyboard navigation, theme persistence, geometry and targeted axe checks passed through 320–1440 px. Overview matched API and independent SQL totals. A simulated 429 retained the last successful timestamp. Support reply and close, sales filters and trial race, historical search and audit paging, mail capacity parity and second-tab sign-out passed. [Platform evidence](evidence/go9/platform.txt).
- Initial platform Gyms and Subscriptions runs saw global counts change by one during parallel tenant creation and removal. Their unmodified assertions require a stable global dataset. Gyms passed separately, including one suspension and one restoration. Subscriptions passed layout and pricing but the revoked catalog check returned 429 on loopback request 121. After natural quota expiry the entire unchanged suite passed, including revoked access and unchanged catalog. No limits were modified. Final local counts for tenants and Auth users created during this run were both zero.

## Reproduction

Use a local production build and loopback Supabase only. Run the authenticated suites sequentially. The administration scripts save screenshots relative to their working directory. Use a scratch directory with links to scripts, node_modules, package.json and supabase to preserve existing galleries.

```sh
corepack pnpm build
# In a separate terminal
node_modules/.bin/next start -H 127.0.0.1 -p 3429
# In the test terminal
GYMOS_GO9=1 python3 scripts/test_lifecycle.py
python3 scripts/test_owner_shell.py 3429
python3 scripts/test_owner_shell.py 3429 go7
python3 scripts/test_owner_shell.py 3429 go8
python3 scripts/test_owner_shell.py 3429 go9
node scripts/check_onboarding.mjs 3429 --go8
node scripts/check_onboarding.mjs 3429 --member
python3 scripts/test_auth.py 3429
python3 scripts/test_monitor.py 3429 --sa10
for suite in gyms pricing sales support monitor records
do
  python3 "scripts/test_${suite}.py" 3429
done
docker exec -i supabase_db_gymos psql -U supabase_admin -d postgres -XqAt <docs/evidence/go9/overwrite.sql
# A statement timeout here is a failing performance check.
docker exec -i supabase_db_gymos psql -U supabase_admin -d postgres -XqAt <docs/evidence/go9/session.sql
```
