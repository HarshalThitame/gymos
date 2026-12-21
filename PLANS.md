# Execution plans

## 00 · Documentation only

Inspect repository → inventory requirements → reconcile release and phase dependencies → model data and trust boundaries → define testable contracts → check references, diagrams, pricing and staged files → local checkpoint. See docs/PROGRESS.md for evidence.

## Phase execution template

Copy the matching docs/ROADMAP.md entry here when requested. Record baseline commit, prerequisites and observed gaps, affected routes/modules/data, tasks in order, risks, migration recovery, test fixtures and expected outcomes. Keep a running record of decisions and command outcomes. Compare the diff to scope, update progress and stop for review.

## 01 · Approved boundary

Verify stable compatibility via official release information and peer requirements for runtime, pnpm, framework, React, types, styling, tooling and local Supabase. Record versions and pin runtime/package manager. Scaffold in place preserving docs. Configure strict compilation, Tailwind and shadcn foundations, lint, placeholder root, server/public environment validation, ignored local secrets and blank example, separate local/staging configuration and production guard. Set up local Supabase without domain migrations. Add Vitest config checks, Playwright smoke and GitHub Actions with frozen install and production build. Verify in clean checkout, record local vs hosted checks separately and include pnpm-lock.yaml in checkpoint. No business UI, auth flows, billing, cloud provisioning or deployment.

## 01 · Completed execution

Baseline 922ab5f. Phase 00 present. Resolve stable packages against peers, configure tooling and environment boundaries, exercise isolated local database and clean production smoke, review staged files and record evidence. Recovery is removal of generated local artifacts only. No hosted changes.

Local checks passed in a clean index export. See docs/PROGRESS.md for versions, evidence and hosted limitations. Stop before Phase 02.

## 02 · Design system

Baseline 270cb4e. Build semantic tokens and local typography, responsive desk and compact shells, accessible controls, form and table patterns, motion and state examples. Use synthetic local data only. Check keyboard, theme, reduced motion, contrast, snapshots and core suites. Stop before authentication.
Local preview verified. See docs/PROGRESS.md. No database changes.

## 03 · Identity and access

Baseline 681b05b. Keep synthetic preview isolated. Add scoped identity migration, dedicated runtime role and local Auth configuration, host-bound login and MFA, invitation and audit paths. Verify real local Auth, adversarial SQL fixtures and browser flows. Preserve production and existing volumes. Stop before onboarding.

Local gates passed as recorded in docs/PROGRESS.md. No hosted migrations. Next scope requires Phase 04 authorization.

## 04 · Gym onboarding

Baseline ba50885. Extend verified host login with an accounts-only registration and OTP flow. Require owner MFA. Save gym details before atomic reservation, trial and branding. Verify slug collisions, retry, expiry, cross-tenant denial, interrupted setup and the protected workspace. Local migrations only. Stop before member management.
Local verification passed. See docs/PROGRESS.md. No hosted changes or Phase 05 implementation.

## 05 · Member directory

Baseline bfd14b8. Use verified gym sessions, RLS and serialized tenant quotas. Implement branch-scoped member CRUD with archival and explicit owner-only file exchange. Verify concurrent writes, cross-tenant and role denial, spreadsheet safety, round trips and mobile browser flows on local synthetic data. Stop before contracts.
Local gates passed. See docs/PROGRESS.md. Stop before Phase 06.

## After every authorized push

Verify the remote branch SHA and follow both GitHub check runs and Vercel commit statuses for that exact SHA to a terminal result. Check the project and target environment before reporting deployment success. Report missing, pending or inaccessible checks separately. For a failure inspect build logs and record the failed step, URL and any unverified cause. A working standalone static preview does not verify the Git-connected deployment. Keep the production guard in place until the release is explicitly authorized and configured.
