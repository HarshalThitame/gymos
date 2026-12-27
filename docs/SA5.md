# SA-5 · Subscriptions and pricing

24 December 2026 · staging-app · local working tree over 812b59b

[Review gallery](evidence/sa5/index.html) · [Plans](evidence/sa5/plans-1440-light.png) · [Subscriptions](evidence/sa5/subscriptions-1440-dark.png) · [Review ZIP](../design/sa5/GYMOS-SA5-review.zip)

## Available UI

From the authenticated admin shell, select Subscriptions, then Manage pricing. Plans & pricing is also a dedicated destination in the sidebar and mobile drawer. Select a gym slug to inspect the subscription ID, plan, gym access, recorded status, running mandate cycle, trial end and paid-through instant in IST. Null evidence stays unavailable. The list does not infer a grace deadline or the price of an existing agreement from the current catalog.

Current offers show monthly and annual INR amounts, version, member cap and grace days. Retired versions are read-only. Selecting Revise plan opens a draft. The comparison identifies changes before publication. The UI requires a trimmed audit reason, rejects unchanged or invalid terms and prevents repeat submission. The one-paisa change in the gallery is a disposable draft. No commercial price, mandate or provider mapping was changed.

## Backend mapping

|UI|Existing contract|
|---|---|
|Subscriptions and MRR|operations list on tenants. Twenty visible records plus a lookahead, ordered by slug. The global summary and server MRR rules are unchanged. Annual amounts contribute one twelfth under the existing eligibility rules.|
|Details|Same authorized list row, including subscription UUID, paid_until and trial_end. No extra per-row request. Access changes retain the existing audited status writer.|
|Current terms and history|operations catalog on catalog. Current rows are available offers. The current backend returns all versions in one response.|
|New version|operations revisePlan with ID, revision, monthly and annual integer paise, cap, graceDays and reason. The database checks availability under lock and writes catalog.revise for the successor. A conflict requires reloading. Existing agreements keep their plan IDs and terms.|

The catalog controls use the existing platform-host session, MFA, role and throttle checks. Prices accept ₹1 through ₹10,00,000 with at most two decimal places. Capacity is 1 through 10,00,000. Grace is 0 through 30 whole days. Eligibility remains server-controlled. The UI warns that a newly published version can disable checkout without matching provider plans. It cannot verify the provider configuration. Pricing approval and provider provisioning are separate from this implementation.

## Approved P0 read

The approved additive migration 20261224083000_subscription_filters.sql was applied locally only. The new gymos.platform_subscriptions(jsonb) read accepts tab tenants and command subscriptions through the existing operations action. Subscription status matches the stored state, including trialing even when the trial deadline has passed. No subscription means no subscription row. Cycle matches the running mandate and is independent of access or recurring MRR eligibility. No running mandate includes gyms with no subscription. Both predicates apply before ordering by slug and paging. The client resets to page one, cancels superseded reads and displays the server match count. Clearing both filters returns to the existing tenant list. The first 20 rows are visible with a 21st lookahead.

The new read requires the platform host and delegates to the existing list for its live admin check, MFA, audit and global summary. That call also retrieves a bounded page internally which the filtered response discards. Exact counting and deep offsets have a cost. There is no production-scale performance claim. No prior migration, RLS policy, pricing or billing writer changed. For a separately authorized rollout the migration must precede the UI. For rollback, revert the consumer before dropping the new function. SA-6 has not started. Phase I production NO-GO, Razorpay verification and Supabase Free limitations are unchanged.

## Inventory

Application changes are in features/operations/{platform.tsx,desk.tsx,catalog.tsx,catalog.css,pricing.ts,schema.ts}, server/access.ts and supabase/migrations/20261224083000_subscription_filters.sql. Tests are in tests/pricing.test.ts, tests/db/{grants,pricing,subscription_filters}.sql, scripts/check_pricing.mjs and scripts/test_pricing.py. Tracking is in PLANS.md and docs/{SA5,ARCHITECTURE,DATABASE,RBAC,DESIGN_SYSTEM,UI_HANDOFF,ROADMAP,PROGRESS}.md with evidence in docs/evidence/sa5 and the archive in design/sa5. Prior phases and uncommitted work are preserved.

## Verification

- [Production build](evidence/sa5/build.txt), [lint](evidence/sa5/lint.txt), [type generation and checking](evidence/sa5/typecheck.txt), [run status](evidence/sa5/checks.txt), [370 unit tests](evidence/sa5/test.txt) and [28 Playwright tests](evidence/sa5/test-e2e.txt). The first lint run flagged an unused test import, removed before the final pass.
- [18 isolated database suites](evidence/sa5/db-final.txt) include real rollback-only successor creation, exact paise, version retirement, stale write denial, audit reason, MRR and unchanged subscription and mandate checks.
- [Authenticated pricing run](evidence/sa5/auth.txt) verifies 24 page and theme combinations in Chromium with axe and width checks. Each page was scanned at 1440, 1280, 1024, 768, 390 and 320 px in both themes. Additional editor and confirmation scans used 390 dark and 1440 light. The first scan detected an accessible name mismatch on Revise plan, corrected before the final run.
- The browser tested review, cancellation, duplicate submission protection and an intercepted 409. Successful writes were exercised only in the SQL rollback suite. The browser did not publish a new rate or test a live checkout. The screenshots use local test accounts. No physical device or hosted claim is made.
- [Full authenticated regression](evidence/sa5/regression.txt) passed including 324 cross-branch denials, MFA, grant revocation and Overview checks. Earlier interrupted and rate-limited runs were repeated with a fresh local server and normal rate limits.
- [Gallery verification](evidence/sa5/gallery.txt) decoded 31 application screenshots in 28 selections.

Reproduce with the repository's local Supabase project and corepack pnpm lint, typecheck, test, build and test:e2e. Run bash scripts/assurance/run.sh restore for isolated database verification. Start the compiled application on 127.0.0.1 port 3430 and run python3 scripts/test_pricing.py 3430 and python3 scripts/test_auth.py 3430 with disposable local identities.
