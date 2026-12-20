# GYMOS — Repository Instructions

Build a production-grade multi-tenant gym management SaaS for Indian fitness businesses.

## Source of truth

Read PLANS.md and docs/{PRD,ARCHITECTURE,DATABASE,DESIGN_SYSTEM,SECURITY,ROADMAP,PROGRESS}.md before implementation. Read relevant module contracts, ERD, RBAC and tests. Inspect actual files and preserve unrelated edits. Document architectural changes, alternatives and trade-offs.

## Technology and boundaries

Use pnpm, Next.js App Router, strict TypeScript, Tailwind CSS, shadcn/ui, Motion, GSAP, Supabase PostgreSQL/Auth/Storage, Zod, Razorpay, Vitest and Playwright. Verify compatible stable versions at installation and commit the lockfile.
Use modular features, shared components and a single service per business operation. Keep privileged code server-only. Resolve tenants independently of client IDs. Enforce server permissions, subscription entitlements, RLS and tenant-scoped foreign keys. Use indexed, version-controlled migrations, integer paise, UTC timestamps and atomic transactions. Preserve financial history. Never modify production data during development.

## Experience and protection

Use premium mobile-first layouts, shared tokens, light/dark themes, keyboard navigation, reduced motion and loading, empty, success and error states. Avoid operational animation delays.
Validate every external input. Rate-limit public and sensitive endpoints. Authorize private files. Verify webhook signatures and process idempotently. Never expose service keys, commit credentials, log sensitive personal information or weaken security for tests.

## Workflow and definition of done

1. Identify authorized phase and verify prerequisites. Maintain an execution plan in PLANS.md.
2. Implement only approved scope with relevant migrations and tests.
3. Run lint, type checks, relevant suites and production build where applicable. Verify responsive UI and accessibility when applicable.
4. Check acceptance criteria, critical security findings, regressions and unintended changes. No fake production integrations.
5. Update documentation, roadmap and progress with observed results, skipped checks and blockers. Never claim success without evidence.
6. Stop before the next phase. Do not push, deploy or run destructive operations without explicit authorization.
