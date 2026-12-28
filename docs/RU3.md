# RU-3 · Trainer

28 December 2026 · Local implementation

## Access and roster

The owner can invite a Trainer from the account page. The recipient signs in on the verified gym host, opens Accept invitation, submits the private code and chooses Open coach workspace. Owner or Manager assigns a member from Staff. The existing [fitness contract](PHASE_D_VERIFICATION.md) controls branch grants, assignment dates and subscription eligibility.

[Coach](../features/fitness/coach.tsx) at `/coach` uses the shared shell with a separate branch preference and a trainer-only grant filter. This avoids granting directory or financial access. The public `/trainers` page stays separate. The authenticated dashboard supplies the local day. A one-day request then provides current assigned and draft counts plus workout starts and logged members for that day. Search uses the active fitness roster, independent of dashboard pagination. A draft count is available per branch. Open a member to see individual revisions.

## Plans and progress

The [editor](../features/fitness/editor.tsx) uses the branch exercise library and the selected assignment. It supports ordered exercises, sets, reps, effective dates, nutrition guidance, draft saves, member previews and publication. Revisions remain visible. A stale save preserves the typed values and blocks submission until a deliberate reload. Copy any unsaved edits before reloading or switching members or tabs. Text fields follow the API's single-line restriction.

Progress accepts actual reps by set against a published workout, plus weight in kg, height or waist in cm and body fat in percent. Only the original author can correct a reading. Progress shows current values and available changes. Notes load separately on demand. They are absent from the roster and plan preview. No member IDs or note content are persisted in browser storage.

The server checks the active assignment on every scoped operation. A denied write clears the detail and roster. The open detail also rechecks the roster on focus, on returning to the tab and every 20 seconds while visible. This limits stale display without adding a realtime service. A backgrounded tab can retain its previous view until it resumes. No migrations, new permissions, production access or payment changes.

## Local verification

[Desktop light](evidence/role-ui/coach/1440-light.png) · [Desktop dark](evidence/role-ui/coach/1440-dark.png) · [Mobile light](evidence/role-ui/coach/390-light.png) · [Mobile dark](evidence/role-ui/coach/390-dark.png) · [Results](evidence/role-ui/coach/checks.txt)

- Run `python3 scripts/test_owner_shell.py PORT coach` with a local production build and the disposable Supabase stack. [Browser assertions](../scripts/check_coach.mjs) use an MFA owner and two separate trainer accounts. Owner invitations and assignment changes go through the API. Trainer acceptance and authoring run in Chromium.
- The workout draft passed overflow and automated axe checks in both themes at 320, 390 and 1440 px. Progress and private notes were checked at 320 px. Keyboard selection focuses the member heading. This is scoped browser evidence, without a manual screen reader audit.
- A concurrent nutrition revision caused a conflict with unsaved wording preserved. After reassignment, the old tab received 403 on a note write, cleared the member and showed an empty roster on reload. Owner note access was denied. The replacement saw no prior notes. SQL verified two publications, two progress entries and one note.
- [Database suite](../scripts/test_fitness.py) covers assignment windows, publication races, corrections, member visibility, revocation, wrong branches and subscription expiry. The member workspace remains RU-4.
