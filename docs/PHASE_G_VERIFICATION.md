# Phase G · Dashboard contracts · 22 December 2026

## Access and scope

The role matrix remains the screen inventory. The following contracts supplement its RTM rows. The implementation lives in features/dashboard/schema.ts, server/access.ts and migration 20261222045503. Each private view uses the existing same-origin POST /api/access, verified session cookie, live host binding and per-actor limit of 40 dashboard requests per throttle window. A requested view cannot grant a role. The database checks the live branch grant, capability and subscription gate. Platform operators require the admin host and MFA. Managers and owners require elevated access.

Example body

```json
{"action":"dashboard","view":"owner","branch":"5d442340-20b1-42ff-9ccd-dfb110ec39cb","range":{"from":"2028-01-01","to":"2028-12-31"}}
```

Omit branch for platform. An omitted range selects seven local dates through today. Supply both inclusive dates in 2000–2099, up to 366 days. The database uses local midnight boundaries and a half-open timestamp interval. Keep the same view, scope and dates on the next request. Pass the returned next object unchanged as cursor. It contains at with full database precision and id. Twenty rows are returned per page, with null next on the final page. Changes between requests can affect later pages. The cursor carries no authority.

The exported Dashboard union specifies the allowed response fields. Common fields are view, branch, zone, asOf, today, from, to, source, unit, days, metrics, rows and next. Source is database and asOf is query time. It does not assert external provider freshness. Money uses integer INR paise. Counts use whole units. A null source metric is unavailable, zero is a measured zero, and [] is an empty list. Responses are private and uncached.

|Screen and RTM|Read contract and scope|Drill-down and evidence|
|---|---|---|
|Platform 05–09, 31|platform returns current gyms, trials, suspended, pastDue, recurring, normalized MRR, open tickets, daily registrations, attributed conversions and observed distinct failed invoices in the range|operations tenant, support and sales lists. tests/db/operations.sql and tests/dashboard.test.ts|
|Owner and manager 10–19, 21, 26–27, 33–34|owner or manager returns branch daily and range gross, refunds, net, sales at issue, incurred expenses, visits and renewal starts. Current active directory, distinct eligible, dues and ending contracts are snapshots. Registrations use creation time|deskAdmin staff, reports, leads due and finance detail retain existing permission checks. No expense evidence in the dashboard. scripts/test_finance.py and tests/db/branch_matrix.sql|
|Reception 12, 14, 16–17, 21, 26, 34|reception returns due follow-up count when CRM is entitled and a limited renewal queue, without branch financial totals|members lookup, finance list by member, attendance and leads use existing access controls. scripts/test_auth.py|
|Trainer 35–39|trainer returns current assignments, latest draft count, effective workout versions in range and distinct assignment workout days. Only current assigned member numbers, assignment IDs and dates appear in the queue|fitness history and roster. Private notes remain separate. scripts/test_fitness.py and scripts/fitness_http.py|
|Member 22, 28–29, 35–38|member uses the linked active profile. Current pass, remaining calendar dates including today on an active pass, dues, scan availability and newest-first visits and receipts with refunds|portal retains the expiring session marker, fitness mine returns published plans and progress. The dashboard cannot authorize a scan. tests/db/branch_matrix.sql and scripts/test_auth.py|
|Visitor 24–26|Current resolved gym host renders only published_site content and revision. No private dashboard action|server/website.tsx, scripts/test_website.py and tests/website.test.ts|
|New owner 01–04, 30|Accounts session resumes Setup with step, revision, plans, domain and expiry. Activation requires verified server state|lib/onboarding.ts, server/onboarding.ts and scripts/test_onboarding.py|

Open renewal work for branch staff uses end-exclusive dates tomorrow through seven days out, ordered by expiry then contract ID. A consecutive paid or credit successor suppresses the task. The ending snapshot counts all expiring committed periods, including already renewed contracts. An active pass ends on end-exclusive minus one date. Remaining dates describe calendar time, not prepaid sessions. No unapproved conversion or renewal percentages are exposed.

Platform MRR uses existing active, uncancelled agreements and divides annual amounts by 12 before rounding the sum. The failure metric counts distinct account and invoice pairs on signed payment.failed receipts linked by subscription reference, using receipt time. It returns null without linked evidence. Legacy payloads without invoice IDs and failures without a matching subscription cannot establish complete coverage. This measurement does not post a payment or change entitlements.

## Failure contract

Malformed scope, cursor, unknown fields or range return 400. Missing session returns 401, denied role, expired grant or scope returns 403, unknown host returns 404, ineligible SQL input returns 422, throttling returns 429 and unavailable database or mismatched response contract returns 503. The route adds a request ID on errors. No raw SQL, provider payload or private trainer notes are returned.

## Migration and rollback

Verified all 29 pre-G versions on staging. The running local Supabase database was at 02100. A private custom-format backup was catalog-checked before applying eight pending local versions. The dashboard migration adds five indexes and one restricted read function. Local and staging histories now contain 30 versions through 20261222045503. Only gymos_runtime among the six application roles has execute. To disable the new reader, revoke its execute grant and remove the dispatcher action together. Existing report and portal interfaces remain available. No staging app deployment.

## Observed checks

- Lint, strict types, 243 Vitest cases, production build, static scan and git diff whitespace check passed.
- Isolated restore with 2,000 synthetic tenants passed 11 SQL suites. Matrix covered two branches in each of two gyms and 20 identities. Checked denied cross-branch access, empty queues, 366 days, equal-timestamp pagination across 21 receipts, and two event IDs for one failed invoice. Mixed monthly and annual MRR was 91,558 paise.
- Disposable database runs passed reports, finance, portal, fitness, onboarding and website checks. A scoped finance fixture reconciled 250,000 gross less 30,000 refunds to 220,000 net, with 80,000 expenses and 50,000 dues in paise.
- Compiled loopback HTTP run with real local Auth and synthetic fixtures passed all six dashboard views, two independent member histories, invalid input, expired access, 67 foreign-branch command denials and existing browser accessibility and role regressions. Staging checks covered schema, indexes and grants only.
- The Phase E GET-only check still found zero subscriptions with separate paid periods. Phase F operational holds remain. H awaits approval.
