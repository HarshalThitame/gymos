# GymCrest · isolated production setup

27 December 2026 · Local build rehearsal. No live cutover.

## Target

Use only the existing Vercel team `harshaldevwork-7764s-projects` and project `gymos`. The current public static demo remains the fallback when production app variables are absent. Keep the Apex website on the existing apex and www records. Keep the two protected staging branches separate. No provider billing activation.

|Address|Purpose|
|---|---|
|gymcrest.harshalcreative.site|Public marketing|
|accounts.gymcrest.harshalcreative.site|Sign-up, sign-in, account setup and recovery|
|admin.gymcrest.harshalcreative.site|MFA-protected platform workspace|
|{slug}.gymcrest.harshalcreative.site|Verified gym host, staff and member access|

## Activation order

1. Verify access to the original Vercel team and project. Confirm that a separate Free Supabase project can be provisioned without changing the plan, pausing an existing service or using staging. Compare its project ref against the staging ref before selecting it. No real customer data in rehearsal.
2. On the approved empty target, check migration history, review all 44 existing migrations and apply in order. Never mark an empty database as migrated. Verify roles, grants, RLS, TLS and sign-in with an isolated operator. Review preview-only aliases and automation before enabling any worker. No worker keys on the web project.
3. Configure Auth with the accounts origin, exact allowlist, TOTP and approved email sender. Use [confirmation](../supabase/templates/confirmation.html) and [recovery](../supabase/templates/recovery.html) code templates. Verify expiry, replay denial, MFA and global logout with a disposable identity.
4. Attach the base and wildcard under gymcrest only. Use the exact DNS values from the original Vercel project. With external DNS follow [Vercel wildcard certificate delegation](https://vercel.com/docs/domains/working-with-domains/add-a-domain). Check existing challenge records before delegation. Keep registrar nameservers and Apex records intact. Verify TLS on accounts, admin and a sample tenant.
5. Set the following variables only on that project's production target, using private environment storage for connection material. Confirm a Git deployment from main with the intended commit. A working preview alone does not verify production.

|Variable|Value or source|
|---|---|
|APP_ENV|production|
|APP_ORIGIN|https://accounts.gymcrest.harshalcreative.site|
|GYMOS_BASE_HOST|gymcrest.harshalcreative.site|
|GYMOS_PLATFORM_HOST|admin.gymcrest.harshalcreative.site|
|PRODUCTION_SUPABASE_REF|New project ref|
|NEXT_PUBLIC_SUPABASE_URL|https://{ref}.supabase.co|
|NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY|New project's publishable key|
|GYMOS_RUNTIME_URL|Restricted gymos_runtime login for the same ref, direct or Supavisor|
|GYMOS_SUPABASE_CA|Project CA in PEM format|

Vercel supplies VERCEL_ENV and VERCEL_GIT_COMMIT_REF. Remove staging refs, preview scopes, test flags and billing variables from this target. Keep production credentials out of Git and the browser. Retain a prior deployment for rollback. Verify restricted access, tenant separation, one complete signup and actual delivery, performance and recovery before accepting users.

## Local verification

Build from a clean checkout without local .env files. Use synthetic credentials in the production shape for routing only. Start the build bound to 127.0.0.1 on port 3496 and run `node scripts/assurance/production-hosts.mjs`. The probe tests host routing, content security policy and same-origin rejection. It does not contact a real production database or authenticate a user. See [results](evidence/production-setup/checks.txt).

## Vercel domain registration · 27 December 2026

Verified the original team and project using the scoped CLI. The Git deployment for c66226b is a ready preview. The production target still points at the static demo. Vercel accepted both gymcrest.harshalcreative.site and *.gymcrest.harshalcreative.site on the production target. Both returned configuredBy null and misconfigured true because external records are absent. Domain verification alone does not prove routing or TLS.

The harshalcreative.site zone uses dns1.registrar-servers.com and dns2.registrar-servers.com. Leave the existing apex, www and nameservers alone. Use these relative hostnames in that zone. Check for newly added records before saving. Obtain the project recommendation again if this setup is resumed after a project change.

|Type|Host|Value|
|---|---|---|
|CNAME|gymcrest|497fe65348ee84f7.vercel-dns-017.com.|
|CNAME|*.gymcrest|497fe65348ee84f7.vercel-dns-017.com.|
|NS|_acme-challenge.gymcrest|ns1.vercel-dns.com.|
|NS|_acme-challenge.gymcrest|ns2.vercel-dns.com.|

The last two records delegate certificate validation for the wildcard. Confirm support at the external DNS provider. Routing before the app cutover can expose the existing synthetic demo on these names. No DNS or production variable change was performed in this step.

## 27 December 2026 · Hosted preflight

Google DNS returned the expected CNAME for the base and accounts hosts. Both registrar nameservers returned only ns1.vercel-dns.com for the ACME delegation over UDP and TCP. Recheck ns2 before editing. HTTPS GET returned 200 with certificate validation on the base, accounts, admin and sample hosts. Let's Encrypt issued separate base and wildcard certificates expiring 27 March 2027 UTC. This verifies demo reachability only.

Both accessible organizations reported Free and each has one active project. The Supabase create request for GymCrest Production in GYMOS returned HTTP 400 for the owner limit of two active Free projects. No project was created. Resume with an independently owned Free organization with available capacity and authorized project access. Keep the current capped account out of owner and admin roles on that organization. Verify the empty target and region before migrations.

Added APP_ORIGIN, GYMOS_BASE_HOST and GYMOS_PLATFORM_HOST from the table to gymos Production only. Verified the variable names via CLI. APP_ENV remains demo. Five database-dependent values remain unset. Environment tests passed 26/26. No migrations, push, promotion or hosted application E2E. The current main build forces demo until the local production changes ship.

## 27 December 2026 · Staged full build

The owner freed a slot and the GYMOS organization remained Free. Created GymCrest Production in Seoul (edpcdkabhqigfuvtrqoc). The initial public and gymos table count was zero. The linked CLI dry run and apply used a temporary separate directory. Compared all 44 ledger versions with the repository. All 77 gymos tables enabled RLS, with zero preview aliases and tenants. Enforced database SSL. Checked the restricted gymos_runtime role over verified TLS on direct and both pooler ports. The application uses the transaction pooler. An unknown host resolved to null.

Configured accounts origin, exact allowlist, email confirmation, 8-digit codes, 600-second expiry and TOTP. The default Free email provider rejected custom templates. The owner approved notifications@gymos.harshalcreative.site. Configure a dedicated domain-scoped Resend SMTP credential in Supabase Auth. Apply both templates above and verify actual delivery before opening registration.

All nine production variable names verified on the original gymos Vercel project. Source snapshot 9733f5e on local release/gymcrest-production-9733f5e matches the app changes in staging-app. Vercel CLI deployed the isolated main checkout with --prod --skip-domain. Deployment dpl_5fzv5GpyiEuS2knDzk3kuQJ4c1kk reached READY. No Git push or domain promotion. Public addresses retained the prior demo. Future production builds now receive app credentials. Keep main aligned with the intended release before any new deployment.

Typecheck, lint, 394 tests, local production build and 11 loopback host probes passed. A temporary confirmed user exercised the loopback app with hosted Auth and DB. Login, TOTP enrollment, verification, setup session and logout passed. Replaying the logged-out session returned 403. Removed the synthetic user. This does not verify live signup, delivery, tenant isolation, device behavior or load on Vercel. Apex redirected to www with final HTTP 200. Only ns1 was visible on the latest ACME delegation check.

Second synthetic identity used Auth admin-generated codes without email delivery. The app accepted confirmation once, rejected replay (403), enrolled and verified TOTP, then accepted password recovery with MFA and rejected the previous session (403). Auth cleanup returned 200.

## Public promotion and hosted verification

Verified the approved Resend SMTP sender and installed both code templates. Read back both templates and confirmed 8-digit codes and confirmation required. Promoted dpl_5fzv5GpyiEuS2knDzk3kuQJ4c1kk. Vercel production target reports READY at 9733f5e2d4b5b82a527297f09c397dab6b0a1e74. Previous demo deployment was dpl_9HR7ZRPbWsmTuTX58BfzK6XEKKE4. No Git push. Remote main still points to f6a34d8 and can replace the release with demo on a later deployment. Reconcile before the next production build.

Live HTTPS returned 200 on root, tour, accounts login and signup, and admin entry. Four invalid routes including an unknown tenant returned 404. All nine included CSP nonces. Session request without a cookie returned 401 and cross-origin returned 403. Apex redirected to www with final 200.

Chromium signup had no horizontal overflow at 390 and 1440 px. Mobile submission returned 200 confirmation and displayed Verify your email. Gmail inbox confirmed signup and recovery delivery. Separate live API test with admin-generated codes returned confirmation 200, replay 403, login 200, TOTP enrollment and verification 200, setup session 200, recovery request and password reset with MFA 200, then old session 403. No inbox code was read or entered. Test identities removed and absence checked. No tenant created. Real gym onboarding, multi-tenant isolation on hosted data, operator provisioning and load remain unverified.

## 27 December 2026 · Git release and two production trials

Fast-forwarded GitHub main from f6a34d8 to 9733f5e2d4b5b82a527297f09c397dab6b0a1e74. Vercel reported the same SHA on READY production deployment dpl_GAyubuU77tZU6pUS4o9bHVAXpKXK. GitHub Actions run 52142730761 passed database and verify.

Two disposable owner identities used admin-generated confirmation codes through the public accounts API. Each enrolled TOTP, entered gym details, selected a trial plan, saved branding and reached workspace. Each signed in on its own wildcard host and received an owner grant. Both member list calls returned 200 on the correct branch and 403 on the foreign branch. A wrong-host sign-in after MFA returned unassigned. Admin verification as a gym owner returned 403. Removed the two synthetic gyms, identities and temporary credentials. Checked absence by ID and slug. No operator provisioned. Production had no Auth users at the final check.

Bounded HTTPS smoke test from one client with five concurrent tasks, ten requests per endpoint. Root 200 median 0.82 s maximum 5.49 s. Accounts login 200 median 0.62 s maximum 5.64 s. Anonymous session 401 median 0.415 s maximum 5.49 s. All expected responses. No sustained capacity or populated gym performance claim.
