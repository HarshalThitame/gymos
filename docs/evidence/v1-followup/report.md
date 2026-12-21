# V1 follow-up · 21 December 2026

## Database

The hosted GYMOS project and local stack are at 20261221002100. Migration 02100 fixes the search path of the five invoker functions actor, scope, elevated, allowed and term_end. A local isolated rehearsal and restore passed before the hosted change. The Supabase-generated history entry was aligned to the repository version after matching its SQL. The hosted recheck found zero unset function paths, 61 tables with RLS and no direct table reads granted to anon or authenticated. The advisor still reports an informational 57 tables with RLS and no policy. Preserve intentional default denial for command-only tables. Leaked password protection remains disabled. [Supabase documents the paid plan requirement](https://supabase.com/docs/guides/auth/password-security).

Read-only checks used the restricted gymos_runtime staging pooler login with TLS certificate validation. Without a session the identity and scope were null, visible branch and member counts were zero, and desk_admin staff and settings both returned insufficient privilege (42501). The restricted role could not call term_end directly. No customer data was created by these checks.

## Local results

- Lint, typecheck, build, 187 unit tests, 28 Playwright cases and the compiled local Auth suite passed. The static credential pattern scan passed.
- All ten feature scripts passed for onboarding, members, contracts, finance, attendance, reports, website, portal, engagement and billing. The Auth suite exercised a privacy ticket, operator support and MFA. Reminder tests used Mailpit and a simulated bounce.
- [Signed-in browser checks](viewports.json) covered 24 views at 320 and 1280 pixels. No recorded response errors, horizontal overflow or axe violations. Physical devices and manual assistive technology testing remain separate.
- The isolated pilot rolled back all fixtures including the policy change during tax testing. Restore rechecked eight SQL suites. The 60-second database smoke test ran 2,995 transactions with zero failures for 2,000 synthetic tenants and 100 clients. Read p95 was below 19 ms and visit pair p95 below 52 ms. The 612 visits reconciled. This is local database evidence only.

## External evidence and remaining decisions

Read-only Razorpay test API checks found four pending subscriptions with one payment each, an issued invoice and no paid second period. The failed-payment list included card_mandate_current_cycle_allowed_debit_exceeds. Do not resubmit mandates. Two hosted SaaS invoice amounts matched two payments. No webhook was pending. One unmatched cancellation in review matched a cancelled zero-payment provider test subscription by reference fingerprint. The review row is preserved. No charge, retry, cancellation or refund was initiated.

The local private staging worker copy matches the reviewed billing changes. No remote worker or app deployment was performed. The Vercel project lookup returned 403. No staging mail recipient, sender or Resend key was available in the checked local configuration. Hosted delivery and scheduler operation remain unverified. Real-data pilot and launch remain on hold pending hosted recovery, monitoring, policy decisions and field checks.
