# GymCrest · GO-8 · Owner setup and recovery

27 December 2026 · Local production build · Disposable Supabase Auth and PostgreSQL fixtures

[Setup on mobile](../design/owner/go8/setup-390-dark.png) · [Subscription](../design/owner/go8/subscription-1440-light.png) · [Support](../design/owner/go8/support-390-dark.png)

## Access paths

- The accounts host shows owner setup progress, theme choice, email verification and resume. Resume re-reads the saved step. Only the gym host opens the desk. The authenticated handoff uses the verified domain and never places tokens in the URL.
- Recovery uses the existing Supabase confirmation code, existing session and pre-enrolled backup authenticator. Enroll a second device from Account while signed in at the gym. A fresh login can use either enrolled device. Loss of all devices requires verified assistance. No password reset service, administrative bypass or transfer of ownership was added.
- Restricted owners retain subscription and support navigation even without invitation access. Subscription usage is gym-wide. Export is a private JSON directory for the selected branch, including archived entries. A failed action clears the old subscription view. The existing provider controls are unchanged. No provider action is required for recovery.
- Support uses owner desk navigation. Owner tickets are gym-wide. Switching branches remounts the workspace and rechecks the grant. Privacy review requests open tickets only. Export fulfilment or account deletion requires separate review.
- Suspension blocks the gym host entirely. External support must independently verify the owner during suspension. Expiry and suspension do not grant access to another tenant.

## Reproduction and observations

Use a loopback Next build and local Supabase with Mailpit. Run each suite separately to avoid shared throttle limits.

- GO8_SHOTS=design/owner/go8 node scripts/check_onboarding.mjs PORT --go8 exercises an expired signup code by backdating only the synthetic unconfirmed account. Auth rejected it. The browser resumed verification, requested a fresh code, verified, enrolled MFA, saved gym details, resumed the draft, chose Growth and retried activation. The database showed a single provisioned gym with a 336-hour trial and WebP logo.
- In that same browser the new owner signed in at the gym, added a member, created a plan, requested membership, issued an invoice and recorded a synthetic ₹999.50 cash receipt. The balance reached zero and SQL confirmed a paid membership. This is an internal ledger test. No money moved. Backup enrollment, sign-out, second-device sign-in, expiry and handoff back to the restricted subscription passed.
- GO8_SHOTS=design/owner/go8 python3 scripts/test_owner_shell.py PORT go8 checks the mixed-role expired fixture. Only the owner's branch remained available. The downloaded file contained A101 and excluded B101. Subscription commands were read and export only. The browser opened a ticket, replied, closed it, verified replies were disabled and submitted a separate export review. SQL counted one closed ticket and three messages. Suspending the same fixture returned 404 for gym login, support, subscription, export and the ticket list.
- The first support cleanup encountered an outbox foreign key. Cleanup now removes fixture email attempts and jobs before tickets. Both earlier disposable gyms and users were removed and absence was checked.
- Chromium document overflow and selected WCAG A/AA axe checks passed for plan selection, restricted subscription and populated support at 320, 390, 768 and 1440 CSS pixels in both themes. The [gallery](../design/owner/go8/) contains 12 screenshots at 390 and 1440. Physical devices and hosted delivery remain untested.
- Local test_onboarding.py covered concurrent slug claims, retry, MFA, ownership, branch cap and expiry. The operations, revocation, session_guards, grants and branch_matrix SQL rollback suites passed, including foreign ticket isolation and stale replies.
- Build, lint, typecheck, 382 unit cases and 28 standard Playwright cases passed. The database still has 38 migrations. No migration, push or deployment.
- The member signup control verified an email without starting owner setup. The full test_auth.py run passed with 324 foreign-branch denials, owner to Super Admin support and back, MFA, revocation, restricted access, exports, CRM, website, email and trainer privacy. The owner support check uses the desk's Light and Dark buttons. The platform keeps its Dark mode switch.
- The existing GO-6 shared-name concurrency limitation remains. GO-8 does not write existing branch profiles. Stopped before GO-9.
