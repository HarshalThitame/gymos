# Delivery runbook · no deployment authorized

| Environment | Isolation | Integrations |
|---|---|---|
| Local | Local Supabase, synthetic seed | Test adapters and mail sink |
| CI | Disposable database per run, no customer copies | Restricted tokens, synthetic fixtures |
| Staging | Dedicated Supabase project, storage, hosts and access-controlled Vercel previews | Razorpay test, allowlisted recipients |
| Production | Separate project, keys, domains and protected deployment | Approved live providers only |

Validate environment and allowed origins at startup. Fail on mixed provider modes. Limit browser configuration to explicitly public values. No privileged secrets in untrusted PRs. Use least-privilege GitHub Actions permissions, pinned actions and protected production approvals.

1. Feature branch → PR → frozen pnpm install, lint, typecheck, tests, migration checks, secret scan and build → independent review. Hosted execution requires configured repository.
2. With authorization apply additive schema and RLS together in staging, rehearse bounded backfill, verify constraints, run smoke, payment replay and restore drill. Capture artifact revision and prior deployment.
3. Require trained operator, legal and security gates before pilot with real data. Record explicit release approval. Back up, verify target, expand schema, deploy compatible app with flags off, enable for pilot cohort, check auth, receipt, attendance and tenant boundaries. Expand only after stable metrics. Contract obsolete schema later.
4. On regression disable feature, pause affected jobs, roll back compatible application and forward-fix schema. Never erase posted payments. Preserve webhook inbox and reconcile missing provider events before resuming.

## Recovery and support

Proposed RPO 1 hour and RTO 4 hours pending cost and rehearsal. Verify actual backup frequency and PITR coverage. Back up object bytes independently of database metadata per [Supabase backup scope](https://supabase.com/docs/guides/platform/backups). Encrypt copies, restrict access, monitor age and rehearse isolated recovery before pilot and quarterly. Disable outbound sends, restore database and objects to matched point, verify counts, object samples, RLS, revocations, tombstones and ledger totals. Reconcile gaps and time the drill before approved cutover.

Route sanitized Sentry errors, uptime, 5xx, latency, failed payments, job backlog, backup age and storage alarms to designated on-call owner. For suspected leak or duplicate money movement isolate affected paths immediately, preserve restricted evidence, rotate affected keys, assess impact, coordinate communications with counsel, verify recovery and document prevention. Track support tickets through triage, acknowledgement, resolution and follow-up. Maintain a manual attendance and receipt log during outages and reconcile once by unique reference.
