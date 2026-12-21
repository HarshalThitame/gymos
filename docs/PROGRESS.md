# Delivery status

Phases 00–05 complete locally. 6 of 19 phases. Phase 06 awaits authorization. Production checklist 0/19.

## Phase 00 review record

Static checks cover the 19-file inventory, README links, 81 dictionary entries against the ER views, phase fields and prerequisite order, launch checklist count and pricing arithmetic. Diagram rendering and database enforcement remain untested.

Started with empty main, no commits or remote. Only Markdown in scope. Reviewed phase sequence, trust boundaries, release packaging, entity relationships and payment separation. Mermaid syntax checked for 12 ER views and one architecture flow. No live database, rendered UI, integrations, provider accounts, customer interviews or compliance verified. No dependency selection, app tests, build or deployment in this phase.

Resolved sequencing by introducing minimal trial grants in 04 before paid billing in 13, testing payment eligibility in 06 before receipts in 07, testing QR via API in 08 before member scans in 11 and collecting enquiries in 10 before CRM in 12. Use one branch in V1 with branch-safe schema. Trainer remains disabled. Professional replaces Elite. Advanced reports deferred.

## Decisions for review

- Founder and pilot owners — validate name, pricing, Starter website and QR boundary, member cap definition, template pair, manager limits, founding terms and conversion assumptions.
- Operations — agree calendar anchor, credit authority, freeze limits, upgrades, refund effects, trial length, grace duration, reminder schedule and manual outage procedure.
- Engineering — review hosting budget, trusted domains, load targets, recovery objectives and worker scheduling before use.
- Provider and qualified advisers — confirm recurring payment enablement, future merchant route, taxes, invoice rules, privacy, minors, retention, cancellation and agreements before real operations.

## Phase 01 verification

Baseline 922ab5f. Node 24.20.0, pnpm 10.34.10, Next 16.5.3, React 19.3.1, TypeScript 6.0.3, Tailwind 4.3.5 and shadcn 4.24.1. TypeScript 7 exceeds the typescript-eslint peer ceiling. ESLint 10 uses the Next core web vitals plugin, React Hooks and typescript-eslint directly because the preset imports plugins limited to ESLint 9. Strict peer resolution enabled.

- Local Supabase CLI 2.109.0 matched cached Docker images after newer image downloads failed. Changed ports after a bind conflict on 54322. Local start and db reset --local --no-seed passed on an empty gymos instance. Checked zero public tables before and after. Stopped the stack. No hosted connection.
- shadcn info detected App Router, RSC, TypeScript and Tailwind v4. No design system components added yet.
- Clean staged tree exported via git checkout-index, no node_modules or environment files. With CI=true and shared package store, frozen install, lint with zero warnings, typecheck, 12 Vitest checks, optimized build and 2 Playwright Chromium checks passed. Mobile is emulated. Initial anonymous PostCSS export warning fixed before rerun.
- GitHub Actions checked locally for YAML structure, pinned references and read-only permissions. No hosted run, staging credentials, real devices or deployment tested. Production dependency audit reported no known vulnerabilities. Pattern scan is limited to common secret formats.
- Setup instructions in README.md. No gym features or business migrations. Next phase is design system only after review.

## Phase 02 verification

Phase 01 pushed and verified at 270cb4e. Local preview only. Lint, typecheck, 12 Vitest checks, production build and 8 Playwright checks passed. Chromium desktop and emulated mobile captured light and dark screenshots under test-results. Tested widths from 320 to 1280, reduced motion, chart data, form validation, temporary search results, sidebar, drawer and retry. Fixed dialog focus restoration after Escape. Axe WCAG A/AA checks covered the overview in both themes. No physical device, manual screen reader, hosted CI or persistence verification. Stop before Phase 03.

## Phase 03 verification

Baseline 681b05b. Two migrations applied locally with 16 RLS tables. Restricted role tests passed for dual gym membership, separate branch rights, forged writes, platform privacy, denied direct grants, pending domains and reused connections. Local Supabase and the compiled Next server passed verified account login, owner and platform TOTP, backup device recovery, invitation email binding, replay rejection, revocation and audit checks. An early MFA-required response returned 200 for a denied invitation attempt. Corrected it to 403 and reran the integration suite. Zero synthetic users and tenants remained.

Lint, typecheck, production build, 20 Vitest cases and 10 desktop/mobile Playwright cases passed. Mobile Chromium also tested real local login, cookie flags, resume and logout with ephemeral fixtures. No physical device, hosted database, hosted CI, ingress or deployment checked. Login is host scoped. The existing design preview has no private data. Account provisioning and trial grants remain Phase 04. Recovery requires a previously verified backup factor.

## Phase 04 verification

Baseline ba50885. Applied two local migrations. All 21 gymos tables have RLS. Verified parallel slug collisions, concurrent repeated activation, an unauthorized owner, AAL1 denial, single-branch capacity and expired trial writes with scripts/test_onboarding.py. The SQL role isolation regression also passed. Verified compiled mobile signup through local Mailpit, confirmation, TOTP, saved draft after reload, Growth plan, activation replay, resized logo, owner workspace and tenant sign-in page. Phase 03 live local authentication regression passed. Final disposable users and tenants count was zero.

Lint, strict typecheck, 31 Vitest checks, production build and 12 Playwright checks passed. Vite warns about future native config loading of vitest.config.ts. Hosted mail, DNS, real devices, staging, production and payment providers were not exercised. Member quota values are available, with consumption deferred to member creation in 05. No public preview update.

## Phase 05 verification

Baseline bfd14b8. Applied members and member_previews migrations locally. All 23 gymos tables have RLS. Concurrent registrations at 99 of 100 active slots produced one success. SQL fixtures verified isolation, stale revisions, inactive trial denial, archive, restore cap, duplicate phone review, atomic rejection, preview mismatch and replay, and receptionist transfer denial. Local authenticated Chromium covered member creation, edits, archive and restore, search, invalid and valid CSV import, export and duplicate re-preview in both formats. Mobile and desktop screenshots reviewed. XLSX also passed an independent openpyxl 3.1.5 load, save and re-import check.

Lint, strict typecheck, 42 Vitest tests, optimized build and 14 Playwright tests passed. Repeated the local Auth, SQL and onboarding regressions. Zero synthetic accounts, tenants and members remained. No hosted migrations, real customer data, physical phones or desktop Excel tested. File exchange uses bounded new-record imports and synchronous downloads. Emergency contacts, notes and documents remain deferred. Contract and balance checks become applicable with those modules. No Phase 06 implementation.

## Vercel demo build recovery

Reproduced the production target rejection at 681b05b. Added a demo-only route selection and CI manifest check. Locally verified lint, typecheck, 44 unit tests, normal build and 14 Playwright tests. A clean VERCEL_ENV=production build without APP_ENV rendered the synthetic dashboard in Chromium. GET / returned 200 while login, signup, desk/members and POST /api/access returned 404. Hosted verification is pending. Full production remains disabled.
