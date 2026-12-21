# Logical data dictionary

81 proposed entities. Section numbers indicate first migration window. Implement only fields needed by the phase. Defer emergency contacts, documents, notes, discounts and coupons to V2 unless separately approved. Phase 03 includes a separate platform audit trail for non-tenant actions. Phase 04 creates the minimal plan and trial model. Phase 13 extends it with provider fields and paid transitions.

G means global identity, platform or catalog with restricted grants. T requires tenant_id referencing tenants.id even where the parent list omits it. Each named parent represents a UUID FK, ? means nullable. Each row has UUID id PK and UTC created_at. Unique means within tenant for T unless explicitly global. Mutable records carry updated_at and revision for conflict checks.

## 03 Identity

| Entity | Scope | Parents | Key fields and rules |
|---|---|---|---|
| `profiles` | G | — | auth_user_id unique, locale |
| `tenants` | G | — | slug unique, status |
| `branches` | T | tenants | code unique, timezone |
| `tenant_users` | T | profiles, roles | unique(profile,role), status |
| `branch_grants` | T | tenant_users, branches | unique(grant,branch) |
| `roles` | G | — | code unique, scope |
| `permissions` | G | — | action unique |
| `role_permissions` | G | roles, permissions | unique(role,permission) |
| `platform_admins` | G | profiles | profile unique, MFA required |
| `tenant_settings` | T | tenants | tenant unique, currency, timezone |
| `tenant_domains` | T | tenants | normalized_host globally unique, verification_state |
| `invitations` | T | roles, branches | token_digest globally unique, expires_at, consumed_at |
| `audit_logs` | T | profiles? | actor, action, target, reason, created_at |

## 04 Access

| Entity | Scope | Parents | Key fields and rules |
|---|---|---|---|
| `saas_plans` | G | — | unique(code,version), cycle prices |
| `saas_features` | G | — | key unique |
| `saas_plan_features` | G | saas_plans, saas_features | unique(plan,feature), limit |
| `saas_subscriptions` | T | saas_plans | provider_ref globally unique when present, status, period_end, trial_end |

## 05 Directory

| Entity | Scope | Parents | Key fields and rules |
|---|---|---|---|
| `members` | T | branches, profiles? | member_no unique, linked profile unique when present, status, normalized_phone |
| `emergency_contacts` | T | members | name, relationship, phone |
| `member_documents` | T | members | private_object_key unique, mime |
| `member_notes` | T | members, tenant_users | author, visibility, created_at |

## 06 Contracts

| Entity | Scope | Parents | Key fields and rules |
|---|---|---|---|
| `membership_plans` | T | branches | unique(code,revision), duration, price |
| `memberships` | T | members, membership_plans | start_date, end_exclusive, state, terms_snapshot |
| `membership_freezes` | T | memberships | from_date, until_exclusive, reason |
| `membership_history` | T | memberships | unique(contract,sequence), event, occurred_at |

## 07 Accounts

| Entity | Scope | Parents | Key fields and rules |
|---|---|---|---|
| `invoices` | T | members, memberships? | number unique, issued_at, due_date, status, total |
| `invoice_items` | T | invoices | line_no, description, quantity, unit_price, tax, discount |
| `payments` | T | members, branches | method, amount, received_at, receipt_no unique |
| `payment_allocations` | T | payments, invoices | unique(payment,invoice), amount |
| `refunds` | T | payments | amount, external_ref, status, reason |
| `financial_adjustments` | T | invoices, refunds? | signed_delta, reason, approver |
| `expense_categories` | T | tenants | name unique |
| `expenses` | T | branches, expense_categories | amount, incurred_on, evidence_key |
| `discounts` | T | tenants | rule, validity |
| `coupons` | T | discounts | code unique, redemption_limit |

## 08 Attendance

| Entity | Scope | Parents | Key fields and rules |
|---|---|---|---|
| `attendance_devices` | T | branches | device_code unique, revoked_at |
| `checkin_tokens` | T | attendance_devices | nonce_digest unique, expires_at |
| `attendance_logs` | T | members, branches, memberships?, checkin_tokens? | in_at, out_at, override_reason |

## 10 Publishing

| Entity | Scope | Parents | Key fields and rules |
|---|---|---|---|
| `website_templates` | G | — | unique(code,revision) |
| `gym_websites` | T | tenants | tenant unique, status |
| `website_versions` | T | gym_websites, website_templates | revision, state, published_at |
| `website_sections` | T | website_versions | position, type, validated_config |
| `website_assets` | T | gym_websites | object_key unique, visibility, media_type |
| `website_seo` | T | website_versions | version unique, title, description |
| `website_enquiries` | T | gym_websites | contact, message, submitted_at |

## 12 Engagement

| Entity | Scope | Parents | Key fields and rules |
|---|---|---|---|
| `leads` | T | branches, website_enquiries? | enquiry unique when present, stage, contact |
| `lead_activities` | T | leads | type, occurred_at, actor |
| `lead_followups` | T | leads, tenant_users | due_at, state |
| `notification_templates` | T | tenants | unique(event,locale,revision) |
| `notification_preferences` | T | members | unique(member,channel,purpose), enabled |
| `communication_consents` | T | members?, leads? | exactly one subject, channel, purpose, decision, recorded_at |
| `notification_jobs` | T | members, notification_templates, memberships? | dedup_key unique, run_at, lease_until, state |
| `notification_logs` | T | notification_jobs | attempt, provider_id, status |

## 13 Platform billing

| Entity | Scope | Parents | Key fields and rules |
|---|---|---|---|
| `saas_invoices` | T | saas_subscriptions | number globally unique, unique(subscription,period), amount |
| `saas_payments` | T | saas_invoices | provider_payment_id globally unique, amount, status |
| `usage_records` | T | saas_subscriptions | metric, quantity, source_key unique |
| `webhook_events` | G | — | unique(provider,account,event_id), digest, state, retry_at |

## 14 Operations

| Entity | Scope | Parents | Key fields and rules |
|---|---|---|---|
| `support_tickets` | T | tenant_users | status, subject, opened_at |
| `support_messages` | T | support_tickets, profiles | body, sent_at |
| `sales_leads` | G | — | gym, city, source, contact, website, requirements, stage, followup_at |
| `sales_activities` | G | sales_leads | type, occurred_at, outcome |

## V2 Coaching

| Entity | Scope | Parents | Key fields and rules |
|---|---|---|---|
| `trainers` | T | tenant_users | grant unique, bio |
| `trainer_assignments` | T | trainers, members | starts_on, ends_on |
| `exercises` | T | tenants | name, instructions |
| `workout_plans` | T | trainer_assignments | revision, effective_on |
| `workout_plan_items` | T | workout_plans, exercises | sets, reps, position |
| `workout_logs` | T | workout_plan_items | completed_at, actual_reps |
| `diet_plans` | T | trainer_assignments | revision, effective_on |
| `diet_plan_items` | T | diet_plans | meal, position |
| `body_measurements` | T | members | measured_at, metric, unit, value |
| `progress_photos` | T | members | private_object_key unique, taken_at |
| `personal_training_sessions` | T | trainer_assignments, branches | starts_at, ends_at |
| `trainer_commissions` | T | personal_training_sessions | amount, state |

## V2 Expansion

| Entity | Scope | Parents | Key fields and rules |
|---|---|---|---|
| `classes` | T | branches | capacity, title |
| `class_sessions` | T | classes, trainers | starts_at, capacity |
| `class_bookings` | T | class_sessions, members | unique(session,member), status |
| `class_waitlists` | T | class_bookings | booking unique, queued_at |
| `campaigns` | T | notification_templates | audience_filter, scheduled_at |
| `referrals` | T | members, leads | lead unique, status |
| `inventory_items` | T | branches | sku unique, unit |
| `inventory_movements` | T | inventory_items | signed_quantity, occurred_at |

## Integrity review

- Add UNIQUE(tenant_id,id) to every T table. Every T → T reference includes tenant_id on both sides. Also bind member_id across contract, invoice, payment, allocation and attendance via composite keys. Bind branch_id to the purchased plan and device chain. Reject a receipt applied to another member even within one gym. Restrict deletion of referenced history.
- Require RLS and explicit read/write policies on T and sensitive G tables. Global catalogs are operator maintained. Tenants is the root with access by id. Profiles link to Auth by unique FK. Platform grants are separate. One tenant_users row per role. Branch grants narrow each role separately. Support authors must belong to the ticket tenant or be authorized platform staff.
- One current subscription per tenant via partial unique index. Prevent overlapping live entitlement periods for the same member and plan family and overlapping freezes via range exclusions. Require positive intervals, quantities and payments. Use bigint paise and currency codes. Use database transactions and locks for aggregate caps and balances. No floating point or cascading financial deletes.
- Unique per parent for invoice line number, website revision, section position and notification attempt. One published version per site. Pin referenced assets through a tenant-checked section-to-asset join at migration time. Unique open attendance per member and branch, unique member/token when present. Ensure out_at ≥ in_at.
- Index child FK columns in order. Add tenant-prefixed indexes on members(branch_id,status,normalized_phone), normalized name search, memberships(state,end_exclusive), invoices(status,due_date), payments(branch_id,received_at), attendance_logs(branch_id,in_at), leads(stage), audit_logs(created_at) and tenant_users(profile_id,status). Add global restricted worker indexes on pending jobs(state,run_at), webhook retries and verified host lookup. Verify plans under RLS before adding redundant indexes.
- Design additions at first use include durable command receipts unique by tenant, actor, operation and request key with payload digest and outcome, platform action audit independent of tenant and scoped export requests with expiry. Keep outbox writes atomic with source changes. Review join and auxiliary migrations against ERD before adding them.

## Duplication and evolution

Identity is global, member data local and optional to link. Preserve contract and invoice snapshots when catalogs change. History records transitions, audit records actors. Calculate balances from posted records. Enquiry converts once to a gym lead. Sales leads belong exclusively to GYMOS. Keep subscriptions separate from gym contracts and payment tables. Professional replaces the proposed Elite label. Demo fixtures live outside production. Use reviewed forward migrations with backfill checks and recovery instructions.

## Phase 03 policy inventory

Both migrations target the private gymos schema. profiles.id is the Auth user UUID. branches, tenants and profiles provide SELECT only under own_branch, own_tenant and own_profile. All other tables have RLS with no direct runtime policies. This includes tenant_settings, tenant_domains, tenant_users, branch_grants, roles, permissions, role_permissions, platform_admins, invitations, audit_logs, platform_audit, session_hosts and limits. No direct browser grants. Only reviewed server functions can perform scoped writes. Service credentials are excluded from app requests.

resolve_host reads verified active mappings. grants_for_actor joins live tenant, branch and role grants. allowed checks both capability and branch. access_info checks platform and gym separately. bind_session links Auth sessions to a host. The trusted runtime sets actor, assurance and host in a transaction. Never expose this login or arbitrary SQL to clients. Expiring limits use a digest key. session_hosts inherits provider session lifetime. Future migration review must explicitly enable RLS and revoke public function access. Recovery is to stop access, preserve audit and apply a reviewed forward migration.

## Phase 04 schema and policy inventory

saas_plans, saas_features and saas_plan_features are versioned platform catalog data. saas_subscriptions holds one trial per tenant until Phase 13. owner_signups holds one draft per verified profile, then references the allocated tenant and first branch by composite key. All five tables use RLS with direct runtime and browser grants denied. Existing tenant_settings stores display name, accent and a bounded private WebP thumbnail. branches holds the address. No original uploads or public media buckets are retained.

owner_setup serializes requests by actor and checks revision before first activation. A unique slug and host arbitrate competing profiles. The whole reservation rolls back on collision. Draft, trial, branding and workspace state derive from persisted rows. Definer functions use a fixed search path. trial_limit returns zero for absent, expired or unknown grants. Branch capacity and invitation triggers enforce live limits. Member quota consumption belongs to Phase 05 and must lock the tenant before counting records.

## Phase 05 policy inventory

members has composite tenant/branch references, tenant-unique member number and optional tenant-unique profile, immutable id and revisioned status. A SELECT policy intersects verified scope, live member.write permission for this branch and trial capacity. No direct client or runtime writes. directory_change rechecks grants under the tenant lock, counts non-archived rows across branches, checks revisions and writes audit and member rows in one transaction. directory_info exposes only aggregate quota usage outside the selected branch. data.import and data.export are separately checked. member_previews is default-deny and stores only the latest digest and timestamp per tenant, branch and actor. Its one-use check participates in the same transaction as the insert. Stale previews are unusable and replaced on the next valid preview. Preserve both tables on rollback by disabling the entry point and forward-fixing the migration.
