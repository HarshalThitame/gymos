# Phase I · Owner decisions and follow-up · 23 December 2026

Owner approval in the project conversation covers staging-app push, staging checks, v1 API and role mapping, and the rules below. Production and final UI are separate gates. Provider work excluded.

## Operations

- Refunds reopen dues. Debt prevents archival. Corrections require owner authority and a reason. Closed months stay closed. Preserve original invoices and receipts. Route GST and credit notes to the accountant. No automatic tax filing. See [finance tests](../scripts/test_finance.py).
- Accept the [v1 inventory](API_INVENTORY.md) and [role map](ROLE_FEATURE_MATRIX.md) as the baseline. Use the tested behavior for capabilities. This decision does not certify screen completeness.
- The gym owner handles rights requests manually. Verify the subject through their existing authenticated account or in person before disclosing anything. Record a reference, tenant, scoped member, request type, received date, responsible owner, decision and completion date in the gym's restricted register. Do not attach identity documents. Reject cross-tenant and unverified requests.
- For access, review only the subject's records. Exclude other people, staff-only notes, credentials and internal logs. Never send a directory export. Deliver privately to the verified subject and expire temporary access after delivery. For corrections use the existing audited operation and recheck the result. Revoke access separately when needed.
- For deletion, apply the gym's approved retention schedule, preserve financial history, document holds and communicate the outcome. Escalate unsupported erasure to an authorized operator with a scoped review. Archiving alone does not erase data. Keep a replay record for restores. No private document uploads or automated rights API in v1. A gym without a recorded schedule is ineligible for real data.
- Approved recovery objectives are one hour of data loss at most and four hours to restore. Follow [recovery procedure](DEPLOYMENT.md). Supabase backup inventory returned no listed backups and PITR disabled on this review. No paid plan change. Hosted recovery remains unproven.

## Evidence superseding the earlier refresh

|Control|Finding|
|---|---|
|01, 03|[Local matrix](../tests/db/branch_matrix.sql) exercises five roles on four branches. [Hosted runtime](evidence/phase-i/runtime.txt) returned no unscoped member or branch rows over TLS. This does not exercise an authenticated hosted gym.|
|04, 08|Owner decisions recorded above. [Offline replay](evidence/phase-i/replay.txt) compared twelve normalized requests and rejected injected tenant fields on both the pinned base and candidate. Coverage is representative.|
|07|[Restored matrix](evidence/phase-i/restore.txt) includes one due, one future, one closed and one lost lead per tenant, three staff views, member dues of 12345 paise, scan eligibility and five inclusive remaining dates. The [earlier report](PHASE_I_REFRESH.md) covers platform, finance and trainer checks.|
|11, 12|At 09:02 UTC, staging mail last completed at 09:00 UTC with zero issues, no open mail incident or pending mail alert. One global incident remained open. No induced hosted outage. Password protection remains unverified.|
|13|Four load-generator threads reproduced a one-read summary deficit at 4500 fixed transactions. [One thread with the same 100 clients](evidence/phase-i/fixed-load.txt) agreed on all 4500 records and 899 database visits. This isolates a reporting symptom without proving its cause. The hosted low-volume probe measures network and transaction time, not production capacity.|
|14, 16|All 15 restored suites passed. The Git tree is authoritative for the pushed candidate. Earlier manifests are historical local snapshots which include excluded local files. CI checks out full history to replay the baseline. No hosted restore or release sign-off.|

Reproduce with bash scripts/assurance/run.sh fixed, bash scripts/assurance/run.sh restore and node scripts/assurance/replay-contracts.mjs. The staging probe runs with node --env-file=.env.gymos-pool.local scripts/staging/check-readiness.mjs using only the restricted staging login.
