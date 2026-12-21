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
