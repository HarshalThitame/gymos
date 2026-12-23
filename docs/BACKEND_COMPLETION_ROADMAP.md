# Revised backend roadmap · proposal only

This sequence overlays the historical numeric roadmap. A through E were authorized locally. See [Phase C evidence](PHASE_C_VERIFICATION.md). [Phase D evidence](PHASE_D_VERIFICATION.md). [Phase E is in progress](PHASE_E_VERIFICATION.md). F was subsequently authorized. G requires separate approval. Every batch ends in a review. No implicit approval for external writes, deployment, provider changes or live data.

|Phase|Prerequisites|Deliverable and exit evidence|
|---|---|---|
|A Audit|78111f4|Catalog, RTM, local observations, unresolved decisions and this plan for review|
|B Security and access|A approval|Scope below with positive, negative, revocation and plan-limit results|
|C Core management|B, finance decisions|Close IDs 11–22,26–27 per BACKEND_GAP_ANALYSIS.md. Verify CRM conversion through payment and attendance with concurrency and month-close tests|
|D Trainer and fitness|B and stable C member IDs|Assignment intervals, scoped permissions, exercise library, versioned workouts and nutrition, logs, measurements, trends and private notes. Test reassignment and disclosure. Trainer moves into pre-UI scope here|
|E SaaS and integrations|B–D and catalog decisions|Onboarding resume, website publish and rollback, trial caps, checkout, renewal, failure, grace, cancellation and plan change. Collect independent staging facts|
|F Automation|C–E event and consent rules|Exercise reminders, settlement and outbox handling, duplicate and out-of-order events, leases, retries, failed mail, monitoring and recovery. Prove schedules independently|
|G Dashboards and contracts|C–F stable data|Every approved screen linked to an RTM ID, input, response DTO, permissions, errors and contract tests. Verify totals against SQL, pagination, empty and unavailable scenarios|
|H Full verification|G candidate|All unit, database, API, integration, security, race, contract, E2E, agreed load and restore suites on tagged evidence. Include both lifecycle paths|
|I Release candidate|H and staging proof|Review 16 controls, approve business rules and contract versions, record rollback and compatibility policy. Block UI sign-off while required evidence is missing|

## Exact proposed Phase B boundary

1. Establish a disposable Auth, mail sink and SQL environment. Reproduce the two gyms × two branches in SECURITY_AUDIT.md with separate active members per branch, platform administrator, suspended staff and multi-role identity. Use synthetic plan fixtures to test two active branches while keeping commercial limits unchanged.
2. Map every current action and operation to expected host, Auth level, tenant, branch, role, object, entitlement and field allowlist. Run permitted and denied HTTP requests and restricted SQL calls. Include direct table and column grants, definer execution paths and worker separation.
3. Test signup, verification, MFA, invites, logout, session rotation, host mismatch, expired and revoked grants, last owner, manager wrong branch, receptionist refund, quota and subscription changes. Confirm no mutation on denial. Keep trainer disabled until D.
4. Verify member self-only reads, QR identity, website draft separation, media access and platform support auditing. Define confidential file and rights-request boundaries including retention, export, correction, closure and recovery. If a private store is absent, record that control as pending until implemented and exercised. Never grant support impersonation by default.
5. Address confirmed access-control defects within B approval, add redacted diagnostic identifiers and regression assertions, document role decisions, migration recovery where necessary, rerun baseline checks and stop. Acceptance requires evidence per applicable operation, no unresolved critical/high isolation issue and explicit tracking of dependencies on D or later modules.

No new financial business behavior, trainer features, provider activation, dashboard redesign or UI changes in B. PT sessions and commissions remain conditional on billing decisions. AI and wearables stay deferred.

After I approval, develop the design system and role portals against the approved contracts. Then run full application E2E, controlled pilot gyms and a separate commercial launch review. Compatible fixes may continue with regression evidence. Breaking changes require versioning, migration and renewed approval.

## 22 December 2026 · Phase E catalog and conversion

Catalog, retention, grace, transitions and verified attribution are implemented locally. E awaits provider proof. [Contracts and evidence](PHASE_E_VERIFICATION.md).

## Phase F · 22 December 2026

[Automation evidence and remaining operational checks](PHASE_F_VERIFICATION.md). Hosted migration 20261222040351 verified. Local worker, monitoring, replay and restore checks passed. External delivery, schedule, settlement and Phase E second payment evidence remain open. Hold G.

## Phase G · 22 December 2026

[Dashboard contracts and verification](PHASE_G_VERIFICATION.md) implemented locally. Local and staging migrations aligned through 20261222045503. Six private views passed authenticated local checks alongside public site and onboarding regression tests. Keep E renewal and F external evidence open. Hold H.

## Phase H · 22 December 2026

[Local verification and evidence](PHASE_H_VERIFICATION.md) completed on the working tree through 20261222045503. Both linked journeys, 243 unit tests, 28 browser cases, the authenticated regression, 11 restored SQL suites and the 900-second database workload passed. The report records the pgbench summary discrepancy and open provider and hosted evidence. Hold Phase I.

## Phase I · 22 December 2026

[Release review](PHASE_I_VERIFICATION.md) and [16 controls](BACKEND_RELEASE_CHECKLIST.md) reviewed against the Phase H manifest. Four verified within scope, ten partial, two blocked. Hold release and final UI approval pending external evidence and recorded decisions.
