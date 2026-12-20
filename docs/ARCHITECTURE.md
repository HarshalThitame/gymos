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
