# SA-2 · GYMOS Hybrid application shell

Review target is the authenticated local Next.js production build at /admin. Screenshots use the real local API and disposable Supabase users, including TOTP. Local record counts and dates are test evidence only. No deployment, hosted access or production verification is implied.

## Visual review

|Viewport|Light|Dark|
|---|---|---|
|1440 × 960|[Desktop](evidence/sa2/1440-light.png)|[Desktop](evidence/sa2/1440-dark.png)|
|1280 × 800|[Laptop](evidence/sa2/1280-light.png)|[Laptop](evidence/sa2/1280-dark.png)|
|1024 × 768|[Small laptop](evidence/sa2/1024-light.png)|[Small laptop](evidence/sa2/1024-dark.png)|
|768 × 1024|[Tablet](evidence/sa2/768-light.png)|[Tablet](evidence/sa2/768-dark.png)|
|390 × 844|[Phone](evidence/sa2/390-light.png)|[Phone](evidence/sa2/390-dark.png)|
|320 × 640|[Small phone](evidence/sa2/320-light.png)|[Small phone](evidence/sa2/320-dark.png)|
|Compact rail|[Light](evidence/sa2/compact-light.png)|[Dark](evidence/sa2/compact-dark.png)|
|Navigation drawer|[Light](evidence/sa2/drawer-light.png)|[Dark](evidence/sa2/drawer-dark.png)|
|Profile disclosure|[Light](evidence/sa2/profile-light.png)|[Dark](evidence/sa2/profile-dark.png)|

Each viewport uses both themes. Checks cover page width, selected element bounds, sibling intersections, axe, keyboard traversal, active navigation and persistence across reload including the HTML before hydration. The rail toggles above 1000 px. At 1000 px and below the keyboard opens a modal drawer and Escape restores focus. At 700 px and below the mobile dock includes Subscriptions, Sales, Support and More. More opens all five destinations. Screenshots are viewport captures and content below the fold is scrollable.

## Comparison with approved Concept D

- The navy rail, teal action tokens, typography, tile ordering, attention strip and controls follow the approved concept. The existing operations service supplies the four current figures. A missing summary renders unavailable values. Zero remains a numeric result. Amounts use INR formatting with up to two decimal places.
- The landing view is Subscriptions. Refresh reloads this list. The header shows the current view and the actual Account link. SA stands for the role. There is no invented account name, timestamp, fake notification, global search or prototype switcher.
- Only past due and suspended counts are in the current summary. They are informational until supported server filters exist. No failed invoice evidence or ticket count is inferred. Registration charts, period selectors, conversions, sales graphs and dashboard widgets remain outside this phase.
- Table rows become labeled records on phones. The subscription confirmation requires an audit reason and shows the effect on billing. The existing sales flow no longer offers manual paid advancement, which the database already rejects. Existing ticket, audit and email interfaces remain operational.
- The role-neutral layout is shared by composition. Other roles retain their own UI pending their approved phases. On small screens Audit and Email are reached through More. The platform navigation is never offered to users who have not completed the platform session check.

## Shared component inventory

|File|Components|Use|
|---|---|---|
|[Shell](../components/management/shell.tsx)|ApplicationShell, AppSidebar, AppHeader, MobileNavigation, ActionMenu|Receives authorized destinations, current view, profile and selection callback. Disclosure uses normal tab order and Escape.|
|[Controls](../components/management/controls.tsx)|PageHeader, MetricCard, AttentionStrip, StatusBadge, DataUnavailable|Text and values come from the caller. A missing metric remains distinct from zero.|
|[Controls](../components/management/controls.tsx)|ConfirmationDialog, DetailDrawer, EmptyState, ErrorState, LoadingSkeleton, Toast|Existing native Modal and Feedback primitives handle dialogs and feedback. Toast reflects confirmed saves.|
|[Controls](../components/management/controls.tsx)|ChartContainer, SearchInput, FilterControls|Reusable figure, labeled search field and accessible group. No unsupported controls are mounted. DetailDrawer is also reserved for future authorized detail views.|
|[Primitives](../components/ui/primitives.tsx)|DataTable, Button, Modal, Feedback, Field|Reused without changing unrelated role surfaces.|
|[Theme](../components/management/management.css)|Management tokens, responsive regions and motion|Scoped styles with reduced motion, focus, shell surfaces and state colors.|

## Verification procedure

Use the repository local Supabase setup with synthetic data. Run the build, start Next on 127.0.0.1 port 3430 and run the existing scripts/test_auth.py 3430 harness with GYMOS_SHELL_SHOTS set to docs/evidence/sa2. The shell script accepts only loopback and receives ephemeral tokens via stdin. Run browser regression separately on 3417. Avoid overlapping full runs within the local five-minute throttling window. The standalone design folders stay outside application lint. Only their pre-existing JS/CJS preview scripts are excluded. No dependency or configuration change to authentication, provider, database or deployment is required.

## Verification results · 24 December 2026

- The local production build compiled all routes including dynamic /admin. TypeScript, application lint with zero warnings, and diff whitespace checks passed. The unit run passed 335 tests across 30 files, including four token contrast tests for normal text and focus in each theme. Vitest emitted a future configuration loader notice.
- Playwright passed 28 cases across desktop and mobile. The authenticated Chromium matrix separately passed 12 combinations, with zero reported axe violations in the scanned subscriptions views. Account keyboard focus, Escape, theme persistence and reload were exercised in each. The email read-only view, absence of navigation before MFA and after revocation, and cancellation of the access dialog were tested separately.
- Earlier axe output identified a profile label mismatch, corrected before the final pass. A repeated Auth run hit the existing five-minute rate limit. Limits remained unchanged.
- Operations and commercial SQL checks passed against local Supabase using the documented test role and transaction rollback. The previous sales assertion used the first row and failed with pre-existing leads. The test now locates its unique fixture through pagination and confirms identity after the stage change. No migration changed. The network-isolated restore compared 77 table digests and passed all 15 database suites.
- The evidence covers local synthetic accounts only. It does not certify hosted identity, physical devices, Safari, Firefox, assistive technology or production readiness. No external payment or delivery flow was exercised. The contrast tests cover named token pairs. Automated bounds checks do not prove every possible string length or interactive state.

The final full local Auth harness completed successfully after the throttle window. It covered real MFA, owner-to-platform support replies, platform audit and sales access, email monitoring, grant revocation, trainer isolation and 324 denied foreign-branch requests across five roles. The [review ZIP](evidence/sa2/GYMOS-SA2-review.zip) includes 18 application screenshots and 12 reference images. All 21 gallery selections loaded in Chromium.

## Changed paths

Application code is in app/admin/page.tsx, components/management/{controls.tsx,shell.tsx,management.css}, features/operations/{desk.tsx,platform.tsx} and features/email-center.tsx. The latter passes permission loss to the platform gate. The existing owner and member email workflows keep their own controls.

Tests and tooling are in scripts/{test_auth.py,check_shell.mjs}, tests/{db/operations.sql,e2e/access.spec.ts,management-colors.test.ts} and eslint.config.mjs. Documentation is in PLANS.md, docs/{ARCHITECTURE,DESIGN_SYSTEM,PROGRESS,ROADMAP,UI_HANDOFF,SA2}.md and [the screenshot gallery](evidence/sa2/index.html).

## Decision

Ready for SA-2 review. Approval is required before introducing platform dashboard reads or implementing SA-3. The Phase I release hold is unchanged.
