# GYMCREST navigation and session audit

29 Dec 2026 · staging-app source 2bfa64a · audit only

## Reproduction

Local Next build, Playwright Chromium at 390×844 and 1366×844. Used the real login and navigation components with a mocked platform session response. Other access calls returned 503 to isolate navigation from business data. No real credentials or remote session used.

| Action | Heading on both sizes | Path | History length |
| --- | --- | --- | --- |
| Visit login | Sign in | /login | 2 |
| Resume existing session → Open Super Admin | Platform Overview | /admin | 3 |
| Select Subscriptions | Subscriptions | /admin | 3 |
| Select Support | Support | /admin | 3 |
| Browser Back | Sign in | /login | 3 |
| Browser Forward | Platform Overview | /admin | 3 |
| Select Support again and refresh | Platform Overview | /admin | 3 |

Zero logout requests in either run. Sign in appearing alone does not establish session expiration. Real staging session lifetime and physical Android history restoration remain untested.

## Findings by role

| Role | Evidence and impact | Priority |
| --- | --- | --- |
| Super Admin | features/operations/platform.tsx stores active view, ticket and filter in React state. Both shell and quick actions change state without a history entry. Account close replaces the address with /admin. features/operations/gyms.tsx also stores gym detail locally. | High, reproduced for main tabs |
| Owner | components/ui/desk-shell.tsx links to distinct pages. features/members/directory.tsx restores a branch-scoped dues shortcut, but detail, search and page stack are local. features/analytics/desk.tsx accepts branch-scoped dates. | Medium, source review |
| Manager | Same desk links and directory. Branch grants control Reports and Staff in components/ui/desk-access.ts. Directory detail has no independent history entry. | Medium, source review |
| Reception | next.config.ts maps /desk/front-desk to the desk view. Shared directory has local selection and filters. Test return to the same branch and member list. | Medium, source review |
| Trainer | app/coach/page.tsx and features/fitness/coach.tsx keep roster selection and workout tabs under /coach. Back may leave the workspace from a member editor. | High, source review |
| Member | app/me/[section]/page.tsx validates section and features/member-portal/portal.tsx links sections separately, rechecks restored pages and replaces location on logout. No equivalent top-level defect established. | Regression coverage |

## Recommended order and acceptance

1. Give admin screens stable URLs and update both navigation entry points. Preserve /admin as an Overview entry. Back from Support should return to Subscriptions then Overview. Forward, reload and direct links should restore the chosen screen. Account close should restore its originating screen. Avoid trapping Back at the first screen.
2. Review app/login/login.tsx. It starts signed out, offers manual session resume and links to workspaces with ordinary history entries. Check the existing session before displaying sign-in. Replace the completed login step when opening a workspace. Preserve explicit Account access from desk-shell, multiple role choices, MFA, onboarding and recovery. Never redirect a user into a different branch automatically.
3. Give trainer member views and desk details meaningful Back behavior. Restore safe filters, page and scroll by branch. Keep free-text searches, contact information, tokens and unsaved health data out of URLs. Protect unsaved edits.
4. Test all six roles with authenticated fixtures on mobile and desktop. Include Back after logout in another tab, expired session, revoked access, failed network, branch changes, refresh and direct links. Require fresh authorization before restoring private data. The platform session check currently maps a failed fetch to the same unavailable state as denied access.

Local Vitest passed 71 tests in desk-access, portal, fitness, operations, overview and access-errors. These suites supplement the two browser reproductions. They do not certify authenticated browser behavior.

## Local implementation after the audit

Admin links use query addresses on the existing protected route. For example, /admin?view=subscriptions and /admin?view=support keep host resolution, the shell and its session check shared. Separate route files would require another mechanism for sharing the same shell. Native history entries allow Back and Forward. The default /admin still opens Overview. Account and gym detail overlays have history entries. Replacing the completed sign-in step leaves Back at the first workspace screen free to exit the app.

A cookie on the login route triggers a server-backed session check. A verified platform session resumes Overview. Gym accounts keep their workspace choices and MFA prompts. The accounts onboarding route is unchanged. Admin connection errors have a retry action. Server authorization and branch selection are unchanged.

Subscription status and cycle plus branch-specific directory options can survive reload. The trainer assignment is resolved against the current roster and the owner detail ID against the loaded page. Search strings, cursor stacks and API responses are excluded from URLs. Within the mounted Admin shell, per-view memory retains applied searches and pagination and attempts scroll restoration as content loads. It is discarded on unmount. A full reload can lose a search or cursor, and a filtered member outside the returned page cannot be reopened from that URL alone. Unsaved form drafts do not gain persistence.

### Verification scope

Use the local runtime and local Supabase publishable key with NAV_GYM=demo-pulse.localhost for Playwright. Navigation cases in tests/e2e/navigation.spec.ts use intercepted API fixtures. The first full run omitted the local publishable key and two existing host checks received HTTP 503. The rerun included the local key. Live MFA on a deployed revision, physical Android Back, screen reader testing and exact scroll position after asynchronous layout changes remain open.

### Rapid Back regression

In the first expanded run with the local key, Trainer sometimes retained Workout even after the address had returned to /coach. The repeated reproduction failed 9 of 12 attempts. The shared workspace hook now reads location.search via useSyncExternalStore on browser history events and application writes. The same test passed eight consecutive runs across both browser profiles after this change. It asserts both the address and visible roster.

Final local run passed lint, typecheck, production build, 397 unit tests and 46 browser checks (18 new navigation checks across desktop and mobile Chromium). No deployment performed.
