# GymCrest · GO-7 · Website, leads and email

26 December 2026 · Local Next production build · Supabase Auth and PostgreSQL

[Website](../design/owner/go7/website-1440-light.png) · [Registration](../design/owner/go7/leads-390-dark.png) · [Email](../design/owner/go7/email-390-light.png)

## Owner workflow

- Open Website from More on an eligible branch. Save public details and photos, check the private preview and publish the saved version as owner. Restoring a snapshot creates a draft. Publishing and unpublishing affect the gym website. Public name and hours are independent of Settings. The existing GO-6 concurrent cross-branch display-name overwrite risk remains.
- A consented website enquiry enters Leads. Record contact, assign a follow-up, then book or reschedule a future half-hour slot in IST. Booking sets the visit stage and next follow-up. The database permits one open lead per branch and slot. Hours are informational.
- Convert from visit after confirming adult registration. The recorded phone comes from the enquiry. Check shared numbers in Members before accepting a duplicate. Registration creates an active member and links the lead atomically. Membership purchase and email opt-ins are separate.
- The HTTP schema rejects setting converted through ordinary activity. The existing restricted SQL dispatcher retains legacy stage transitions for compatibility. Older unlinked conversions are identified in the UI. No backfill or migration.
- Email uses the owner desk and existing session-bound commands. The subscription trial preference is personal. Verified Reply-To applies across the gym. Delivery records cover assigned branches and personal gym notices. Provider acceptance and confirmed delivery are distinct.

## Local evidence

Run GO7_SHOTS=design/owner/go7 python3 scripts/test_owner_shell.py PORT go7 against a local production build. The disposable owner published a site, changed the draft while an anonymous visitor still saw the live headline, submitted an enquiry through that visitor, restored the saved snapshot and unpublished. The owner recorded contact, booked a trial and registered a member. A SQL join verified one linked registration with the original phone, branch and trial. Consent persisted across reload and was withdrawn. A verified mailbox was selected and removed.

Chromium overflow and selected axe WCAG A/AA checks passed at 320, 390, 768 and 1440 pixels in light and dark themes for all three screens. Twelve screenshots cover 390 and 1440. Physical devices and hosted provider delivery were outside local verification.

- Production build, lint, typecheck, 382 unit cases and 28 standard Playwright cases passed.
- Local test_website.py, test_core.py and test_engagement.py passed including snapshot isolation, role restrictions, slot collision, concurrent conversion, retries, bounce handling and Mailpit.
- The separate check_email_center.mjs fixture passed all 18 audience, theme and width combinations with simulated queue data after waiting for theme transitions. Live authorization was verified separately.
- SQL rollback suites email_center, email_outbox, branch_matrix, desk, revocation, grants and session_guards passed.
- All nine prior owner stages and test_auth.py passed including 324 foreign-branch denials, platform MFA, revocation and recovery. Fixtures were removed.
- No payment provider changes, push or deployment. Stop before GO-8.
