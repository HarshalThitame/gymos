# Phase E · SaaS and integrations in progress

22 December 2026. [D hosted follow-up](PHASE_D_VERIFICATION.md) completed first. Version 20261222002600 was subsequently applied on hosted Supabase. No provider mutation, new mandate, customer contact, UI change, push or deployment.

## Initial work

- Onboarding resumes a saved plan selection across connections. Stale activation is refused. Existing concurrent slug and activation tests verify one tenant, one trial, the Starter cap, one branch and expiry.
- Website commands take a shared subscription lock before checking entitlement and locking the website. Automatic unpublication increments the revision when a published snapshot is removed. A downgrade then upgrade preserves drafts and invalidates stale publish requests. Restore still changes only the draft.
- Billing now checks the worker's existing 27–32 day monthly and 364–367 day annual interval ranges again inside PostgreSQL. Missing periods, nonpositive reversals and conflicting reuse of a reversal identifier fail. A duplicate is accepted only for the same tenant, payment, kind and amount. Keep existing checkout prices, zero additional grace, paid-through access and manual plan change after mandate closure and service expiry. No new catalog policy assumed.
- A synthetic clock shift in test_billing.py checks a halted renewal after expiry, restricted access with owner export, another verified annual payment, duplicate delivery, cancellation, blocked early checkout and downgrade to 100 with 101 existing members. The historical period plus two annual periods reconcile to 2,399,700 paise in this test only.

## Independent test evidence

Read-only Razorpay test API listing returned five subscriptions. Four were pending with paid_count 1 and one cancelled with zero payments. Four paid invoices matched captured INR payments. Five invoices were issued. Both hosted SaaS invoices matched provider records by invoice, payment, subscription, amount and period boundaries using fingerprints. The hosted sample covers two mandates. One webhook remains in review and zero were pending. The test account failure list included card_mandate_current_cycle_allowed_debit_exceeds. No cause was inferred for individual subscriptions from the aggregate list.

## Remaining gates

No test subscription showed two paid periods. Keep renewal proof open and avoid resubmitting mandates. Catalog version approval, existing customer pricing, commercial grace and transition decisions, demo-to-paid attribution and remaining integration validation are open. No Phase F work.

## Local checks

Replayed all 26 migrations on empty disposable PostgreSQL with Auth schema only. Nine SQL suites and test_onboarding.py, test_website.py, test_billing.py, test_fitness.py and test_core.py passed. Temporary script copies targeted the disposable database. Corepack pnpm lint, typecheck, test (220 cases) and build passed. No browser rerun for this SQL and Python batch.

## Hosted verification · 22 December 2026

Applied subscription_boundaries with grants assertions. Aligned generated history version 20261221214750 to 20261222002600. All 26 migration names and versions match. Confirmed billing duration and reversal checks, website locking and publication revision increment in hosted function definitions. All 67 tables retain RLS. Tenant, member, gym and SaaS invoice and payment counts and website count were unchanged.

## Catalog and conversion · 02700 local review

22 December 2026. The following supersedes the initial catalog and transition gaps above. Migration 20261222002700_catalog_and_conversion is local only. The last applied hosted version is 02600. Apply the migration before deploying the corresponding app. Keep production catalog changes and provider activation separate. No hosted price change, payment attempt, push, deployment, final UI or Phase F.

### Contracts and provisional business rules

POST /api/access retains the existing verified host, session, rate and MFA checks. All amounts are integer paise.

- Platform administrator uses operations with tab catalog. The catalog command lists all versions. revisePlan takes the current id and revision, monthly, annual, cap, graceDays and reason. It locks the current version, retires availability, copies feature grants and creates an audited successor. Amounts range from 100 to 100000000 paise, capacity from 1 to 1000000 and grace from 0 to 30 days. These are technical bounds. No live rate or commercial policy was approved. Only the existing three tiers are editable. Reverse a change by publishing another version. Existing subscriptions, trials and mandates retain their UUID, price and entitlements. A new checkout uses the current offer.
- The marketing host can retrieve only available tier amounts and caps. The calculator and pricing use the same projection. A hosted catalog outage hides pricing. Offline local development retains sample prices. The checkout client sends the displayed version. Missing version means version 1 only. Stale terms conflict. Server configuration uses RAZORPAY_GROWTH_MONTHLY for v1 and, for example, RAZORPAY_GROWTH_MONTHLY_V2 for v2. Configure matching test plans before publishing new terms. Absent mappings disable that checkout. Worker plan, amount and currency validation remains mandatory.
- Owner subscription change requires running intent id, target plan, version, cycle and reason. It requests cancellation at cycle end. Read returns change with available and ready, version, accessUntil and inGrace. The paid interval stays intact. There is no automatic new debit, immediate proration or silent conversion. The owner confirms a fresh checkout once the current mandate is closed and the interval has ended. A retired target needs a fresh choice. Downgrade preserves members and blocks additions above the cap.
- Existing plans retain zero additional grace. Optional grace applies to past_due on a running uncancelled mandate for the same version, measured in 24-hour days from paid_until. A retry cannot move the deadline. Trial expiry, cancellation, review and closed mandates receive no extra time. Payment history and reporting use paid_until. Entitlement checks, attendance at scan time and website continuity use the service deadline.
- Platform operations list tenants returns subscription IDs. After a verified match, use linkTrial on tab sales with lead id, revision, subscription, outcome and future due. Each subscription links once to a demo or trial. No phone matching. The paid transition requires an active service period and matching invoice, intent and payment without reversal. It runs both at link time and when paid coverage posts. Conversion time records first observed confirmation. It remains historical after later cancellation or reversal. Paid entries are system activities. Legacy paid rows have no inferred attribution. Manual paid requests now conflict. Existing screens were not redesigned. New management commands are backend contracts.

### Verification

- Replayed 27 migrations on disposable PostgreSQL. Ten transactional SQL suites passed, including commercial.sql for MFA, stale publication, retention of prior terms, public field restrictions, sales attribution, replay, entitlement expiry, grace and plan switch. Onboarding, website, billing, trainer and core Python regressions passed.
- An isolated Supabase stack and a temporary authenticated HTTP harness exercised administrator catalog read and revision, owner denial, stale checkout, public pricing at the new rate, duplicate public demo request, sales link, synthetic worker activation, verified conversion and owner change. Fixture setup was retried after a missing temporary import and incorrect local port. Synthetic webhook signature, duplicate and digest conflict checks passed. No external mandate was created.
- Corepack pnpm lint, typecheck, 231 Vitest cases, build and 28 desktop/mobile Playwright cases passed. The existing screens were covered by Playwright. No hosted writes or staged application tests in this pass.
- Run python3 scripts/test_renewal_evidence.py for synthetic evidence filters. Run scripts/check_test_renewals.py with test credentials supplied through the environment. It uses only GET requests and exits unsuccessfully when independent renewal evidence is absent. Four pending mandates have one payment each and one cancelled mandate has none. One of the four captured payments was refunded. Three unrefunded payment periods passed the filter. Zero subscriptions had two distinct eligible periods. This check is separate from settlement and hosted reconciliation.

### Release hold

Real second-period proof is still missing. Do not retry charges or open another mandate automatically. Require a verified second period on the same test subscription and reconcile it with the staging invoice and payment before closing E. Commercial defaults remain subject to owner review before launch.

## 22 December 2026 · Hosted 02700 and 02800 follow-up

This supersedes the earlier local-only status. Hosted project rvgwcajtzkzjhgdzggum applied catalog_and_conversion and contiguous_renewal with transactional grants assertions. Aligned generated versions 20261221215929 and 20261221220212 to 20261222002700 and 20261222002800. All 28 names and versions match local migrations. All 67 tables retain RLS. Counts stayed at two tenants, one member, zero gym invoices and payments, two SaaS invoices and payments and one site. Three existing plan versions remain available with zero grace. No pricing or subscription changes were issued.

### Renewal boundary correction

The two hosted monthly mandates matched pending Razorpay test subscriptions by provider reference fingerprint. Each second issued invoice has a failed card payment with reason card_mandate_current_cycle_allowed_debit_exceeds. The second service periods start exactly at the first paid end, in the future. The previous database predicate would have refused even a successful advance capture. Migration 02800 permits an advance only on an existing running agreement for the same plan, with uninterrupted coverage backed by a matching unreversed payment. Replay still checks invoice, intent, payment and dates. The worker now sorts paid invoices chronologically across pages before posting. The worker source is local and has not been deployed.

Replayed all migrations on disposable PostgreSQL. Ten SQL suites, onboarding, website, billing, fitness and core regressions passed. The billing fixture rejected a future first period, a one-second gap and overlap, then accepted a contiguous renewal and its replay exactly once. Lint, strict types, 231 unit cases including newest-first pagination, production build and 28 browser tests passed.

### External hold

Neither hosted test subscription has a captured second payment. Both report charge_at 22 January 2027 at 00:00 IST. The test subscriptions were created 21 December 2026. [Razorpay test guidance](https://razorpay.com/docs/payments/subscriptions/test/) describes the Dashboard simulation and three-day test card token window. No charge, retry, replacement mandate, refund, deployment or push was executed. A temporary local user service gymos-phase-e-evidence polls only GET endpoints every 15 minutes until a matching candidate, session termination or the 24 December 2026 test window cutoff. It cannot perform a charge or reconcile staging writes. On a candidate, verify the invoice, payment, amount, service timestamps and entitlement in staging before closing Phase E.

Phase F read-only recheck on 22 December found zero subscriptions with separate verified paid periods and zero consecutive hosted periods. The existing temporary evidence service was active. Keep the original cutoff and restrictions.
