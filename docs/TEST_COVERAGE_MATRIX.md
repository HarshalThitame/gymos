# Observed verification · 21 December 2026

Baseline 78111f4957dbf422989446b9aca17cc39137fc62. A git archive with copied existing node_modules, no .env.local or provider credentials, Node 24.20.0, PostgreSQL 17.6. Direct binaries on PATH implement package.json scripts because pnpm was unavailable on PATH. No install. Each pass below is an observed exit zero or successful assertion output.

|Command or suite|Result|Evidence and limits|
|---|---|---|
|eslint . --max-warnings=0|PASS|No lint errors|
|next typegen and tsc --noEmit|PASS|Both exited zero|
|vitest run|PASS|187/187 across 17 files. Vite warned about future native config loading of CommonJS/ESM|
|next build|PASS|Optimized application build, no Vercel production demo flag|
|playwright test --workers=2|PASS|28/28 in 36.8 s. Desktop Chrome and Pixel 7 emulation, access, assurance, home and marketing. Host guards and sample UX, no signed-in full gym journey|
|bash scripts/assurance/run.sh pilot|PASS|All 21 migrations on clean scratch cluster. 3 synthetic plans, 9 members, 6 payments, 300000 paise allocated, 6 closed visits and 3 closed tickets. Tax fixture included. Zero retained tenants|
|bash scripts/assurance/run.sh restore|PASS|2,000 tenants, independent recovered DB, checksum, counts, logo comparison, journal replay, health and eight SQL suites. Script reported 3 seconds, no hosted RTO claim|
|bash scripts/assurance/run.sh 60|PASS|100 clients, 50 target TPS, 3,048 transactions, zero failures. 2,467 reads p95 below 20 ms and 581 visits p95 below 72 ms. Visit count and ledger verified. DB smoke only|
|python3 scripts/assurance/scan.py with built .next/static|PASS|Initial archive invocation lacked Git metadata. Repeated from checkout against temporary assets, 319 files considered, no matching pattern. Limited pattern scan|
|Additional 2×2 SQL fixture|PASS|See SECURITY_AUDIT.md for actual transaction and boundaries|

## SQL and integration evidence

tests/db/desk.sql covers staff and settings mutations. grants.sql checks ACLs, paths and disabled trainer. identity.sql checks multi-role branch grants, tenant FK and RLS. marketing.sql checks callback intake. operations.sql checks suspension, audit, sales and support. preview_hosts.sql checks restricted preview mapping. revocation.sql checks active access loss. session_guards.sql checks cookie binding and invalidation. All eight ran after restore.

The following unmodified scripts ran via python3 scripts/test_NAME.py. A temporary docker command adapter redirected only the harness's fixed docker exec psql calls to a new network-disabled container, fresh auth stubs, local fixture admin and the 21 migrations. The webhook case used another clean cluster with a loopback-only temporary connection to its internal PostgreSQL and the compiled Next server. Test credentials were synthetic.

|NAME|Observed result|Remaining boundary|
|---|---|---|
|onboarding|PASS slug collision, duplicate activation, MFA, scope, branch cap and expiry|real signup and resume|
|members|PASS quota race, archive, restore cap, atomic rejection, RLS, stale edit, transfer denial, expiry|full upload via authenticated browser|
|contracts|PASS clock, scope, evidence, race, shift, resume and cancellation|policy for upgrade and refund|
|finance|PASS replay, rollback, partial and split payments, refund race, credit, debt, midnight, role totals|month-end close and all reversal cases|
|attendance|PASS RLS, plans, proof, frozen, expired, pending, override audit, replay, checkout|physical camera and stale devices|
|reports|PASS empty series, scope, limits, eligibility, repeat visits, renewals, expiry and index probes|large branch distribution and annual view|
|website|PASS isolation, grants, stale writes, enquiries, rollback and expiry|real host publication and cache|
|portal|PASS wrong branch, replacement, stale link, archive, revocation, expiry and plan|two signed-in active members|
|billing|PASS isolation, replay, ordering, recovery, downgrade, reversal|provider settlement and renewal|
|billing_webhook|PASS synthetic invalid signature 400, accepted 204, duplicate 204, conflicting digest 409, one pending row|staging provider delivery|
|auth|BLOCKED for disposable run. Requires a dedicated Supabase Auth admin API, beyond SQL stubs|run isolated signup, logout, MFA and support journeys|
|engagement|BLOCKED for disposable run. check_renewals.mjs binds to 55322 and 55324 already used by the shared stack|use dedicated stack for queue race, opt-out, Mailpit and bounce|

## Coverage rules

Unit files under tests cover attendance, billing, contracts, engagement, env, finance, host, marketing, members, onboarding, operations, pilot, portal, reports, staging, website and worker-guards. tests/billing.test.ts uses provider simulations including rotation, two periods out of order, cancellation and missed payments. tests/engagement.test.ts checks assignment, timeout quarantine and recipient handling. No credit for hosted verification from mocks. Browser scripts scripts/check_*.mjs and assurance/mobile.mjs require additional signed-in fixtures or local services and were not run individually. No commercial launch, hosted restore, external email, real charge, long-duration load or manual device testing.

At each B–G gate run unit, applicable SQL, HTTP, concurrency and integration cases for the changed scope, record expected and actual outcomes and rerun dependent regressions. H repeats all suites against the candidate, including schema/error contract checks, service interruption and restore. Link to the exact commit and preserve redacted evidence.

## Phase H · 22 December 2026

[Local verification and evidence](PHASE_H_VERIFICATION.md) completed on the working tree through 20261222045503. Both linked journeys, 243 unit tests, 28 browser cases, the authenticated regression, 11 restored SQL suites and the 900-second database workload passed. The report records the pgbench summary discrepancy and open provider and hosted evidence. Hold Phase I.
