# Phase 16 · Pilot decision · 21 December 2026

**NO-GO for real gym data.** Local evidence covers the current working tree on staging-app 9d3899c including uncommitted Phases 14–16. The production checklist remains open. There was no hosted change or external transaction.

## Findings and retests

- High priority, session lifecycle. The previous host binding checked session existence without an independent database deadline or account ban check. Logout depended on Auth reachability for server revocation. Added live checks, host-scoped digest revocation and MFA cookie replacement. Transaction fixtures exercise expired and banned denial, host mismatch, legacy re-login, rotation and revocation. The compiled local Auth harness passed login, MFA recovery, logout, revocation, attendance, support and operator flows. No hosted outage simulation.
- Medium priority, browser response policy. Added per-document script nonces, frame denial and resource restrictions on regular app routes. Fresh policy and successful interaction verified in desktop and mobile Chromium.
- Test regression. The unconfigured admin page returned 404 while the test expected a configured access message. Separate expectations passed both with and without local credentials. No authorization was removed.
- No unresolved Critical or High defect identified in the exercised paths. No independent external assessment, exhaustive path coverage or production clearance is implied.

## Evidence matrix

| Area | Observed locally | Remaining evidence |
|---|---|---|
| CI | Frozen offline install in a clean snapshot, lint, strict typecheck, 180 unit cases, app build, 28 Playwright cases both configured and clean, demo-only export manifest. Source and browser pattern scan found no matches. | Hosted CI for a future approved commit, independent review and provider credential procedures |
| Access | 18 migrations, 61 RLS tables, seven SQL suites including pooled context clearing, revocation, worker privileges and operator isolation. Ten Python feature suites passed. | Staging ingress, role changes with real operator procedures, recovery for lost factors and independent review |
| Billing | Synthetic duplicate and invalid webhook delivery, signature overlap and retirement, retry, older event, quota, reversals, split payments and concurrent refunds passed. | Phase 13 successful subsequent renewal is still pending under the provider billing-cycle restriction. No live settlement or provider rotation performed. |
| Data and privacy | Restricted export, import, public form, consent and opt-out fixtures passed. Local storage contained zero buckets and zero objects. | Account deletion, retention, minors policy, signed object access if introduced, final terms, qualified Indian privacy and tax review |
| Recovery | [Isolated restore](restore.txt) restored 2,000 gyms and 2,099 issued invoices with 20,990,000 paise allocated. Rechecked every gymos table count, embedded WebP bytes and pre/post-backup revocations. Verification took 2 seconds on tmpfs. | Automated hosted backup and PITR coverage, independent object backups if applicable, measured hosted RPO/RTO, monitoring, on-call escalation and incident communications |
| Experience | Responsive axe, keyboard, reduced motion, synthetic camera, offline fallback and support round trip passed. [Five local mobile contexts](mobile.txt) gave p75 paint 184 ms, observed tap duration 40 ms and shift sum 0. | Physical device, manual screen-reader walkthrough, field metrics and customer support readiness |

## Local database load

[900-second workload](load-900s.txt) used 2,000 gyms, 100 database clients and a 50 TPS target with half of requests directed to one gym. The isolated Phase 15 baseline completed 45,297 transactions with zero pgbench failures. Per-transaction logs recorded 36,312 scoped reads with p95 below 11 ms and 8,985 visit pairs with p95 below 27 ms. The visit row count matched. Per-script pgbench summary counts differed slightly from the logs. This result uses the logs for the split.

The wrapper exited 127 after the SQL checks because I edited its file during execution. The original log also includes skipped default pgbench vacuum targets. The final wrapper disables that default vacuum and checks the transaction logs against stored visit counts. A [60-second rerun](load-60s.txt) on the upgraded schema exited zero with 2,840 transactions, no failures and 535 matching closed visits. It measured p95 below 20 ms for reads and 52 ms for a manual check-in plus checkout. These are paced database calls on local tmpfs with synthetic Auth tables. Repeat the full 15 minutes through the intended staging stack before relying on capacity estimates.
