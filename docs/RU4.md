# RU-4 · Member

28 December 2026 · Local implementation

## Home and navigation

The linked member shortcut and PWA launch open [Home](../features/member-portal/details.tsx) at `/me/home`. The manifest ID and existing pass, scan, receipts, attendance and preferences links remain valid. Home shows the gym, branch, membership dates, active days left (including today), dues, latest receipt with any refund and up to three recent visits. The dashboard calculates days left using branch dates. Scan opens the existing scanner, which checks eligibility separately and requires a live QR. The dashboard cannot approve entry.

## Fitness

`/me/fitness` is read-only. Published workouts include ordered exercises, instructions, sets and reps. Nutrition and workout revisions have effective dates. The latest publication in each category opens first, including future-dated publications. This is a history view, with no assumption that the newest plan applies today. Progress shows measurement dates, units, changes where available and corrected workout sets. Published history remains available after a coaching assignment ends.

## Session boundaries

[MemberPortal](../features/member-portal/portal.tsx) requests the linked membership on the verified gym host. The secondary request uses that branch and the portal session marker. The [access handler](../server/access.ts) rejects a supplied mismatched marker. Existing API clients without a marker retain their authenticated self-only reads. The fitness request uses only the mine operation, with no member selector. The client checks the returned membership number. Separate reads preserve the existing API and can reflect different instants if the ledger changes during loading.

The portal clears its view on hide, offline, session change and expiry. Signing out stops portal refreshes. The browser retains no fitness data in app storage. A failed connection requires an explicit retry or reconnection.

## Reproduction

Use the local production build with disposable Supabase Auth on loopback. Run `GYMOS_MEMBER_SHOTS=docs/evidence/role-ui/member python3 scripts/test_auth.py PORT member`. The member mode ends after the [portal](../scripts/check_portal.mjs) and [member workspace](../scripts/check_member_home.mjs) checks. All fixture data is synthetic. Run `python3 scripts/test_portal.py` separately for database invitation and revocation checks.

## Local checks

[Home light](evidence/role-ui/member/home-390-light.png) · [Fitness dark](evidence/role-ui/member/fitness-390-dark.png) · [All screenshots](evidence/role-ui/member/) · [Check results](evidence/role-ui/member/checks.txt)

- Two distinct local Auth accounts accepted invitations. The first had two receipts, a refund, a published workout, a nutrition revision, a weight measurement and a workout log. The second checked in with a simulated camera stream and had no receipts or coaching history. Switching accounts cleared the first member’s fitness data.
- The server denied the other session’s marker on both new reads. Tests rejected a member number in the mine command, confirmed draft and note isolation and checked foreign branch denials. The browser checked camera denial, QR decoding, stopped camera tracks, offline behaviour, preference changes, an empty Cache Storage list and a denied Home request after logout.
- Home and Fitness passed horizontal overflow and automated axe checks in light and dark themes at 320, 390 and 1440 px. The first run flagged scan button contrast during the theme transition. Its fill and text now change together.
- Chromium loopback evidence only. Physical camera hardware, installed PWA behaviour and manual screen reader use remain untested. RU-5 is separate.
