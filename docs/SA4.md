# SA-4 · Gym Management

24 December 2026 · staging-app · local working tree over 812b59b

[Review gallery](evidence/sa4/index.html) · [Directory](evidence/sa4/1440-light.png) · [Details](evidence/sa4/detail-1440-dark.png) · [Mobile cards](evidence/sa4/cards-390-light.png) · [Review archive](../design/sa4/GYMOS-SA4-review.zip)

The authenticated local production build uses real Supabase sessions, TOTP and synthetic local gym accounts. These figures represent test records. Overview remains the default. Open Gyms from the sidebar, the tablet drawer or More on phones. The Total gyms, Active trials and Suspended indicators also open the directory. The other Overview metrics retain their original behavior.

## Dependency review and backend mapping

The original operations list paged tenants by slug and supplied plan, cycle, dates, revision and global counts. It could not search all pages, return a filtered count or resolve a gym with its contacts, aggregate usage and targeted audit history. The approved P0 scope adds two reads to the existing operations command family. The status writer is unchanged.

|Surface|Contract and rules|
|---|---|
|Directory|POST /api/access with action operations, tab gyms and op gymDirectory. Strict input includes trimmed search up to 80 characters, access, trials, sort and a zero-based page from 0 through 100000.|
|Global counts|All tenants, active tenants, inactive tenants and trialing subscriptions with trial_end after now. Active trials include suspended trial gyms, matching Overview. Counts stay global when filters change.|
|Matches|Literal case-insensitive substring against tenant_settings.display_name or tenants.slug. Access and trial filters intersect before count and LIMIT 20. Newest, oldest, name and slug ordering use slug as the deterministic tie-breaker.|
|Gym summary|Tenant ID, revision, slug, active and created_at. Settings display name is optional. The slug identifies unbranded gyms.|
|Subscription|saas_subscriptions status, trial_end and paid_until, saas_plans code and the running billing_intents cycle. Missing cycle or date remains unavailable. All displayed dates use IST.|
|Detail|gymDetail takes one UUID. The drawer and expanded view share a single response. Up to ten confirmed emails from active owner grants, active branch and active member counts only. No member payload, workout data, payment amounts or unrelated history.|
|History|Latest ten platform_audit events for this exact tenant and tenants.suspend or tenants.restore, including actor ID, time and audit reason. Directory and detail reads have their own audit entries without storing search text.|
|Access|Existing status operation on tenants checks the requested new state and current revision. A trimmed audit reason of 5–200 characters is mandatory. Duplicate submits are locked. A conflict requires a new read. Only confirmed writes show success. Current filters are refreshed and returning to Overview re-reads the dashboard.|

## Migration and safety

One new migration, 20261224030000_platform_gyms.sql, adds gymos.platform_gyms(jsonb) and a partial access-history index. The runtime role gets execute only. No table grant, policy, existing migration, authentication requirement or entitlement calculation changed. The migration was applied to the local Docker database and isolated test clusters only. A hosted rollout would require separate approval and application of the migration before the new UI. For rollback, first revert the consumer, then remove this function and its index. Preserve all audit rows.

The existing API checks the platform host, current session and AAL2 and uses the operations throttle. SQL independently checks platform scope, elevated assurance, a confirmed non-deleted identity and a locked live admin grant. The UI clears on denial. Access suspension leaves subscription and mandate state untouched. Restoring access cannot override plan, term, branch or role restrictions. There is no delete operation.

## Changed files for this phase

- Application code in components/management/controls.tsx, features/operations/{desk.tsx,platform.tsx,overview.tsx,overview.css,gyms.tsx,gyms.css,request.ts,schema.ts} and server/access.ts.
- Database change in supabase/migrations/20261224030000_platform_gyms.sql.
- Verification in tests/db/{grants,platform_gyms}.sql, tests/operations.test.ts, scripts/test_gyms.py and scripts/check_gyms.mjs.
- Tracking in PLANS.md and docs/{ARCHITECTURE,DATABASE,RBAC,DESIGN_SYSTEM,UI_HANDOFF,ROADMAP,PROGRESS,SA4}.md. Review evidence in docs/evidence/sa4 and the ZIP in design/sa4. Unrelated pre-existing work and earlier design archives remain in place.

## Limitations

Search and exact totals still require server-side scanning. Deep offset pages cost more and concurrent insertions can shift later pages. No production-scale latency claim is made. The operator sees verified owner email where available. The profile schema has no authoritative personal name or phone for this view. The expanded detail shares the admin page and has no permanent URL. On phones the drawer already occupies the available width. The tests cover Chromium emulation, not physical devices, screen-reader certification or hosted behavior.

SA-5, pricing, Razorpay verification and Supabase Free limitations remain outside this review. Phase I production NO-GO remains unchanged.

## Local verification

|Check|Evidence|
|---|---|
|Static and build|[Exit codes](evidence/sa4/checks.txt), [lint](evidence/sa4/lint.txt), [TypeScript](evidence/sa4/typecheck.txt) and [production build](evidence/sa4/build.txt) including dynamic /admin.|
|Unit and general browser|[353 unit cases in 31 files](evidence/sa4/test.txt) including strict directory and detail inputs. [28 Playwright cases](evidence/sa4/test-e2e.txt). Vitest prints a future configuration loader notice.|
|Database|[Clean database](evidence/sa4/empty.txt) with zero, one and 23 gyms. [Isolated restore](evidence/sa4/db.txt) with all 16 SQL suites and 77 table digests. Checks include literal search, page two, combined filters, nullable values, denial, duplicate revision, history and billing fields.|
|Existing shell and dashboard|[Full local MFA regression](evidence/sa4/regression.txt) including the 12 SA-3 layouts, 324 foreign-branch denials, support round trip, sales, email, audit, subscriptions and live revocation. This run preceded the final SA-4 pagination focus adjustment.|
|Directory and details|[Authenticated UI checks](evidence/sa4/auth.txt) at 1440, 1280, 1024, 768, 390 and 320 in light and dark. Includes keyboard drawer and focus return, automated axe scans, search beyond page one, counts, cancellation, duplicate submit, unchanged subscription and running mandate, audit, Overview synchronization and revoked access. HTTP 503 and 409 are explicitly simulated for retry and conflict recovery.|
|Gallery|[Chromium checks](evidence/sa4/gallery.txt) for image decoding and horizontal bounds.|

To reproduce on the local synthetic stack, apply the new migration once and use corepack pnpm with lint, typecheck, test, build and test:e2e. Run bash scripts/assurance/run.sh restore in an isolated Docker cluster. The separate clean run uses the same bootstrap and migrations without the assurance seed, followed by tests/db/platform_gyms.sql. Start the production build on 127.0.0.1 port 3430. Run python3 scripts/test_auth.py 3430 and python3 scripts/test_gyms.py 3430 separately. Allow the existing five-minute request window to reset between repeated suites. The latter test creates 23 local gyms, uses ephemeral identities and removes its own records. Do not use either harness with hosted data.
