# GymCrest · GO-6 · Staff, settings and trainer access

26 December 2026 · Local production build with disposable Supabase Auth and PostgreSQL fixtures

[Staff desktop](../design/owner/go6/staff-1440-dark.png) · [Staff phone](../design/owner/go6/staff-390-light.png) · [Settings desktop](../design/owner/go6/settings-1440-light.png) · [Settings phone](../design/owner/go6/settings-390-dark.png)

## Branch controls

[Administration](../features/administration.tsx) retains the existing desk shell and live branch grants. Owners invite receptionists, managers and trainers, review pending invitations, cancel unused codes and remove eligible branch roles. Trainer invitations and assignments require Growth or Professional. The owner shares the private code directly. No outbound messages were sent.

[Working hours](../features/branch-controls.tsx) appear in Settings for owners and Staff for managers, keeping gym profile editing owner-only. Each Monday-first day is closed or has one local opening interval ending later that day. A missing schedule is identified separately. The schedule is informational and does not republish website hours or limit attendance.

Profile and hours share the branch revision. The editor checks both reads agree and advances the shared revision after either save. A conflict requires refreshing and reviewing the saved values. Unsaved edits in the other form survive a successful save. The gym display name is shared across branches while the revision is branch-specific. Simultaneous display-name edits on different branches can overwrite one another under the existing database contract.

The assignment form looks up an active member number and offers trainers with a grant in the selected branch. Dates include the start and exclude the end. Replacement immediately retires the previous assignment, even for a future start. Changing the member clears the prior result. Assignment writes carry the observed assignment ID or null. Removing a trainer grant retires assignments through the existing database trigger. Staff do not request coaching notes or plan history.

## Verification

Run GO6_SHOTS=design/owner/go6 python3 scripts/test_owner_shell.py PORT on a loopback build. Run python3 scripts/test_auth.py PORT separately to respect shared quotas. The [fixture](../scripts/test_owner_shell.py) uses synthetic accounts and removes its tenant and users. The [browser checks](../scripts/check_owner_shell.mjs) exercise a second tab, role changes, removal and the manager branch.

- The owner saved a new branch address with an unsaved Monday interval, then saved 06:15–21:30. The second tab's stale save failed. The manager branch saved Sunday 08:00–12:00. Independent reads checked all seven days in both branches.
- A trainer invitation was created and cancelled, and the owner row had no removal button. Creating, replacing, ending, assigning again and removing the trainer left three retired assignments. The browser requested only assignment management operations.
- Local test_fitness.py, test_core.py and test_core_branches.py passed. Coverage included stale assignment rejection, trainer replacement, private-note isolation, revocation and invalid hours. SQL rollback suites branch_matrix, desk, revocation, grants and session_guards passed, including direct rejection of owner removal.
- Browser coverage uses Chromium viewport emulation and selected axe WCAG A/AA checks. Physical phones, hosted infrastructure, and production data were not used. No new migration, payment provider work or deployment.
- Final production build, lint, TypeScript, 381 unit tests and 28 standard Playwright tests passed. All nine owner stages and cleanup passed after the mobile label adjustment. Staff and Settings passed overflow and axe checks at 320, 390, 768 and 1440 CSS pixels in both themes.
- The full local Auth suite passed including 324 foreign-branch denials, invitations, manager hours, trainer private-note isolation, Super Admin MFA, revocation and recovery.
