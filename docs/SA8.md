# SA-8 · Email, audit and account

24 December 2026 · staging-app · local changes over 812b59b

[Review ZIP](../design/sa8/GYMOS-SA8-review.zip) · [Gallery](../design/sa8/index.html) · [Email](../design/sa8/email-1440-light.png) · [Audit](../design/sa8/audit-320-light.png) · [Account](../design/sa8/account-390-dark.png) · [Sign out](../design/sa8/sign-out.png)

## Platform workflows

- Email uses emailCenter with audience platform and command read. Queue totals cover both queues. Delivery outcomes cover jobs created in the last 30 days. Rolling 24-hour and 31-day reservations use the server's allocation and status. Existing reservations can remain when the current cap is zero. Zero allocations have no progress bar. The scheduler and monitor report the last recorded timestamps in IST. No delivery, retry, budget, recipient or preference controls are exposed.
- Audit uses operations list on audit. Newest events appear first with a 20-row page and lookahead. Expand Event details for the action, operator and optional target. Reasons appear when recorded. Opening or refreshing page one adds an audit event. Concurrent writes can shift offset pages. No audit filters or export.
- Select the profile then Account. The existing platform session gate supplies the role and count of verified TOTP factors. The drawer shows neither identifiers nor secrets. Sign out offers cancellation and confirmation. Successful logout clears the host cookie, notifies listening tabs and redirects to login. The drawer uses the shell session snapshot. Access is rechecked by the backend on protected requests. Other devices are outside this local-session sign-out.

## Evidence

- [Build](evidence/sa8/build.txt), [typecheck](evidence/sa8/typecheck.txt), [lint](evidence/sa8/lint.txt), [374 unit cases](evidence/sa8/test.txt), [28 browser cases](evidence/sa8/test-e2e.txt) and [20 restored SQL suites](evidence/sa8/database.txt) passed. tests/db/monitor_capacity.sql exercises paused, ready, 80 percent and exhaustion in each rolling window, reservation aging and expiry in rollback.
- [Authenticated monitoring](evidence/sa8/auth.txt) verifies MFA, grant revocation, SQL capacity parity, private field exclusion, rejected platform writes, audit detail, logout cancellation, cross-tab denial and rejection of the old session. All three views passed Chromium geometry and axe checks at 320, 390, 768, 1024, 1280 and 1440 px in both themes. Confirmation was also scanned. [37 PNGs and the review ZIP](evidence/sa8/gallery.txt) verified.
- [Full regression](evidence/sa8/regression.txt) passed including 324 cross-branch denials, MFA recovery, live grant revocation, support round trip and Overview. The local mail budget was paused during browser verification. Other capacity states were exercised in SQL. No provider delivery, physical device, hosted rollout or production readiness claim.
- Reproduce with corepack pnpm lint, typecheck, test, build and test:e2e separately, then bash scripts/assurance/run.sh restore. With loopback Supabase and the compiled app on 127.0.0.1 port 3430, run python3 scripts/test_monitor.py 3430 and python3 scripts/test_auth.py 3430.

No migrations or backend changes. Razorpay and Supabase Free limitations remain deferred. Stop before SA-9.
