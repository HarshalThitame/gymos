# GymCrest · GO-1 owner navigation

26 December 2026 · local review · base 812b59b with existing workspace changes. [GO-0 findings](GO0.md) · [Owner visual rules](OWNER_UX2.md)

## What changed

- Overview, Members, Memberships, Attendance, Finance and Reports use one primary navigation. More opens a keyboard-accessible drawer for Leads, Website, Staff, Settings, Subscription, Email, Support and Account as permitted. Email and support retain their gym-wide screens. The account page continues to list entry points for the whole identity.
- The [desk shell](../components/ui/desk-shell.tsx) applies the gold crest, electric lime and dark default to the selected owner branch. The two-row mobile navigation keeps the main operations visible. Other desk users share the branch rules and navigation component. Super Admin uses its existing shell.
- The [access mapping](../components/ui/desk-access.ts) groups live grants by branch ID before checking links. Multiple roles on one branch retain their capabilities. A different branch never supplies owner controls. Server authorization remains authoritative. No migration, API, billing or provider changes.
- Store only the last branch ID and explicit color preference per browser tab on that gym origin. On first use select an eligible branch. On a later denied destination keep the branch and show the restriction. When the selected grant disappears, require a new explicit choice. With unavailable browser storage, persistence across page loads is unavailable.
- Session checks run on workspace mount, branch selection, session broadcasts and persisted page restoration. Switching discards the old workspace and cancels pending session reads. No background polling. A grant revoked by another administrator is detected on revalidation. Existing server checks still govern each command. Authorization errors, missing rights and retryable connection failures have separate paths. Owners retain subscription recovery and support links when ordinary directory access expires.
- The owner chart, new Today metrics and renewal queue belong to GO-2. The overview still reads the current reports contract. No prototype balances or synthetic UI values were embedded.

## Local evidence

[Desktop dark](../design/owner/go1/1440-dark.png) · [Desktop light](../design/owner/go1/1440-light.png) · [Phone dark](../design/owner/go1/390-dark.png) · [Phone light](../design/owner/go1/390-light.png)

The screenshots show actual local application reads for a disposable gym with no transactions. A desktop Chromium viewport simulates the phone width. The screenshots do not demonstrate a live hosted tenant.

- [Unit tests](../tests/desk-access.test.ts) cover grant order, foreign-branch separation, missing grants, manager boundaries and owner recovery. All 379 Vitest tests passed in 34 files. TypeScript and local Next production build passed.
- The existing local scripts/test_auth.py regression completed including owner MFA, member CRUD, imports and exports, attendance QR, finance and reports, subscription reads, 324 foreign-branch HTTP denials, Super Admin keyboard/theme checks, grant revocation and recovery. The expected invalid media request returns 422. No provider checkout was attempted.
- [Local owner fixture](../scripts/test_owner_shell.py) uses synthetic Supabase Auth with MFA. Run against a loopback Next build with python3 scripts/test_owner_shell.py PORT. The [browser assertions](../scripts/check_owner_shell.mjs) test Baner with owner plus reception, Kothrud with reception only, branch-specific members, refresh and restricted deep links. A removed branch is tested by restoring its old ID after deleting the grant. A 503 and a broadcast-triggered 401 are simulated separately from the live local session.
- All three fixture stages passed. The expired trial maps to restricted in subscription_command. The original test incorrectly expected expired and was corrected to assert the public label. The actual download contained only A101 from Baner, excluding B101. A real local logout followed by the session signal removed the recovery controls. Fixtures were cleaned up.
- Ten overview width/theme combinations at 320, 390, 768, 1024 and 1440 px plus the open drawer passed horizontal overflow and targeted axe checks. Escape restored focus. All 28 standard Playwright cases and ESLint passed. An earlier lint run caught an unreferenced script-local icon constant in the offline design preview. That script now exposes its icon map explicitly to the consuming page.

Local GO-1 review only. Hosted verification, physical device checks and GO-2 remain separate. No push or deployment.
