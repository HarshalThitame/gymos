# Phase H · local verification · 22 December 2026

## Candidate and migration check

Branch staging-app, base 78111f4 plus uncommitted A–H work. The [candidate manifest](evidence/phase-h/candidate.sha256) identifies source and test file contents, including untracked work. Run `sha256sum -c docs/evidence/phase-h/candidate.sha256` from the repository root. This is a local evidence label. No release tag or commit was created.

The sorted versions of all 30 repository migrations matched the running local Supabase and hosted staging histories through 20261222045503. No additional migration was needed. Staging was read only. Version comparison does not detect manual schema drift.

## Linked business journeys

Run `python3 scripts/test_lifecycle.py` with Docker and the local Supabase database image. CI uses PostgreSQL 17. The script creates its own database on tmpfs with networking disabled, loads synthetic Auth tables and all migrations and stops the temporary container on exit. Each case has one gym, a second isolation fixture and one continuously tracked member from conversion onward.

- Both paths repeat the public enquiry, book a trial, race conversion, deny unpaid admission, replay issuance and payment, check in once, check out, accept member and trainer invitations, assign the trainer and verify the published nutrition plan through the member role. The queue stays empty until consent. Competing scheduler calls create exactly one job.
- Success validates the recipient, simulates an accepted mail and duplicate delivery acknowledgement, then pays for a consecutive period. Assert two payments, one visit, one notification log, 20,000 paise net and an empty renewal queue.
- Cancellation occurs after claim. Preparation suppresses stale mail. A replayed full refund restores 10,000 paise due and zero net collections. New admission fails. The first harness run expected the wrong SQL error for an unconfirmed receipt. The fixture now checks the actual P0409 conflict. Both complete cases passed on a fresh database.
- The linked tests use restricted SQL functions and synthetic provider acknowledgements. Separate real local Auth, browser, webhook and Mailpit suites verify their respective boundaries. No real customer mail or charge was initiated.

## Regression evidence

|Area|Observed result|
|---|---|
|Static checks and application|Lint, strict types, 243 Vitest cases in 22 files, production build and browser asset credential scan passed. Public demo rebuilt separately without development environment files. Only the home page was exported besides framework internals. Export scan passed.|
|Browser|28 Playwright desktop and mobile cases passed. Separate loopback journeys covered owner verification, MFA and resume, tenant provisioning, member email verification, marketing consent, demo throttling, membership, partial and final receipts, cancellation, camera refusal, QR, offline states and axe checks.|
|Access and privacy|Real local Auth checks passed 67 foreign-branch denials, six dashboard roles, trainer note privacy, revocation and expiry. Export allowed 1,000 rows and refused 1,001.|
|Worker and ledger|Signed fixture webhook replay and payload conflict, missed and out-of-order billing events, reversal, outbox concurrency, settlement discrepancy, alert recovery, retry exhaustion, rejected/repeated receipt replay, lease expiry, opt-out, Mailpit and bounce checks passed.|
|Recovery|Starter, Growth and Professional pilot passed. Isolated 2,000-tenant restore verified archive checksum, table counts, logo bytes, revocation replay, ledger equality and 11 SQL suites. Timed local restore and checks took six seconds. This excludes backup creation and infrastructure provisioning.|
|Mobile lab|Five fresh Chromium Pixel 7 contexts on loopback. Observed p75 paint 224 ms, layout shift 0 and maximum sampled interaction 40 ms. Local samples do not establish field Web Vitals or manual screen-reader usability.|

Run the database checks with `bash scripts/assurance/run.sh pilot`, `bash scripts/assurance/run.sh restore` and `bash scripts/assurance/run.sh 900`. The [suite summary](evidence/phase-h/suites.txt) covers additional Python fixtures. The isolated Python runs used temporary copies pointing psql at a separate container and the mail test at its private Unix socket. Mailpit stayed on loopback. Authenticated browser checks used synthetic users on the existing local Supabase stack. No production database was targeted.

## Load and application checks

[Full 900-second log](evidence/phase-h/load-900s.txt). The isolated PostgreSQL workload used 100 restricted-role clients, 2,000 synthetic tenants and a target of 50 transactions per second. Half the requests targeted a single gym. It processed 45,125 transactions at 50.14 TPS with zero failed transactions. The per-transaction log showed 36,173 scoped reads with p95 below 11 ms and 8,952 manual check-in plus checkout transactions with p95 below 29 ms. Both met the local 500 ms and 1,000 ms thresholds. The final database checks matched all 8,952 visits, no open visits, tenant markers, RLS, and equal receipts and allocations of 20,990,000 paise each.

The pgbench per-script summary listed 36,129 reads and 8,950 visits, 46 fewer than its overall total. The cause remains unverified. The harness uses the individual transaction logs for counts and latency buckets. These sum to the reported overall total and the visit count agrees with SQL. The retained report includes both summaries. Temporary per-transaction logs expired with the test container.

Separately, 30 authenticated dashboard requests across three live local sessions and six HTTP workers returned matching role, branch, metrics, days, rows and cursors with p95 356.1 ms. This small application sample is separate from the 100-client database test. No hosted load test was run.

## External evidence still required

The GET-only Razorpay check found zero test subscriptions with two verified paid periods. Hosted staging had two paid periods across separate agreements, zero consecutive periods, one event in review, nine undisposed outbox rows and no worker completion records. Keep the Phase E and F holds. External scheduled delivery, alert acknowledgement, independent settlement, hosted recovery and hosted load evidence remain open. No external deployment or proof of production readiness is implied. Hold Phase I.
