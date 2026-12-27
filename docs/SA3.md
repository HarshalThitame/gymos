# SA-3 · Platform Overview

24 December 2026 · staging-app · local changes over 812b59b

[Open comparison gallery](evidence/sa3/index.html) · [Light](evidence/sa3/1440-light.png) · [Dark](evidence/sa3/1440-dark.png) · [Review ZIP](../design/sa3/GYMOS-SA3-review.zip)

The authenticated admin host opens Overview after the existing session and MFA gate. Subscriptions, Sales, Support, Audit and Email remain separate. The local production build uses real Supabase Auth, TOTP, PostgreSQL and the application API with synthetic local records. No production business figures appear in the captures. The Concept D reference images contain illustrative data.

## Calculation and evidence map

The source contracts are [dashboard](../supabase/migrations/20261222045503_dashboards.sql), [operations](../supabase/migrations/20261221001600_operations.sql), [response validation](../features/dashboard/schema.ts) and [server access](../server/access.ts). The client validates daily order, range and total before rendering.

|Display|Authorized source|Meaning|
|---|---|---|
|Last updated|platform dashboard asOf|Last successful dashboard statement in IST. Other widgets have independent responses.|
|Total gyms|metrics.gyms|All registered tenants, including suspended gyms.|
|Current MRR|metrics.mrr|Server aggregate in paise. Running, uncancelled mandates for matching active plans with unexpired paid access. Annual prices divided by 12 before rounding the aggregate. Suspension alone does not stop billing. Display divides by 100 once.|
|Active trials|metrics.trials|Trialing subscriptions with a future end.|
|Recurring gyms|metrics.recurring|Count of mandates qualifying for MRR under the existing service rules.|
|Attention required|metrics.pastDue, suspended, openTickets|Past-due subscriptions, inactive tenants and unclosed tickets. Informational because exact list filters are unavailable.|
|Registration chart and summary|days, metrics.registrations|IST tenant creation dates, zero-filled. Summary shows the latest three dates. Table includes every selected date.|
|Paid conversions|metrics.conversions|Sales leads converted during the selected period.|
|Observed failed invoices|metrics.observedFailedInvoices|Distinct account and invoice pairs from linked payment failure events observed during the period. Null means unavailable. No inference about collections or failure rates.|
|Sales overview|operations list sales summary|Full grouped stage counts before pagination, scaled to the largest count. Missing groups in a populated summary are zero. Null summary with empty rows is an empty pipeline. A missing aggregate with rows is unavailable.|
|Support overview|operations list support rows|First three by latest update. Subject, gym slug and open or closed status. Selecting a subject focuses the corresponding Support record when still on page one.|

The default period is 30 days to match Concept D. Both 7 and 30 include today in IST and use an exclusive upper boundary at the following midnight. Only registrations, conversions and observed failures are period figures. No revenue history, percentage change or forecasts are derived. Quick actions navigate to existing authorized workflows. Mobile Sales is accessible through More, Quick actions and Sales overview.

## Visual review

|Width × height|Light viewport|Dark viewport|
|---|---|---|
|1440x960|[Light](evidence/sa3/viewport-1440-light.png)|[Dark](evidence/sa3/viewport-1440-dark.png)|
|1280x800|[Light](evidence/sa3/viewport-1280-light.png)|[Dark](evidence/sa3/viewport-1280-dark.png)|
|1024x768|[Light](evidence/sa3/viewport-1024-light.png)|[Dark](evidence/sa3/viewport-1024-dark.png)|
|768x1024|[Light](evidence/sa3/viewport-768-light.png)|[Dark](evidence/sa3/viewport-768-dark.png)|
|390x844|[Light](evidence/sa3/viewport-390-light.png)|[Dark](evidence/sa3/viewport-390-dark.png)|
|320x640|[Light](evidence/sa3/viewport-320-light.png)|[Dark](evidence/sa3/viewport-320-dark.png)|

The gallery pairs the approved reference with the full dashboard at each width. Full pages use an expanded height so sticky navigation stays at the bottom. Original viewport screenshots preserve device height. The operational header retains SA-2 account and theme controls. It omits unsupported search, notification and prototype tools. The evidence label is near the chart so it cannot be mistaken for part of current MRR. The chart reflects the actual local registration distribution.

## Scope and changed files

- Application changes in components/management/controls.tsx and features/operations/{platform.tsx,desk.tsx,overview.tsx,overview.css,analytics.ts}. The existing shared shell and management tokens remain in use.
- Verification in tests/{overview.test.ts,db/operations.sql} and scripts/{test_auth.py,check_shell.mjs,check_operations.mjs,check_revocation.mjs}. The operations test retains the prior pagination work.
- Tracking in PLANS.md and docs/{ARCHITECTURE,DESIGN_SYSTEM,PROGRESS,ROADMAP,UI_HANDOFF,SA3}.md. Captures, reference copies, gallery and logs in docs/evidence/sa3. Review archive in design/sa3. Existing SA-2 and exploration files are retained. No migration, package, API, auth policy or provider change.

## Local reproduction

Use the local Supabase project with synthetic data and the repository toolchain. Run corepack pnpm lint, typecheck, test, build and test:e2e as separate commands. Use bash scripts/assurance/run.sh restore for the isolated database run. Start the compiled server on 127.0.0.1 port 3430. Run GYMOS_SHELL_SHOTS=docs/evidence/sa3 python3 scripts/test_auth.py 3430. The browser harness expects a local example pipeline and recent tickets for the populated widget cases. Avoid repeated full runs inside the existing throttle window. The harness sends disposable sessions through stdin. No session credentials are included in the package.

## Remaining dependencies and limits

No backend extension is needed for the delivered analytics. Dedicated attention filters, ticket lookup beyond page one, historical MRR and complete invoice-failure coverage have no equivalent contract used here. The separate operations calls return more fields than Overview displays. See [architecture](ARCHITECTURE.md) for request and authorization behavior. Revocation becomes visible on a protected request or a session recheck. There is no background polling.

Local Chromium and automated axe scans do not establish physical device, assistive technology, Safari, Firefox or hosted behavior. Phase I remains production NO-GO. Razorpay verification and Supabase Free limitations are deferred. No push, deployment or SA-4 work.

## Verification record

|Check|Result and evidence|
|---|---|
|SA-2 baseline|[335 tests across 30 files](evidence/sa3/baseline.txt), original review archive passed integrity check.|
|Static checks|[Lint](evidence/sa3/lint.txt), [Next type generation and TypeScript](evidence/sa3/types.txt) and [exit codes](evidence/sa3/checks.txt).|
|Unit|[341 tests across 31 files](evidence/sa3/unit.txt), including six new checks for IST rollover, missing evidence, daily data integrity, aggregates and ticket minimization. Vitest prints a future config loader warning.|
|Production|[Optimized Next build](evidence/sa3/build.txt) compiled /admin and [28 Playwright cases](evidence/sa3/browser.txt) passed.|
|Database|[Network-isolated restore](evidence/sa3/db.txt) matched 77 table digests and ran all 15 suites. [Operations assertions](../tests/db/operations.sql) cover independent metrics, ₹915.58 monthly equivalent for the fixture, ₹0 after mandate exclusions, deduplicated observed failures, null evidence, the IST midnight split and unchanged snapshot fields across periods.|
|Revocation|[Live grant removal](evidence/sa3/revocation.txt) in a separate disposable MFA session. [Browser assertion](../scripts/check_revocation.mjs) requires denial text and no remaining navigation, tables, KPI cards or Overview.|
|Comparison|[36 gallery selections](evidence/sa3/gallery.txt) checked in Chromium. The 37 application captures include 12 viewport captures, 12 expanded pages, six pairs of control or overlay states and one 7-day capture.|
|Authenticated browser|[Local MFA and operations evidence](evidence/sa3/auth.txt). Twelve Overview configurations passed geometry, axe, theme persistence and keyboard checks. The script exercises the chart with arrow keys, hover and emulated touch, opens the daily table, MRR explanation and quick actions, checks navigation, and compares 7-day totals and individual rows with the API.|
|Resilience|[Browser scenarios](../scripts/check_shell.mjs) inject a sales 503 and a dashboard 429 only after the main captures. The other panels remain independent. Retry is explicit and the previous successful timestamp survives a failed refresh. No application response is fabricated for the review imagery.|
|Isolation and regressions|The authenticated log covers the pre-MFA gate, owner denial, platform support round trip, email and subscription confirmation, trainer isolation and 324 denied foreign-branch requests across five roles. The website fixture deliberately submits an invalid image and logs HTTP 422.|

The first complete-suite attempt lost the local Next process during portal verification. A later attempt reached the live revocation assertion and exposed an ambiguous status locator. The harness now waits for the specific denial and closes its stdin. All final results above refer to the corrected checks. No access policy or throttling change was made.

One intermediate operations scan reported two contrast findings during a theme switch. The operations harness waits for finite animations to settle before scanning the selected theme, retaining the full axe ruleset. Both the [isolated operations check](evidence/sa3/operations.txt) and the complete final Auth run passed. Contrast during intermediate animation frames remains unverified.
