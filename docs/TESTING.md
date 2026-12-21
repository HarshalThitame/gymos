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
