# GYMCREST · Final launch audit

28 December 2026 · Local staging-app working tree · **Hold production promotion**

The main gym workflows passed with synthetic data. Prepare a reviewed candidate before staging. The new role screens exist only in this working copy. No hosted state was changed or rechecked. The [previous production record](PRODUCTION_SETUP.md) concerns 9733f5e and cannot establish the state of this candidate.

## Release decisions in order

|Priority|Finding and evidence|What closes it|
|---|---|---|
|Before staging|[Git inventory](evidence/final-audit/candidate.txt) shows local main 9733f5e is one commit ahead of staging-app c66226b. Several production changes already exist as local edits. Eleven application files are untracked including the Coach route, Manager and Reception components, member details and membership request helper. A tracked-only commit would omit them.|Reconcile against current main, include all intended dependencies and role tests, exclude unrelated SQL bundles, design exports and pilot files. Build from a clean checkout, then record the reviewed SHA and deployment ID. No migration diff against local main across 44 migration files. Check hosted parity separately.|
|Before hosted Admin QA|The protected app preview requires admin.preview.gymos.invalid in [environment validation](../lib/env.ts). [resolveHost](../server/access.ts) rejects non-account hosts outside .vercel.app in that mode. [Admin](../app/admin/page.tsx) requires @platform. A normal preview URL cannot meet both checks. This is a source finding.|Provide a separately approved, protected staging Admin origin with matching routing and host tests. Preserve deny-by-default checks. Verify an operator with MFA, a denied owner and revocation. Confirm gym aliases through [setup](../server/onboarding.ts).|
|Before real data|[Rights and recovery decisions](PHASE_I_DECISIONS.md) require a restricted register and retention schedule. The [staging drill](PHASE_I_HOSTED.md) excluded Auth credentials, object bytes and service cutover. A local restore passed.|Record the responsible operator and gym retention schedule. Verify independent backup and key custody, a backup within one hour and an isolated recovery including Auth and retained media within four hours. Keep outbound delivery off during rehearsal.|
|Before public access|The [signup and reset handlers](../server/access.ts) screen passwords in hosted mode. Historical evidence leaves direct Auth protection open. [Prior host tests](PRODUCTION_SETUP.md) used an older build.|On the approved candidate verify current Auth settings, operator access, trusted hosts, session revocation and cross-tenant denial. Document residual risk and decision within the Free plan.|
|Before launch|Local reminder claims and Mailpit passed. Real scheduled delivery, support escalation, alerts, current capacity and real-device operation have no matching release evidence.|Verify delivery and recovery with approved test recipients, monitor heartbeat and a populated hosted workload. Test install, camera grant and denial, offline and account switch on physical phones. Record [pilot acceptance](pilot/README.md) separately.|
|Product decision|[PRD](PRD.md) requests per-tenant time to first paid membership, check-in failures and overdue renewals. Reports and dashboard expose renewal and visit counts. No complete collection and reporting path for those three outcomes was located in app, features, server or migrations.|Agree metric definitions and verify with seeded outcomes or explicitly defer. Reconcile the PRD's older reserved Trainer wording with RU-3 and confirm plan packaging before advertising it.|

Razorpay and settlement remain deferred. This review gives no clearance for paid SaaS renewal or real provider transactions. Gym desk receipts and refunds used synthetic records.

## Evidence

- [20 audit checks](evidence/final-audit/checks.txt) passed, including 28 Playwright cases, 12 historical request comparisons, a credential pattern scan, three pilot tiers, the first manually paid membership, reset and session revocation, finance, reports and trial conversion. The restore loaded 2,000 synthetic tenants, matched 77 table digests and ran 22 SQL suites in the recovered database. The 16-second restore and verification interval excludes backup and hosted cutover.
- [RU-5 results](RU5.md) on this working tree supply build, lint, typecheck, 395 unit tests, 324 cross-branch HTTP denials, 20 database identities, Admin and Owner regression results. These checks were reused. The audit reran the standard Playwright suite against the RU-5 build.
- [Source manifest](evidence/final-audit/source.sha256) covers Git-visible files under app, components, features, lib, server, scripts, tests and supabase plus selected build inputs. It excludes environment files, docs and design. Compare the file list as well as hashes when preparing the release.
- Reproduce locally using the [CI workflow](../.github/workflows/ci.yml) for replay, scan, pilot, restore, mail, lifecycle and e2e. Run scripts/test_NAME.py for onboarding, core, core_branches, finance, reports, website and fitness. Against a loopback build with disposable Supabase and Mailpit run check_onboarding.mjs with PORT --go8 and PORT --member --reset, test_owner_shell.py with PORT go7 and PORT go9-fixes, and check_marketing.mjs. The marketing script used port 3497 in place of 3430 for this run. No production capacity or full security certification follows from these checks.

## Requirement review

Of 43 requirements, 30 have local scenario evidence, 8 are partial, 2 follow explicit boundaries and 3 are deferred. These counts describe coverage, not a launch percentage.

IDs follow the [original 43-row matrix](ROLE_FEATURE_MATRIX.md). Each row below identifies the observed path and its limits. **Local** means the listed scenario has local implementation and exercise evidence. **Partial** means material evidence or a product decision is outstanding. **Bounded** records an intentional scope limit. **Deferred** means excluded from this review or release. No row grants production approval. RU references point to [browser and HTTP results](evidence/role-ui/combined/auth.txt), [Owner](evidence/role-ui/combined/owner.txt) and [staff](evidence/role-ui/combined/staff.txt). Other short test names refer to the audit log above.

|ID|Screen and service → data|Assessment and evidence|
|---|---|---|
|01|[Signup](../app/signup/page.tsx) · signup, confirm, resend → Auth|Local · journey rejected an expired code and accepted a resend via Mailpit.|
|02|[Login](../app/login/login.tsx) · verify, session, resetPassword → session_hosts|Local · settings and reset checked MFA, replay and previous-session denial.|
|03|[Staff](../features/administration.tsx) and login · invite, accept → invitations, branch_grants|Local · RU invitation binding, replay, reassignment and live removal.|
|04|[Setup](../app/signup/setup.tsx) · activate, brand → owner_signups, tenants|Local · onboarding and journey checked collision, single provisioning, resume and restricted access.|
|05|[Gyms](../features/operations/gyms.tsx) · gymDetail, status → tenants, platform_audit|Partial · restored platform_gyms and [SA-4](SA4.md). Repeat privileged status changes on the release candidate.|
|06|[Sales](../features/operations/platform.tsx) · lead, advance, linkTrial → sales_leads|Partial · sales_queue and trial_eligibility passed. [SA-6](SA6.md) browser evidence predates this build.|
|07|[Support](../app/desk/support/page.tsx) · operations → support_tickets, support_messages|Local · RU platform MFA, reply and closure.|
|08|[Overview](../features/operations/overview.tsx) · dashboard → subscriptions and sales|Partial · RU matched totals with SQL. Provider failure coverage remains excluded.|
|09|[Plans](../features/operations/catalog.tsx) · revisePlan → saas_plans|Partial · pricing and commercial SQL plus [SA-5](SA5.md). No live publishing or commercial approval.|
|10|Staff · deskAdmin → branch_grants|Local · RU administration, grant removal and staff restrictions.|
|11|Settings · deskAdmin save and hours → tenant_settings, branches|Local · settings race produced one 200 and one 409. Both branches saw the winner.|
|12|[Members](../features/members/directory.tsx) · members → members|Local · RU CRUD, shared phone review, branch isolation and pagination.|
|13|[Transfer](../features/members/spreadsheet.ts) · preview, import, export → member_previews|Local · RU CSV/XLSX preview, atomic rejection and 1,000 versus 1,001 row export boundary.|
|14|[Memberships](../features/memberships/desk.tsx) · contracts → membership_plans, memberships|Local · journey first membership and RU reception renewal.|
|15|Memberships · freeze, resume, cancel → membership_history|Local · RU operations and lifecycle cancellation.|
|16|[Finance](../features/finance/desk.tsx) · issue, receive → invoices, payments, allocations|Local · finance, journey and RU partial receipts, retries and split allocation.|
|17|Reception finance · finance → finance_commands|Local · RU refund denied with no command persisted.|
|18|Owner finance · refund, credit, adjust → refunds, invoice_credit, financial_adjustments|Local · finance reconciliation, debt and race tests.|
|19|Owner expenses · finance → expenses, branch cutoff|Local · RU finance and reports verified incurred versus paid timing and close.|
|20|Billing extensions · invoice_items and allocations|Bounded · [approved rules](PHASE_C_VERIFICATION.md) use adjustments and refunds. No unallocated advance wallet, standalone discount, in-place reversal or tax configuration screen.|
|21|[Attendance](../features/attendance/desk.tsx) · manual, checkout → attendance_logs|Local · RU expired override, duplicate 409 and checkout.|
|22|[Scanner](../features/member-portal/scanner.tsx) · provision, rotate, scan → checkin_tokens|Partial · RU denial, replay and simulated camera succeeded. Physical scan remains open.|
|23|[Website](../features/website-builder/desk.tsx) · save, media → gym_websites|Local · website and growth verified role boundaries and draft privacy.|
|24|[Public site](../features/website-builder/showcase.tsx) · publish, restore → website_versions|Local · growth and RU theme, enquiry and unpublish.|
|25|[Demo](../features/marketing/site.tsx) · [API](../app/api/demos/route.ts) → sales_leads|Local · marketing checked displayed prices, consent, duplicate collapse and throttling.|
|26|[Leads](../features/crm/desk.tsx) · leads → website_enquiries, lead_followups|Local · growth public enquiry through assigned activity.|
|27|Leads · book, convert → leads.trial_at, converted_member|Local · supersedes missing in old matrix. Growth and core covered booking and registration. [Slot constraint](../supabase/migrations/20261221002300_branch_trials.sql).|
|28|[Member home](../features/member-portal/details.tsx) · portal, dashboard → memberships, attendance_logs, payments|Local · RU two members, refund, visit, account change and logout.|
|29|[Preferences](../features/member-portal/preferences.tsx) · preferences → member consent|Local · RU toggles and session marker denials.|
|30|[Subscription](../features/subscriptions/desk.tsx) · read, export → subscriptions and directory|Partial · RU expired export and journey handoff verified. Paid checkout and cancellation excluded.|
|31|Automatic renewal and reversal → billing_intents, saas_invoices|Deferred · Razorpay and settlement.|
|32|[Email](../features/email-center.tsx) · emailCenter → email_outbox and attempts|Partial · 160 unique local claims, 32 deferred, simulated lifecycle. Hosted recurring delivery unverified.|
|33|[Reports](../features/analytics/desk.tsx) · reports → ledger and visits|Local · reports and finance reconciled scope, midnight, adjustments and renewals.|
|34|[Owner](../features/dashboard/owner.tsx), [Manager](../features/dashboard/manager.tsx), [Reception](../features/dashboard/reception.tsx) · dashboard → scoped metrics|Local · RU mixed and individual grants, populated and restricted states.|
|35|Staff and [Coach](../features/fitness/coach.tsx) · assign, roster → trainer_assignments|Local · RU reassignment denied stale writes.|
|36|[Editor](../features/fitness/editor.tsx) · workout, mine → workout_items|Local · fitness and RU publication, member visibility and ordering.|
|37|Editor · nutrition, mine → fitness_plans|Local · RU stale revision and unpublished draft isolation.|
|38|Coach and Member Fitness · log, measure, mine → fitness_entries|Local · fitness corrections and RU two-account progress. Member view read-only.|
|39|Coach · notes, note → trainer_notes|Local · RU former coach and owner denials.|
|40|Privacy requests and private uploads|Bounded · [manual owner workflow](PHASE_I_DECISIONS.md), no automated rights endpoint or private document service. Retention register required before real data.|
|41|AI and wearable integrations|Deferred · future scope under [PRD](PRD.md).|
|42|PT session commissions|Deferred · future scope under PRD.|
|43|[Monitor](../features/operations/monitor.tsx) · monitoring → queues and incidents|Partial · monitor_capacity SQL and [SA-8](SA8.md). Live alert receipt and incident recovery unverified.|
