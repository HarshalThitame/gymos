# Architecture · modular monolith

One Next.js App Router deployment shares services across six surfaces. This keeps related writes transactional and avoids distributed coordination. Shared infrastructure raises the impact of isolation bugs and noisy tenants. Require negative tests, quotas, bounded queries and queue fairness before scaling.

```mermaid
flowchart TD
  A["Marketing / platform admin"] --> H
  B["Staff / trainer / member"] --> H
  C["Public gym site"] --> H
  H["Trusted host resolution"] --> G["Session, scope, permission and entitlement"]
  G --> S["Server feature services"]
  G --> P["Published projection only"]
  P --> D
  S --> D["PostgreSQL with RLS"]
  S --> F["Scoped Storage"]
  D --> J["Durable jobs"]
  J --> E["Resend"]
  R["Razorpay"] --> W["Verified webhook inbox"]
  W --> S
  S --> R
  U["Supabase Auth"] --> G
```

Public reads require only an active host and published entitlement. Platform routes use separate platform grants. Webhooks derive scope from internal provider mappings. See SECURITY.md for enforcement.

## Planned folders

- app/ routes, server-rendered reads, thin handlers. components/ shared primitives and layouts. lib/ pure helpers and locale adapters.
- features/ auth, tenants, onboarding, members, memberships, attendance, billing, expenses, trainers, workouts, nutrition, classes, crm, notifications, website-builder, analytics, subscriptions, support, super-admin. Create on demand with components, schemas, types and tests. No feature imports another feature's internals.
- server/ authorization, transactional commands and provider adapters. jobs/ bounded consumers with leases, retries and dead letters. templates/ typed public sections. public/ non-sensitive static assets only.
- supabase/ migrations, synthetic seeds and policy tests. tests/ integration and E2E. .github/ CI. docs/ decisions and contracts.

Use strict TypeScript, Zod at boundaries, React Hook Form, TanStack Table, Query only for interactive client refresh, Recharts with accessible tables. Prefer server reads. Invalidate tenant-scoped queries after commit. Supabase Auth, PostgreSQL and Storage back the application. Razorpay and Resend use server adapters. Sentry receives sanitized diagnostics. WhatsApp Cloud API and OpenAI remain deferred.

## Scale and localization

Start pooled with short transactions, keyset pages, bounded exports and tenant-first indexes. Monitor p95, queue age, connections, slow plans and per-tenant resource share. Test skewed tenants before introducing partitions, aggregates or separate workers. Never depend on process memory for scheduled work. Keep messages in keyed catalogs, use Intl, en-IN, INR, Asia/Kolkata and normalized international phones. Store currency and IANA zone explicitly. Add locale, currency exponent and tax rules before overseas sales.

## Attendance decision

Use the existing authenticated access handler and one database command for staff and self scans. A server-generated opaque value and database generation check allow immediate invalidation and atomic per-member reuse checks. This costs a row per rotation. A stateless signed code would still need replay and revocation storage. Generate the QR locally with qrcode-generator 2.0.4 to avoid sending it to a rendering service. Scoped polling rechecks permissions on each refresh and bounds the view to 50 visits. It adds read traffic and up to one refresh interval of delay. Review capacity before introducing push subscriptions.

## Phase 09 branch reports

The authenticated Reports desk loads daily aggregates through the existing access handler. PostgreSQL resolves local dates and combines facts in a stable statement snapshot. The browser sums the same daily values for cards, Recharts and the accessible table. This avoids two independently computed period totals and a refresh job. Querying live history adds work for dues and eligibility. Profile large tenants before considering daily rollups, especially for posted corrections and shifted contracts. Recharts 3.11.3 and its react-is 19.3.1 peer are pinned for the report route.

## Phase 10 publishing

One site per gym binds to its first operating branch. The trial trigger creates the initial draft and backfills existing eligible subscriptions. A row lock and expected revision serialize every edit and publication. Save fields and media independently. Rollback copies a snapshot into the draft for review before a fresh publication. A single published pointer switches all routes atomically. Request-local React cache shares the metadata and page read. No shared HTML or asset cache needs purging.

The two V1 templates use fixed section order and code-defined palettes. The snapshot embeds the template key, plain text, SEO description and bounded WebP derivatives. This avoids dangling storage references and cross-tenant asset reuse. It duplicates bytes per publication and restores content under the current renderer. Before scaling, measure storage and bandwidth, version renderer changes and migrate to scoped asset references if needed. The static demo keeps its separate page extensions.

## Phase 11 member portal

The verified gym origin serves an installable shell under /me/. The manifest starts at /me/pass. The worker intercepts only same-origin member page navigations. A network failure returns a generic document with desk instructions. No Cache Storage, background sync or offline pass. This keeps a suspended or shared phone from relying on stored eligibility. Installation and camera support depend on the browser and secure context.

One authenticated projection supplies pass, dues, recent visits and receipts. Keeping up to 50 rows of each saves additional trips at the cost of some unused fields per screen. Session data stays in React memory. The client clears the projection on hide, network loss and session changes. It hides a pass after five minutes or token expiry. The scanner loads jsqr 1.4.0 on demand and decodes a centred crop locally. The server reuses Phase 08 attendance authorization, locking and replay checks.

## Phase 12 CRM and renewal delivery

A database trigger creates a branch lead in the enquiry transaction. This avoids a conversion queue and preserves the original contact purpose. Staff use one lead command. A revision check serializes notes, stage changes and assignment. Next actions are stored separately from immutable contact notes.

A separately credentialed Node 24 worker runs bounded batches outside Next.js. It schedules eligible offsets and claims one row at a time with SKIP LOCKED. The claim commits before delivery. A second transaction locks the job and member, rechecks eligibility and holds the member lock across a five-second bounded provider call. This can delay concurrent staff edits. It establishes an order with membership qualification and consent changes. A committed renewal that wins the lock prevents dispatch. A provider request already sent cannot be withdrawn. Crashes after claim leave a durable lease and never cause blind resend.

E3 renders English HTML and text. E4 replaces provider reads with a signed [receipt endpoint](EMAIL_FOUNDATION.md). The sender needs no provider read permission. This introduces a public endpoint and a dependency on webhook retries. Late complaints can suppress an address even after delivery. Monitor unmatched events and unresolved accepted messages before rollout.

## Phase 13

Reuse the host-bound access command and keep provider API keys outside Next. A separate Node worker performs network calls between short database transactions. A durable claim prevents duplicate creates across crashes at the cost of manual recovery if no provider record can be found. Polling all open mandates avoids dependence on webhook order but costs provider reads. Measure rate limits before scaling. The existing trial_limit function now evaluates both trial and paid deadlines. Attendance rechecks the exact scan time. Website renewal uses the old paid deadline to avoid clearing a continuously entitled site.

## Phase 14 · Operations

A single platform workspace switches between subscription, sales, support and audit projections. This keeps host validation and navigation in one place. Each tab fetches only its own records. The owner surface mounts only support. Both use the existing verified session transaction and one private database function so state changes and audit events commit together. The dashboard aggregates directly from subscription and mandate rows to avoid a second billing ledger. At higher tenant counts measure aggregate and offset costs before adding snapshots or cursor pagination.

## Phase 15 · Marketing

The reserved www origin serves public product pages with server-rendered HTML, a small interactive desk and a browser-only calculator. Canonical gym hosts still use their own published pages, including /contact. Keep the synthetic preview, protected account alias and webhook deployment separate. Public pricing uses a versioned snapshot so reading a page needs no privileged query. Check it against the active catalog before each price change. The local browser fixture compares every displayed price and member cap against PostgreSQL.

CSS animates only the heading and bar reveal, with reduced motion showing final values. These short transitions require no scroll timeline, remote media or new animation dependency. The dashboard and template cards use synthetic examples. A guided demo and trial are the verification paths until customer stories have evidence and permission.

## Phase B · live authorization

Centralize the mixed-role MFA rule in grants_for_actor so RLS and server functions consult the same live grants. This adds a tenant-local role existence check and avoids a separate cached permissions snapshot. A branch grant deletion trigger retires outstanding same-role invitations across deletion paths. The trigger runs in the transaction, so a failure also prevents a misleading successful removal. The HTTP boundary checks subscription permission before reporting unavailable checkout configuration. See RBAC.md and SECURITY.md for operational boundaries.

## 22 December 2026 · Phase D

Fitness shares the access dispatcher and subscription gate. Immutable plans with relational workout items preserve history. Per-member locking serializes revisions and replacement. [Rules and evidence](PHASE_D_VERIFICATION.md).

## 22 December 2026 · Phase E catalog and conversion

Immutable plan versions avoid repricing a running mandate. A shared service deadline distinguishes paid time from optional grace. Subscription locks serialize payment updates with audited sales attribution. Explicit linking avoids matching customers by phone. [Contracts and evidence](PHASE_E_VERIFICATION.md).

Phase F uses independent persistent systemd timers and PostgreSQL incident state. This keeps provider secrets outside SQL and survives worker restarts. It requires a separate host supervisor and idempotent alert delivery. [Operational contract](PHASE_F_VERIFICATION.md).

## Phase G
Return a typed private dashboard projection through the existing session transaction. Reuse branch_report in up to four bounded windows to keep ledger semantics consistent. Annual reads trade repeated snapshot aggregation for compatibility with the original 92-day report. Use the original detail commands for sensitive drill-downs. [Contract](PHASE_G_VERIFICATION.md).

## E6
Use a session-scoped email_center RPC over both existing queues. Reading current state avoids a stale analytics copy and costs an aggregate scan on refresh. Keep platform responses aggregate only. Reuse verified owner identity for Reply-To to avoid a second challenge sender. This limits self-service to the signed-in owner's address. Authenticated preference links avoid mutation by email scanners and require sign-in.

## E7
A single database lock serializes short claims across both queues. Committed reservations survive worker crashes and cost a slot even when the message is subsequently cancelled. This deliberately trades throughput for a strict upper bound within the reviewed allocation. The lock is released before rendering or provider calls. No third-party quota API, additional alerting vendor or paid dependency was introduced.

## SA-2 management shell · 24 December 2026

The existing admin page checks the canonical host and reads a host-only appearance cookie. The client gate checks the existing session action before mounting any platform navigation. On account broadcasts or browser history restoration it checks again. A denied operations or email request removes the workspace. Every sensitive request still relies on the API and database for authorization. A valid initial check adds a request and a platform access audit entry. This avoids duplicating session validation on the server or caching role grants in a client preference.

The shell accepts a role label, account URL and a list of allowed destinations. Callers supply their own grants and operational content. The platform caller supplies the five existing tabs after authorization. Selection stays local to /admin. No speculative routes or dashboard reads are introduced. Native dialogs reuse the existing focus handling. A server-readable light/dark preference avoids the initial client storage read and its first-paint theme change. New colors are scoped to .management to avoid altering gym and member surfaces.

## SA-3 · Platform Overview

The existing platform session gate now opens Overview. Selection remains local to /admin. Each mount or manual refresh issues one platform dashboard read plus one operations list read each for sales and support. An inclusive IST range change fetches just the dashboard. An individual retry repeats only the affected read. There is no polling, storage of dashboard results or change to the 40 dashboard and 80 operations per-actor limits. Separate reads can observe different instants. The header timestamp belongs to the dashboard database statement. The two list responses contain additional authorized fields which the overview discards. This reuses existing auditing and avoids a second aggregate implementation. A reduced payload would require a separate contract review.

Each panel ties its state to the requested version. Selection changes and unmount cancel older work. Requests time out after 20 seconds. A 401 or 403 removes the workspace. Revocation is detected on the next protected read or session recheck. Ticket navigation re-reads Support and focuses a matching ID only on the current first page. A moved ticket gets an explicit notice. No new authorization, data migration or privileged browser access is introduced.

## SA-4 · Gym Directory

[Directory contracts](SA4.md) extend the existing operations transport. A narrow read function avoids replacing the operations writer and exposing private data through the directory. The client debounces nonempty search for 300 ms, aborts superseded reads and keys each response to its query. It reloads affected lists after confirmed changes. Overview stays uncached. Exact counts and substring matching trade query cost for accurate filtering across all pages.

## SA-5 · Pricing

[Subscription and pricing UI](SA5.md) consumes the existing operations list and catalog commands. Subscription inspection uses the loaded row. Catalog changes parse the whole and fractional rupee digits separately, require explicit review, then display the server-confirmed successor. A timeout or conflict needs a fresh catalog read. Only current offers are editable. The separately approved platform_subscriptions read filters by stored status and running cycle before pagination. It reuses the operations gate and summary.

## SA-6 · Sales and demos

The Sales panel submits salesQueue and trialLookup through the existing operations action. The admin host, verified AAL2 session, per-user budget and live grant remain mandatory. Server-side filtering avoids downloading every lead or searching only the visible page. The sales list delegation adds one bounded read and an audit event per request. Existing lead, advance and linkTrial writes remain authoritative. The panel reloads the filtered queue after writes.

## SA-7 · Support inbox

The admin inbox uses the existing operations list, reply and close commands. The all view preserves Overview ticket focus. The filtered views consume authorized pages in order, remembering the next unconsumed offset. One interaction reads up to five pages and displays up to 20 matches. Sparse results may need another Next action. A new SQL read would reduce transport and audit overhead but requires separate migration approval. No new database or access contract was introduced.

## SA-8 · Platform monitoring

The platform branch of features/email-center.tsx renders operations/monitor.tsx using the existing aggregate read. The audit panel uses the existing operations list and native disclosure. Platform passes the session's verified factor count to operations/account.tsx through the shared profile link at /admin?account=1. The query selects presentation only. Sign-out uses the existing logout action and gymos-session broadcast. No duplicated auth service, new database read or external integration.

## SA-9 · Platform record reads

The operations action routes the records tab to platform_records through the existing scoped transaction. The same platform guard covers ticketSearch, auditSearch and history. The first two filter before offset paging and return exact match counts. The admin inbox now uses a single read per page instead of the SA-7 browser scan. The scoped owner workflow keeps its original list. The shared history control uses the last visible timestamp and UUID to request older rows and keeps only cursors for backward navigation. It aborts superseded reads and passes access loss to the platform gate.

## SA-10 · Trial confirmation
The trial picker remains a discovery view. The authoritative eligibility check belongs inside gymos.operations in the same transaction as attribution. Repeating the lookup in React or in a separate API read would still allow a state change between checking and saving. [Local migration and constraints](DATABASE.md#sa-10--local-trial-attribution) · [Verification](SA10.md).
