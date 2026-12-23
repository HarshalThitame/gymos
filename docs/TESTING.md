# Evidence and release gates

For each implementation phase run lint, strict typecheck, Vitest, applicable integration and Playwright suites and production build. Start disposable Supabase from migrations, repeat from previous schema with synthetic records and test recovery. Record commands, commit, environment, observed results, missed tests and defects. Mock adapters only in isolated tests. Require provider sandbox evidence for real integrations.

## Minimum adversarial fixtures

- Gyms A and B with matching local member numbers, two branches, owner A also receptionist B, removed manager, unassigned trainer, two linked members, pending invite and platform admin. Exercise anonymous, expired, disabled and active sessions. Test every read, insert, update, delete, RPC, join, aggregate, file, signed URL issuance, export and worker path. Assert zero unauthorized rows and no side effects under real restricted roles. Reuse a connection and change hosts. Repeat with exhausted entitlement.
- Race two last-slot imports, early renewals, one receipt replay with changed body, two refunds above remaining amount, repeated QR from same member and different members, revoked display, manual vs QR and duplicated jobs. Assert exact counts, balances and audit. Simulate crash between provider success and local commit.
- Test leap year, Jan 31, midnight, daylight changes, freeze across expiry and scheduled renewal. Reconcile charts against posted fixtures. Replay shuffled signed sandbox events and invalid signatures.
- Playwright covers registration → trial → import → invoice → partial payment → activation → entry → renewal → email and cancellation. Verify public draft isolation, opt-out, camera denial, offline, keyboard, screen reader walkthrough, contrast, reduced motion, narrow mobile and desktop.
- Proposed staging load exercise seeds 2,000 synthetic gyms with a hot tenant. Run 100 concurrent sessions for 15 minutes. Target p95 ordinary reads <500ms, check-in <1s excluding network and external providers, error rate <1%, zero isolation or ledger failures. Profile slow queries. Target mobile p75 LCP ≤2.5s, INP ≤200ms and CLS ≤0.1. Distinguish lab results from field data.

## Independent review

Reinspect code, migrations, policy grants, services, UI states and assertions. Classify Critical for exposure or money loss, High for major access or workflow failure, Medium for contained defects and Low for minor polish. Fix verified Critical/High issues in scope with regression tests and rerun. Escalate out-of-scope blockers. No launch with open Critical/High issues.

## Production checklist · evidence required

- [ ] RLS and grant inventory
- [ ] Cross-tenant reads, writes, exports and files
- [ ] Role matrix including inactive trainer
- [ ] Administrator MFA and recovery
- [ ] Webhook verification
- [ ] Duplicate payment and replay tests
- [ ] Private storage policies
- [ ] Secret scan and rotation rehearsal
- [ ] Rate limits and public form abuse
- [ ] Automated backups
- [ ] Isolated restore including objects
- [ ] Account deletion and export
- [ ] Privacy policy and terms
- [ ] Payment cancellation and refunds
- [ ] Qualified Indian privacy and tax review
- [ ] Consent and opt-out
- [ ] Responsive and accessibility tests
- [ ] Monitoring and incident drill
- [ ] Customer support and recovery

## Local identity suite

Use only the isolated local stack after README setup. Python requests, Node and Playwright Chromium are required. To exercise the compiled app, run pnpm build then pnpm start -H 127.0.0.1 -p 3421 in a separate terminal. Use the following commands from the project directory.

```sh
docker exec -i supabase_db_gymos psql -X -U supabase_admin -d postgres < tests/db/identity.sql
python3 scripts/test_auth.py 3421
```

The SQL harness uses the local container administrator solely for fixture setup and SET ROLE. It asserts permissions under gymos_runtime and rolls back fixtures. The integration harness uses local CLI settings to create synthetic verified users, sends login requests through the app, checks the mobile cookie lifecycle and uses a second enrolled TOTP factor after a time-window change. It removes its own fixtures in finally. No production URLs are accepted. Do not interrupt mid-test. Local rate limits can delay immediate repeated runs. Standard CI includes host and denial tests. Docker-backed tests run separately.

## Phase 04 local fixtures

Use the isolated local setup, including the Mailpit template, and run the compiled app on port 3430. Run python3 scripts/test_onboarding.py for independent connection races and node scripts/check_onboarding.mjs 3430 for a mobile browser signup, OTP, TOTP, resume, activation replay, logo and workspace. The latter reads its own synthetic email in Mailpit. The fixtures remove their own gym and account rows. Test messages remain in the local mail sink. Run python3 scripts/test_auth.py 3430 and the Phase 03 SQL checks as regressions. Run only on the isolated local Docker project.

## Phase 05 local checks

After local migrations run python3 scripts/test_members.py for concurrent last-slot requests, stale revision, scope isolation, shared phone warnings, import atomicity, preview fingerprint/replay checks, restore cap, transfer denial and expiry. It uses two local tenants with the same member number, then removes its own fixtures. The existing python3 scripts/test_auth.py PORT harness now also calls check_members.mjs with an ephemeral local owner cookie over stdin after MFA. This checks the live directory on mobile and desktop, file preview, import, export and duplicate re-preview. Set GYMOS_FIXTURE_SHOTS to a private scratch directory for synthetic screenshots. No real member data is required.

## Phase 06 local checks

Apply migrations on the isolated local stack. Run python3 scripts/test_contracts.py for clock, authorization, mocked eligibility, stale pricing, concurrent renewals, schedule shifts, cancellation and archive protection. Runtime sessions cannot call the qualification helper. Only the disposable fixture administrator simulates allocation or owner credit. Run python3 scripts/test_auth.py 3430 against the compiled app for authenticated browser, light and dark axe checks. Standard Vitest covers input boundaries. Standard Playwright checks host isolation.

## Phase 07 local checks

After all eight migrations run python3 scripts/test_finance.py on the isolated local stack. The shared desk_fixture.py sets up two disposable gyms. Check direct table denial, scope, idempotent invoice and receipt replay, changed payload, duplicate reference, mismatched allocation rollback after activation, partial and split settlement, denied credit, adjustment bounds, concurrent refunds, role-based totals, expense retry, archive denial, expired entitlement and reconciliation. Rerun scripts/test_contracts.py and earlier role, onboarding and directory suites. The compiled scripts/test_auth.py 3430 flow checks the mandatory key and exercises /desk/finance from the owner session with synthetic INR values. Confirm fixture cleanup. Do not run against hosted data.

## Phase 08 local checks

After nine local migrations run python3 scripts/test_attendance.py for default-deny tables, cross-gym branch, Starter, Professional, display proof, inactive trial, replay after checkout, pending, frozen and expired states and audited owner exception. Use the compiled server and python3 scripts/test_auth.py 3430 for mobile and desktop desk checks and two disposable Auth-linked members on Growth. The harness seeds the second entitlement and profile links directly in the local fixture. It tests one token with two members, changed and expired codes, unauthorized selection, closed-visit replay, revocation and an HTTP race. Expect one 200, one 409 and exactly one open visit. The expiration fixture moves the server deadline into the past. No physical camera or member linking UI is required.

## Phase 09 local checks

Run python3 scripts/test_reports.py after ten migrations. Check empty dates, leap day, invalid windows, other gym, trial expiry, eligibility, repeat visits, seven-day ending boundary, queued and cancelled renewals. Inspect EXPLAIN ANALYZE on inner date predicates with synthetic data. These are small-table checks, not a load benchmark. Run python3 scripts/test_finance.py for split receipts, adjustments, branch roles and separate refund-day reconciliation at Asia/Kolkata midnight. The compiled python3 scripts/test_auth.py 3430 flow exercises member and reception denial, chart metric selection, accessible daily table, dates, empty state and responsive axe checks. Use local fixtures only.

## Phase 10 local checks

Apply migration 11 locally. Run python3 scripts/test_website.py for Starter denial, Growth activation, grant changes, verified and unverified hosts, foreign branches, stale publication, enquiry visibility, restore and expiry. Run python3 scripts/test_auth.py 3430 against the compiled loopback server for both themes, invalid media, anonymous draft denial, no-store responses, responsive axe, contact and unpublish. GYMOS_FIXTURE_SHOTS optionally records synthetic desktop screenshots in an existing local scratch directory. The upload fixture is a cropped test screenshot. Verify the separate demo manifest before release.

## Phase 11 local checks

Run python3 scripts/test_portal.py for scope, Starter and Professional, stale and replaced codes, revoked access, archive and expiry. Against a compiled loopback server run node scripts/check_onboarding.mjs 3430 --member for email verification and python3 scripts/test_auth.py 3430 for the Growth member flow. The latter uses real local Auth and the owner-issued link, two private projections, a rotating desk token injected as a synthetic video stream, account switching, denial, offline clearing, worker scope, cache and axe checks. If the camera is unavailable, ask reception to check in the member by number at /desk/attendance. Check the current visit before retrying a failed scan.

Synthetic browser evidence at 420px includes the [pass](evidence/phase-11/portal-pass.png), [scanner](evidence/phase-11/portal-scan.png), [attendance](evidence/phase-11/portal-attendance.png) and [receipts](evidence/phase-11/portal-receipts.png). These contain no webcam imagery. The optional check_camera.mjs uses local Chrome and counts live video frames. Only run with explicit webcam consent.

## Phase 12 local checks

Use an isolated stack with no unrelated notification jobs. Run python3 scripts/test_engagement.py. It exercises branch and worker role restrictions, CRM transitions, stale edits, consent, concurrent enqueue, renewal locking, one-day and seven-day windows, changed expiry, lease recovery, 429 and bounce suppression. scripts/check_renewals.mjs injects a controlled transport. It checks the stable key, recipient and text and requires exactly one matching message in local Mailpit. The remote provider receives nothing. Vitest covers timeout quarantine and invalid input. No provider credentials required. Synthetic mail remains in the loopback sink.

The compiled python3 scripts/test_auth.py 3430 flow verifies website → lead → assigned follow-up → history and toggles renewal consent using real local sessions. Screenshots show [mobile leads](evidence/phase-12/leads-320.png), [desktop leads](evidence/phase-12/leads-1280.png) and [member preferences](evidence/phase-12/portal-preferences.png).

## Phase 13

After migration 01400 run python3 scripts/test_billing.py against the disposable local stack. It covers owner scope, expired export, worker isolation, create claims, receipt conflicts, retry delay, duplicate concurrent charge, older invoice, cancellation, quota downgrade and partial state recovery. Run pnpm test for signature rotation, price and provider mismatches, timeout recovery, settlement evidence and refund detection. After pnpm build run python3 scripts/test_billing_webhook.py on free port 3432. It starts and stops a local server with a synthetic endpoint secret. The existing scripts/test_auth.py 3430 flow checks the annual selector and responsive axe results.

Pending sandbox gate. On dedicated test plans run a monthly and annual hosted checkout, reject a wrong merchant, replay and reorder signed deliveries, recover after a worker outage, verify one invoice per period, simulate collection failure and expiry, cancel and downgrade, refund and dispute. Compare provider records and settlement reports against the ledger. Require evidence before phase closure.

For a sandbox cancellation distinguish a successful API submission from final provider closure. For a processed refund with no webhook, run the worker twice and verify the original invoice and payment, one reversal and one refund outbox entry. The worker tests cover pending cancellation submission and API-only recovery. Do not repeat the provider refund to test local deduplication.

## Phase 14

On an isolated local Supabase stack with no other paid mandates, apply migration 01600. Run tests/db/operations.sql with psql as supabase_admin against the local postgres database. The transaction rolls back. The two synthetic running plans contribute 49,900 monthly and 499,900 annual paise. Expect 91,558 paise MRR after rounding once. Excluding a cancellation request and a past-due subscription brings it to zero. Exercise grant removal, suspension, recovery, ticket isolation and sales transitions under gymos_runtime.

Run pnpm lint, pnpm typecheck, pnpm test, pnpm build and pnpm test:e2e. With the compiled app on loopback port 3430, python3 scripts/test_auth.py 3430 includes scripts/check_operations.mjs using ephemeral cookies over stdin. The browser checks the ticket round trip and responsive axe scans. Tests use synthetic records and local Auth only.

## Phase 15

Run tests/db/marketing.sql after local migration 01700. Verify the three available catalog plans, restricted execution, denied direct reads, callback consent and deduplication. Run the normal lint, typecheck, Vitest, production build and Playwright suites. The marketing specs exercise 320px and desktop layouts, light and dark axe, reduced motion, CTA routing, annual pricing, sample interactions and origin denial.

On the isolated local stack run the compiled app on 127.0.0.1 port 3430 and node scripts/check_marketing.mjs. The script checks visible prices and limits against the database, records Chromium resource timing, submits a synthetic demo, checks missing consent and bot input, races retries, verifies throttling and removes only its own lead. The five-minute counters stay active. A local transfer measurement is not a real-device performance benchmark.

## Phase 16 · Repeatable checks

Run all tests/db/*.sql separately with psql -v ON_ERROR_STOP=1 on the isolated local project. Run the ten Python feature suites, the compiled Auth, onboarding, member, marketing and webhook harnesses described above, lint, typecheck, Vitest, build, Playwright and the clean demo manifest check. The admin route spec checks fail-closed rendering without a runtime and anonymous denial with the local configuration. CI also runs python3 scripts/assurance/scan.py .next/static and repeats with out. This pattern scan reports paths only and excludes ignored secrets, Git history and remote systems.

- bash scripts/assurance/run.sh restore runs the synthetic restore and revocation exercise in DEPLOYMENT.md.
- bash scripts/assurance/run.sh 60 runs a short database smoke test. Omit the argument for 900 seconds. Use 100 restricted-role connections over a local socket with 50 target transactions per second, half targeting one gym, 80% scoped reads, 20% manual entry plus checkout. The script checks latency buckets, tenant markers, closed visits, visit counts and ledger totals. The workload excludes Auth and provider calls. Run it on a host with Docker and the local supabase_db_gymos image. Avoid editing the running script.
- node scripts/assurance/mobile.mjs uses the compiled site on port 3000 with five new Chromium contexts. It measures local paint, layout shifts and two taps using PerformanceObserver. These figures cannot establish field Core Web Vitals or assistive technology usability.

See [Phase 16 gate review](evidence/phase-16/review.md). Keep the production checklist open until each control has appropriate deployment evidence.

## Phase 17 · Test data only

Run bash scripts/assurance/run.sh pilot from the repository root with the local Supabase database image available. The script creates an isolated PostgreSQL cluster and runs scripts/assurance/pilot.sql after all migrations. It does not use local or hosted application records. Run pnpm test to check the three CSV files against the actual importer. For browser exercises use the existing compiled local onboarding and Auth harnesses. See [staff exercise](pilot/README.md) and [simulation results](evidence/phase-17/report.md).

The isolated pilot script now checks the grants inventory and tests/db/desk.sql before rehearsal. Exercise owner edits, stale updates, MFA denial, manager permissions, invitation cancellation, role removal and cross-tenant denial. Check all three routes with a real signed-in browser at mobile and desktop widths.
The database CI job runs three isolated PostgreSQL 17 containers without customer credentials. The pilot checks restricted grants, the dashboard and a synthetic inclusive tax policy change before rollback. Restore compares logo bytes in tenant order and rechecks SQL suites. The final 60-second workload is a smoke test only. Use scripts/demo/audit.mjs through the local demo harness for the added views. Run the Auth integration for the support request flow. Hosted mail and real recurring payment proof remain separate.

## Phase B

See [verification record](PHASE_B_VERIFICATION.md). Run scripts/assurance/run.sh restore on isolated fixtures to include tests/db/branch_matrix.sql. The local scripts/test_auth.py harness imports scripts/branch_access.py. It requires an isolated test project with disposable Auth users, migrated DB, mail sink and compiled app. Never point it at customer or shared staging records. Keep provider, database and browser endpoints on the same disposable stack.

## Phase C
On a disposable local stack migrated through 02400 run python3 scripts/test_core.py and python3 scripts/test_core_branches.py, then the existing finance, contracts, members, attendance and engagement suites. Run test_auth.py against a local build for the HTTP role and export boundaries. See [verification](PHASE_C_VERIFICATION.md).

## 22 December 2026 · Phase D

On disposable 02500 fixtures run scripts/test_fitness.py, scripts/test_core.py, scripts/test_core_branches.py and the extended scripts/test_auth.py alongside tests/db and pnpm checks. [Rules and evidence](PHASE_D_VERIFICATION.md).

## 22 December 2026 · Phase E catalog and conversion

Run tests/db/commercial.sql on disposable data through 02700, Vitest phase-e.test.ts and scripts/test_renewal_evidence.py. A synthetic charge does not close the provider gate. [Contracts and evidence](PHASE_E_VERIFICATION.md).

For Phase F use tests/db/automation.sql on a fresh disposable database, scripts/test_billing.py, scripts/test_engagement.py and bash scripts/assurance/run.sh restore. [Evidence and external holds](PHASE_F_VERIFICATION.md).

## Phase G
Run tests/dashboard.test.ts, tests/db/{grants,branch_matrix,operations}.sql, scripts/test_{reports,finance,portal,fitness,onboarding,website}.py and scripts/test_auth.py against a compiled loopback server and synthetic local fixtures. See [dashboard evidence](PHASE_G_VERIFICATION.md).

## Phase H

Run python3 scripts/test_lifecycle.py to replay the linked renewal and cancellation cases in a fresh, network-isolated container. The compiled loopback scripts/test_auth.py also checks concurrent owner and member responses. See [Phase H evidence](PHASE_H_VERIFICATION.md) for the source manifest, workload counts, test boundaries and open evidence.

The local scripts/assurance/check-mail-cron.sh test also installs and removes the staging monitor schedule in an isolated network-disabled database. It checks monitor nonce consumption, access, cooldown, retry and independent mail recovery during an outstanding global incident. The shared signed handler tests reject cross-channel signatures. External Telegram evidence is recorded separately in PROGRESS.md.

### Recurring Test verification
tests/verify-billing.test.ts exercises Test-only GET restrictions, failed evidence, mapping errors, refund and amount mismatches, cross-month pagination, unrelated fixtures, duplicates and reversals. tests/mail-scheduler.test.ts checks signature namespace isolation. The network-disabled scripts/assurance/check-mail-cron.sh fixture exercises role grants, signed wake, repeated consumption, completion proof, discrepancy recording, registration and stop. For hosted results compare [verification runs](../scripts/staging/review-verification.sql) with [monitor status](../scripts/staging/review-monitor.sql). Never simulate a healthy provider heartbeat to test recovery.
