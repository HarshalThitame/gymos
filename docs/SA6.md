# SA-6 · Sales and demos

24 December 2026 · staging-app · local changes over 812b59b

[Review ZIP](../design/sa6/GYMOS-SA6-review.zip) · [Gallery](../design/sa6/index.html) · [Desktop](../design/sa6/sales-1440-light.png) · [Phone](../design/sa6/sales-320-dark.png) · [Trial confirmation](../design/sa6/link-390.png) · [Linked history](../design/sa6/linked.png)

## Workflow

Open Sales in the platform workspace. Choose a stage tile or combine a stage, source substring and Due now using Apply filters. Counts on the tiles remain global. Reset clears the filters. Follow-ups are ordered earliest first and displayed in IST. Open Update activity to schedule the next contact or close as lost. Add qualified gym retains the existing creation contract.

From an unlinked demo or trial, open Link a trial. Search by gym slug or leave blank to browse. Select the gym, check the proposed pairing, record an outcome and future follow-up, then confirm. A successful link moves the lead to Trial. It may leave the current filtered queue. Inspect Trial and Recent activities to verify it. The UI has no unlink action.

## Implementation and limits

- features/operations/desk.tsx, desk.css and trial-picker.tsx use the shared Concept D shell, forms, badges and feedback. No shared tokens changed.
- features/operations/schema.ts and server/access.ts route salesQueue and trialLookup to the approved local migration 20261224120000_sales_queue.sql. Authorization, audit, pagination costs and rollback are documented in [Architecture](ARCHITECTURE.md), [Database](DATABASE.md) and [RBAC](RBAC.md). Local SQL was applied directly in one transaction. Hosted schema and migration history were untouched.
- Existing operations lead, advance and linkTrial writers remain in place. Duplicate attribution is rejected by the database. Duplicate manual phone entry is not prohibited. The existing public demo deduplication remains separate. The picker filters eligibility at lookup. The writer does not recheck expiry or suspension between selection and confirmation. It enforces unique attribution, revision, stage and subscription existence. Paid requires server billing evidence.
- This is local verification using synthetic data. No provider charge, physical device, hosted rollout or production performance claim. Razorpay and Supabase Free limitations remain deferred. SA-7 requires separate approval.

## Verification

- [Lint](evidence/sa6/lint.txt), [typecheck](evidence/sa6/typecheck.txt), [build](evidence/sa6/build.txt), [371 unit tests](evidence/sa6/test.txt) and [28 browser cases](evidence/sa6/e2e.txt) passed. Vitest reports an existing configuration compatibility warning.
- [19 restored database suites](evidence/sa6/database.txt) include tests/db/sales_queue.sql, grants and commercial checks. The expired fixture initially violated trial_end > created_at. Correcting its creation date allowed the intended exclusion test.
- [Authenticated Sales](evidence/sa6/auth.txt) covers a disposable admin, pre-MFA denial, invalid scope, combined filters, real trial write and history, manual paid rejection and revoked access. Chromium geometry and axe checks covered 320, 390, 768, 1024, 1280 and 1440 px in both themes plus two trial views. An initial assertion included the read-only Paid filter. The corrected check targets activity options. A transient contrast reading during theme change prompted a settled-state rescan. [15 images and ZIP verified](evidence/sa6/gallery.txt).
- Run corepack pnpm lint, typecheck, test, build and test:e2e separately. Use bash scripts/assurance/run.sh restore for the isolated SQL suite. With the compiled application on 127.0.0.1 port 3430 and local Supabase, run python3 scripts/test_sales.py 3430 and python3 scripts/test_auth.py 3430.
- [Full authenticated regression](evidence/sa6/regression.txt) passed with 324 cross-branch denials, role checks, MFA, keyboard navigation, support and live revocation. Two interrupted runs were cleaned up with the harness teardown. A subsequent 429 cleared after the normal throttle window. No rate limits were changed.
