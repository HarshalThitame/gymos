# Transport inventory · 78111f4

App Router route.ts inventory. No use-server directives found in app, server, features, components or lib. Page rendering reads through server modules, e.g. server/website.tsx → published_site. The proposed /api/v1 list in API_SPECIFICATION.md is historical design. Actual commands share one POST dispatcher.

|Method and path|Source|Input → output|
|---|---|---|
|POST /api/access|app/api/access/route.ts → server/access.ts|same-origin JSON action, optional scoped branch and command → private JSON, login/verify cookie|
|POST /api/demos|app/api/demos/route.ts → request_demo|www, channel, gym, city, phone, needs, consent, honeypot → 202 or 400/403/429/503|
|POST /api/webhooks/razorpay/saas|app/api/webhooks/razorpay/saas/route.ts → server/razorpay.ts → billing_receive|platform signed raw event and event ID, 256 KiB cap → 204 accepted/replay, 409 conflict, invalid or unavailable error|
|GET /me/icon|app/me/icon/route.ts|gym host and size → icon|
|GET /me/manifest.webmanifest|app/me/manifest.webmanifest/route.ts|gym host → PWA manifest|
|GET /me/sw.js|app/me/sw.js/route.ts|gym host → worker with offline fallback|

## Request discriminators

The following are declaration sites. Each op belongs to its surrounding schema. See ROLE_FEATURE_MATRIX.md for screen, authorization, result and coverage. Branch IDs are requested scope. Actor and host derive from verified request context. Money uses integer paise. Finance mutations and manual visits require UUID Idempotency-Key. Preference changes require X-Member-Session.

### server/access.ts

- `31 action: z.literal("deskAdmin"),`
- `34 z.strictObject({ op: z.enum(["staff", "settings"]) }),`
- `35 z.strictObject({ op: z.enum(["cancel", "remove"]), id: z.uuid() }),`
- `37 op: z.literal("save"),`
- `53 action: z.literal("signup"),`
- `58 action: z.literal("confirm"),`
- `62 z.strictObject({ action: z.literal("resend"), email }),`
- `64 action: z.literal("login"),`
- `69 action: z.literal("verify"),`
- `80 action: z.literal("accept"),`
- `83 z.strictObject({ action: z.literal("session") }),`
- `84 z.strictObject({ action: z.literal("logout") }),`
- `85 z.strictObject({ action: z.literal("enroll") }),`

### lib/onboarding.ts

- `33 action: z.literal("details"),`
- `40 z.strictObject({ action: z.literal("activate"), plan: z.uuid(), revision }),`
- `42 action: z.literal("brand"),`

### features/analytics/schema.ts

- `11 action: z.literal("reports"),`

### features/attendance/schema.ts

- `4 action: z.literal("attendance"),`
- `7 z.strictObject({ op: z.literal("list"), number: number.optional() }),`
- `9 op: z.literal("manual"),`
- `19 z.strictObject({ op: z.literal("checkout"), visit: z.uuid() }),`
- `20 z.strictObject({ op: z.literal("provision") }),`
- `21 z.strictObject({ op: z.literal("rotate"), device: z.uuid() }),`
- `22 z.strictObject({ op: z.literal("revoke"), device: z.uuid() }),`
- `24 op: z.literal("scan"),`

### features/crm/schema.ts

- `15 action: z.literal("leads"),`
- `18 z.strictObject({ op: z.literal("list"), ...query }),`
- `21 op: z.literal("update"),`
- `43 action: z.literal("preferences"),`

### features/finance/schema.ts

- `15 action: z.literal("finance"),`
- `19 op: z.literal("list"),`
- `27 op: z.literal("issue"),`
- `34 op: z.literal("receive"),`
- `49 op: z.literal("credit"),`
- `56 op: z.literal("adjust"),`
- `67 op: z.literal("refund"),`
- `76 op: z.literal("expense"),`

### features/member-portal/schema.ts

- `2 export const portalAction = z.strictObject({ action: z.literal("portal") });`
- `5 action: z.literal("invite"),`

### features/members/schema.ts

- `63 action: z.literal("members"),`
- `67 op: z.literal("list"),`
- `72 op: z.literal("create"),`
- `80 op: z.literal("edit"),`
- `86 z.strictObject({ op: z.enum(["archive", "restore"]), ...version }),`
- `87 z.strictObject({ op: z.literal("preview"), ...file }),`
- `89 op: z.literal("import"),`
- `95 z.strictObject({ op: z.literal("export"), ...filter, format: file.format }),`

### features/memberships/schema.ts

- `10 action: z.literal("contracts"),`
- `14 op: z.literal("list"),`
- `22 op: z.literal("plan"),`
- `31 op: z.literal("start"),`
- `37 op: z.literal("freeze"),`
- `41 z.strictObject({ op: z.literal("resume"), ...change }),`
- `42 z.strictObject({ op: z.literal("cancel"), ...change }),`

### features/operations/schema.ts

- `23 action: z.literal("operations"),`
- `26 op: z.literal("list"),`
- `31 op: z.literal("status"),`
- `38 op: z.literal("open"),`
- `44 op: z.literal("reply"),`
- `49 z.strictObject({ op: z.literal("close"), tab: support, ...target }),`
- `51 op: z.literal("lead"),`
- `66 op: z.literal("advance"),`

### features/subscriptions/schema.ts

- `3 action: z.literal("subscription"),`
- `6 z.strictObject({ op: z.literal("read") }),`
- `7 z.strictObject({ op: z.literal("export") }),`
- `9 op: z.literal("checkout"),`
- `14 op: z.literal("cancel"),`

### features/website-builder/schema.ts

- `35 action: z.literal("website"),`
- `38 z.strictObject({ op: z.literal("read") }),`
- `39 z.strictObject({ op: z.literal("save"), revision, fields }),`
- `41 op: z.literal("media"),`
- `49 z.strictObject({ op: z.enum(["publish", "unpublish"]), revision }),`
- `50 z.strictObject({ op: z.literal("restore"), revision, version: revision }),`
- `54 action: z.literal("enquiry"),`


## Responses and operations

server/access.ts 145–207 validates transport, size, action, host and throttle. 211–371 handles Auth and transaction context. 380–605 routes desk and portal commands. 606 onward handles onboarding, invitations and grants. Unknown exceptions fall through app/api/access/route.ts to 403. P0411 maps to 409 preview capacity, P0422 to 422 ineligible, P0404 to 404 member, P0409/P0410 to 409 revision/slug. Do not retry all 403s. Define stable error codes, correlation IDs, nullable fields and response validators in G. Current SQL JSON projections and client types alone do not freeze responses.

|Dependency|Entry and service|Operation and verification boundary|
|---|---|---|
|Supabase Auth|server/access.ts provider|signup, confirm, resend, password login, user lookup, factors, verification and logout. Auth admin harness separate|
|Supabase PostgreSQL|lib/runtime-db.ts, server/access.ts|restricted postgres pool, request-local settings, direct SQL and functions. No browser service credentials needed|
|Gym site and media|server/website.tsx, server/onboarding.ts|published projection, Sharp normalization, DB bytes. No standalone upload API found|
|Razorpay SaaS|features/subscriptions/schema.ts, server/razorpay.ts, jobs/billing.ts|checkout intent, event receipt, subscription lookup, payment and reversal reconciliation, cancellation and retry via billing_work/billing_post|
|Billing schedule|../gymos-billing-staging/.github/workflows/billing.yml|local sibling cron 7,22,37,52 each hour UTC. Its billing.ts matched jobs/billing.ts by cmp. Remote operation unverified|
|Renewal mail|jobs/renewals.ts|queue_renewals, claim_renewal, prepare_renewal, finish_renewal, delivery_poll, delivery_result. Resend transport, Mailpit for local testing. No recurring mail trigger found in this repo|
|Deployment|vercel.json, next.config.ts, proxy.ts|Vercel production build selects demo. Distinguish deployment configuration from app build evidence|

package.json exposes jobs:billing and jobs:renewals. No cron in vercel.json. CI database and verify workflows are test automation. No member payment gateway or wearable service identified. See DATABASE_AUDIT.md for every SQL signature and execution grant.

Optional public video uses features/website-builder/showcase.tsx and the YouTube privacy-enhanced embed host. No provider call was made for this audit.

## Source index

Module exports and direct SQL references. Page components and test-only code are excluded.

- `app/api/access/route.ts` · POST
- `app/api/demos/route.ts` · POST → request_demo, throttle
- `app/api/webhooks/razorpay/saas/route.ts` · POST → billing_receive, throttle
- `app/me/icon/route.ts` · GET
- `app/me/manifest.webmanifest/route.ts` · GET
- `app/me/sw.js/route.ts` · GET
- `features/analytics/schema.ts` · range, reportAction, metrics, keys, totals
- `features/attendance/schema.ts` · attendanceAction
- `features/crm/schema.ts` · stages, filters, leadsAction, preferencesAction
- `features/finance/schema.ts` · financeAction, paise
- `features/marketing/model.ts` · plans, callback, estimate
- `features/member-portal/schema.ts` · portalAction, invitation, tokenPattern, sections
- `features/members/client.ts` · request, branches, list, change, message
- `features/members/schema.ts` · phone, recordSchema, memberAction
- `features/members/spreadsheet.ts` · readMembers, writeMembers
- `features/memberships/schema.ts` · contractAction
- `features/operations/schema.ts` · stages, operationsAction
- `features/subscriptions/schema.ts` · subscriptionAction
- `features/website-builder/schema.ts` · fields, slots, content, websiteAction, enquiryAction
- `jobs/billing.ts` · charge, reconcile, reverse, billingDatabaseAllowed → billing_post, billing_work
- `jobs/renewals.ts` · mailDatabaseAllowed, deliver, poll, dispatch → claim_renewal, delivery_poll, delivery_result, finish_renewal, prepare_renewal, queue_renewals
- `lib/env.ts` · validateEnvironment, deploymentMode, testCheckoutConfigured
- `lib/host.ts` · canonicalHost, authority, billingHostAllowed
- `lib/onboarding.ts` · slugSchema, setupActions
- `lib/runtime-db.ts` · runtimeDatabaseAllowed
- `lib/utils.ts` · cn
- `next.config.ts` · internal
- `proxy.ts` · proxy, config
- `server/access.ts` · runtimePool, resolveHost, access → accept_invite, access_info, allowed, attendance_command, bind_session, branch_report, contract_command, desk_admin, directory_access, end_session, finance_command, grants_for_actor, invite_member, issue_invite, lead_access, lead_command, member_portal, operations, portal_branch, reminder_preference, resolve_host, subscription_command, throttle, website_access, website_command, website_enquire
- `server/marketing.tsx` · marketingHost, isMarketing, marketingMeta, Marketing
- `server/members.ts` · directory → directory_change, directory_info, member_preview, scope
- `server/onboarding.ts` · appPreview, accountsHost, gymBase, normalizeLogo, setup → owner_setup, preview_gym_host
- `server/portal-host.ts` · requireGym
- `server/razorpay.ts` · verifyEvent
- `server/website.tsx` · metadataForSite, PublicPage → published_site

## 22 December 2026 · Phase D

Added fitness with 14 operations and trainer invitation support in the existing access dispatcher. [Rules and evidence](PHASE_D_VERIFICATION.md).

## 22 December 2026 · Phase E catalog and conversion

Added operations catalog, revisePlan, linkTrial and subscription change. Checkout takes a version. Marketing reads current offers through public_catalog. [Contracts and evidence](PHASE_E_VERIFICATION.md).

## Phase G
POST /api/access accepts dashboard with view, scoped branch, optional range and cursor. [Role-specific request, response, source and error contracts](PHASE_G_VERIFICATION.md). See features/dashboard/schema.ts for the strict discriminated unions.

### Phase I · 23 December 2026
[Static comparison to 78111f4](evidence/phase-i/contracts.txt) covers named route exports and literal action declarations. All six methods remain. Added dashboard, fitness and emailCenter. Earlier line numbers are historical. Use the [fitness schema](../features/fitness/schema.ts) and [dashboard schema](../features/dashboard/schema.ts) for current inputs.

POST /api/access emailCenter accepts audience member, owner or platform, and command read or a boolean enabled for consent or reply. Platform is read-only. Reply is owner-only. See [authorization and response fields](../supabase/migrations/20261222210126_email_center.sql). Errors carry X-Request-Id. [Failure mapping](../lib/access-errors.ts) distinguishes unavailable dependencies from denial. The comparison cannot prove payload compatibility.
