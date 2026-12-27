# GymCrest · GO-4 · Memberships and attendance

26 December 2026 · Local Next production build with disposable Supabase Auth and PostgreSQL data.

[Memberships](../design/owner/go4/membership-1440-dark.png) · [Mobile memberships](../design/owner/go4/membership-390-light.png) · [Visits](../design/owner/go4/visits-1440-light.png) · [Mobile visits](../design/owner/go4/visits-390-dark.png)

## Desk workflow

- [Memberships](../features/memberships/desk.tsx) uses the selected branch and live contract permissions. Owners publish new codes or revised terms in rupees. The API accepts integer paise. Existing periods retain their terms. New periods start pending. Finance must record payment or approved credit before activation. A pending renewal keeps the current paid period usable.
- The database determines local dates, month-end anchors and the next start. A renewal follows the last period or begins on or after today for a lapsed member. Freezing shifts successors, resuming returns unused days and cancellation applies to the last uncancelled period. A reason and current revision are required.
- [Coverage](../features/memberships/coverage.tsx) shows current access ahead of future periods, then the nearest scheduled start and otherwise the latest remaining term. The displayed end is inclusive. It uses the last contract read, limited to 50 periods. The database rechecks eligibility at entry. Concurrent changes can invalidate a displayed result.
- [Attendance](../features/attendance/desk.tsx) separates eligibility, visit lookup and manual entry. Only an explicit check-in submits manual entry. Changing the number clears the previous review and override reason. Owner override requires an expired membership and a reason. Visits show up to 50 results in IST, open first. The board polls while visible. Check out an open visit before another entry.
- The existing display binds QR rotation to the provisioning session. Return to the desk and revoke to invalidate the display. The member portal scans as the linked member. No changes to backend, grants, payment providers, Super Admin or database schema.

## Local verification

Use a loopback Next server and local Supabase only. Run GO4_SHOTS=design/owner/go4 python3 scripts/test_owner_shell.py PORT and python3 scripts/test_auth.py PORT separately to respect the shared loopback quotas. The owner fixture seeds original paid snapshots so same-day resume can restore the calendar anchor. It deletes the synthetic tenant and Auth account after each run.

- The final seven-stage owner run passed with cleanup. The browser created a ₹999.25 plan, requested and cancelled a pending period, froze and resumed a paid membership on the same date, then requested a renewal while retaining eligibility. Expired check-in was denied before the reasoned owner override succeeded. Changing subjects cleared the reason. Visit search sent no manual command. Manual entry, both checkouts, QR display and revocation succeeded.
- Chromium checked populated memberships and visits for document overflow and axe WCAG A/AA rules at 320, 390, 768 and 1440 CSS pixels in both themes, plus the QR display at 320. These are emulated viewports. No physical camera, device or hosted verification.
- Production build, TypeScript, ESLint, 380 Vitest cases and 28 standard Playwright cases passed. The local contracts, attendance, members and reports scripts passed. The branch_matrix, desk, revocation, grants and session_guards SQL rollback suites passed.
- During development, an incomplete paid fixture lacked history for resume. The fixture now seeds the original snapshot. A browser check also matched the Next route announcer and now targets the main alert. A concurrent run timed out waiting for the plan form. The complete final run passed without changing limits or privileges.
- The first full Auth regression found two links named Finance. The contextual link now has the accessible name Finance for invoices and payments. The seven-stage run and screenshots preceded this label-only adjustment. On the rebuilt application, the unchanged Auth suite passed including Memberships to Finance, attendance, member scanning with a simulated camera, stale and expired QR rejection, replay, revocation and the manual/QR race. All 324 foreign-branch denials, Super Admin MFA, role isolation, keyboard, theme and recovery checks passed. Static checks, unit tests and standard Playwright were repeated successfully.
