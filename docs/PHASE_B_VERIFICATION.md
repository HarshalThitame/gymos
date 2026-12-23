# Phase B · local verification, 22 December 2026

Baseline 78111f4 with Phase A documents. Phase B local work is ready for review. No Phase C changes or hosted rollout. This report supersedes the two local harness holds in TEST_COVERAGE_MATRIX.md. The historical Phase A catalog and readiness classifications are preserved.

## Decisions and proof

|Boundary|Change or retained control|Observed evidence|
|---|---|---|
|Session|02200 bind_session rejects empty and malformed proof and null legacy bindings|tests/db/session_guards.sql checks initial proof, host, expiry, ban, rotation and end. scripts/test_auth.py replayed pre-MFA and logged-out cookies and observed denial|
|Mixed roles|02200 grants_for_actor applies the existing owner/manager MFA requirement to all active roles in that gym|tests/db/identity.sql sees no lower grants before elevation and separates the same actor's roles across branches after MFA|
|Staff removal|02200 trigger expires unused matching staff invitations when the branch grant is removed|tests/db/desk.sql rejects last owner removal and redemption of a second invitation after removal. scripts/test_auth.py verifies suspended reception loses access with its current cookie|
|Scope|Reject invitations on platform and accounts hosts. Check live subscription permission even when checkout is unavailable|scripts/branch_access.py runs 46 cross-gym HTTP cases on a valid second branch. All returned 403 with no-store and generated request IDs. The target member stayed active at revision 1 and no target tenant audit row appeared|
|Branch and member privacy|Synthetic plan for two branches per gym, with owner, manager, reception, trainer and linked member per branch|tests/db/branch_matrix.sql checks 20 identities. Roster and reports work on authorized branches. Other-branch roster, exports, creates, reports, attendance and finance fail. Member projections omit restricted fields. Trainer remains denied|
|Admin and support|Platform and gym scopes remain separate|tests/db/operations.sql checks actor and ticket attribution on both reply and close. Auth browser support round trip and platform directory denial passed|
|Entitlements|Directory, finance, attendance, contracts, leads, site, reports and pass close on expiry. Owner billing recovery remains readable|scripts/test_auth.py checks expired trial and zero cap. scripts/test_members.py and test_billing.py cover quota races and downgrade. Reception refund denial produced no command row|
|Diagnostics|Only exact JSON media type accepted. lib/access-errors.ts distinguishes known outages from permission errors. app/api/access/route.ts emits server-generated failure IDs|tests/access-errors.test.ts checks mapping and safe text. tests/e2e/access.spec.ts checks replacement of client request ID and no-store. No live provider outage simulated|
|Files|Keep private uploads disabled. Site branding remains separate|scripts/test_website.py and authenticated browser cover drafts, publication, media and expiry. Private storage policy and subject requests remain as specified in SECURITY.md|

The 46 denials comprise deskAdmin 5, members 8, contracts 6, finance 7, attendance 7, leads 2, website 6, subscription 4 and reports 1. These test one authenticated owner against a different gym. The same-gym branch and role matrix runs at SQL level. Neither count means every operation was exercised as every role over HTTP. See [command boundaries](RBAC.md) for the complete mapping and [database notes](DATABASE.md) for migration recovery.

## Verification record

Tests ran with existing dependencies in a temporary copy. The isolated stack used PostgreSQL 17.6, GoTrue v2.195.0 and Mailpit v1.30.2, synthetic users and local-only host ports. A temporary relay forwarded /auth/v1 to GoTrue. Temporary adapters supplied fixture settings, redirected fixed test ports and docker exec calls to disposable services and served the repository confirmation template. No app authorization logic was stubbed. The checkout retains the original fixed local harness guards. The first browser attempt started before the server was listening. The complete run after readiness passed.

|Command or check|Observed outcome|
|---|---|
|eslint . --max-warnings=0, next typegen, tsc --noEmit, next build|Passed with existing local binaries. Full app build, no demo export|
|vitest run|189 passed across 18 files|
|playwright test --workers=2|28 passed across Chromium desktop and mobile emulation|
|python3 scripts/test_auth.py with local server port|Passed login, cookie, MFA recovery, protected desk, two member identities, QR replay and scan/manual race, support and access checks|
|node scripts/check_onboarding.mjs with local server port|Passed email OTP via Mailpit, MFA, save/resume, trial retry and branding|
|python3 scripts/test_engagement.py|Passed assignment, consent, deduplication, lease, retry, local delivery and simulated bounce after migration|
|Remaining scripts/test_*.py|onboarding, members, contracts, finance, attendance, reports, website, portal, billing and billing_webhook passed. Webhook used synthetic signatures|
|bash scripts/assurance/run.sh pilot|Passed clean 22-migration setup, permissions and synthetic flow rollback|
|bash scripts/assurance/run.sh restore|Passed checksum, restored rows, logo, journal and all nine tests/db suites including expanded branch matrix|
|bash scripts/assurance/run.sh 60|2,000 synthetic tenants, 100 clients, 3,024 transactions, zero failures. 2,380 reads p95 below 11 ms and 644 visits p95 below 32 ms. Visit count and ledger verified|

## Remaining boundaries

No known unresolved critical or high isolation finding in the exercised local scope. This is not production security certification. No hosted migration, ingress or provider validation. Existing unconsumed invitations from removals before 02200 need a separate review before rollout. Trainer assignment checks belong to D. Private objects require implementation and policy tests before enablement. Hosted billing and mail, monitoring, operational recovery, full regression and release approval remain gated. The Phase I checklist stays unsigned.
