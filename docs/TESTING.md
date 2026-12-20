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
