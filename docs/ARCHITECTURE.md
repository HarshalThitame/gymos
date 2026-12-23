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
