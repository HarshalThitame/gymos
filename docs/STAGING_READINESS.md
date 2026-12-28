# GymCrest staging readiness · 28 December 2026

**Local candidate passed. Hosted verification pending.**

The local branch `review/gymcrest-staging-ru5` contains application commit `959418ef355c1ad1188304a50c732c55409da816` on top of main `9733f5e`. At review time GitHub showed main at 9733f5e and staging-app at c66226b. The candidate includes the eleven application files identified in the [audit](FINAL_LAUNCH_AUDIT.md), role tests and evidence. No migration changes relative to main. The original working directory and its unrelated changes remain separate. Do not publish that directory wholesale.

## Local evidence

|Check|Result|
|---|---|
|Separate worktree with offline frozen lockfile and no local environment file|Install, lint, type check and Next production build passed|
|Vitest|397 tests in 34 files passed, including 41 host, environment and staging checks|
|Playwright|28 desktop and mobile tests passed in 21.5 seconds on loopback|
|Request compatibility|12 fixtures matched 78111f4 and rejected tenant overrides|
|Credential pattern scan|1,011 repository and browser output files considered, no matches|
|Second build from git archive with synthetic staging configuration|Build passed. Manifest contained Admin, login, coach, desk, member section and access API routes.|

The preview tests use a simulated tenant lookup. They cover a dedicated Admin origin, a verified tenant conflict, an unavailable lookup, disabled configuration, accounts routing and invalid overrides. Production and webhook builds reject the override. The existing [local role evidence](RU5.md) covers MFA, isolation and revocation on the preceding workspace. No live alias, provider configuration, hosted database access or operator login was exercised here.

## Next authorized staging run

1. Recheck remote heads. Use the reviewed branch, including the documentation follow-up, as a fast-forward source for staging-app only. Stop and reconcile if the remote has advanced. Verify CI and the Vercel deployment SHA.
2. Follow the [protected Admin alias procedure](DEPLOYMENT.md#optional-protected-staging-admin-origin). Check deployment protection and reservation against both host registries before enabling the branch-specific override. Keep the default disabled until then. Preserve the separate billing host and current Free database plan.
3. Verify the hosted migration ledger, account and gym aliases, owner and staff access, Admin MFA and denials, session revocation, cross-gym isolation and physical device workflows. Keep the [remaining release gates](FINAL_LAUNCH_AUDIT.md) open until supported by evidence.

No push, deployment, DNS, Supabase configuration or provider action was performed.
