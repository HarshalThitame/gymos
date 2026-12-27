# Logical data dictionary

The original proposal covered 81 entities. Phase inventories below record additions. Section numbers indicate first migration window. Implement only fields needed by the phase. Defer emergency contacts, documents, notes, discounts and coupons to V2 unless separately approved. Phase 03 includes a separate platform audit trail for non-tenant actions. Phase 04 creates the minimal plan and trial model. Phase 13 extends it with provider fields and paid transitions.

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
| `invoices` | T | members, memberships | number unique, created_at, due_date, total, derived balance |
| `invoice_items` | T | invoices | line_no, description, quantity, unit_price, tax, terms |
| `payments` | T | members, branches | method, amount, created_at, receipt_no unique, reference |
| `payment_allocations` | T | payments, invoices | unique(payment,invoice), amount |
| `refunds` | T | payment_allocations | amount, external_ref, reason |
| `financial_adjustments` | T | invoices | signed_delta, reason, approver via audit |
| `expense_categories` | T | tenants | name unique |
| `expenses` | T | branches, expense_categories | amount, incurred_on, evidence, reason |
| `invoice_credit` | T | invoices | invoice unique, due_date, reason |
| `finance_commands` | T | branches, profiles | unique(actor_id,operation,request_key), digest, outcome |
| `discounts` | T | tenants | rule, validity |
| `coupons` | T | discounts | code unique, redemption_limit |

## 08 Attendance

| Entity | Scope | Parents | Key fields and rules |
|---|---|---|---|
| `attendance_devices` | T | branches | session proof digest, one active per branch, revoked_at |
| `checkin_tokens` | T | attendance_devices | nonce_digest unique, expires_at |
| `attendance_logs` | T | members, branches, memberships, checkin_tokens?, profiles | in_at, out_at, override_reason |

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

## Phase 06 policy inventory

Migration 20261221000700 adds membership_plans, memberships, membership_freezes and membership_history. All four use default-deny RLS with no runtime table grants. Only contract_command runs as a definer for the runtime role. It verifies actor, host, contract.write, directory trial and branch. Plan publication also needs settings.write. Composite keys bind purchases to a branch and member. Plan rows are immutable through this interface. Member row locks and revision checks serialize changes against archival. Deferred GiST exclusion permits a queue shift in one transaction while rejecting final overlaps. The V1 family covers all gym access plans together. A second concurrent access family requires a schema change.

Status is evaluated at read time in the captured zone. No expiry job is required. The private qualify_contract function has no runtime grant. Only local test fixtures supply evidence. Phase 07 adds a private ledger reconciliation path and an archive debt check. Preserve all tables during recovery, revoke command execution and apply a corrective migration.

## Phase 07 policy inventory

Migration 20261221000800 adds ten private, default-deny RLS tables. invoices and invoice_items hold a single immutable plan line and member snapshot per contract. payments and payment_allocations bind branch, member, payment and invoice by composite keys. refunds reverse a specific allocation. financial_adjustments records signed changes. invoice_credit stores one owner authorization per invoice. expense_categories and expenses hold branch costs. finance_commands binds the actor, operation and key to a canonical command digest, branch and original result. Each write records its target in audit_logs in the same transaction.

Only finance_command is executable by gymos_runtime. The fixed-path definer checks live scope, directory eligibility, contract.write and payment.collect. Owner operations also check finance.write and applicable override or refund permissions. No browser or runtime grants on ledger tables. Corrections are additive. Revoke command access and forward-fix in place on rollback. Preserve posted entries and archive protection.

The command locks the retry key, then member, invoices in UUID order and target allocation for a refund. Dues and revision are derived from immutable rows. A new posting changes the invoice revision. Reading sums avoids a second mutable balance but needs query and load review as histories grow. Access reconciliation uses actual allocations and credit rows. The Phase 06 fixture helper has no runtime grant and is never called from finance.

## Phase 08 policy inventory

Migration 20261221000900 adds a QR catalog entitlement and three default-deny RLS tables. The only new runtime grant is execution of the fixed-path attendance_command definer. attendance_devices holds the session digest and current generation. checkin_tokens binds unique nonce digests to a tenant, branch, device and generation. attendance_logs pins the member through a mandatory composite membership reference, records the entering profile and binds any token to the same branch. Staff lists expose no profile, digest or exception text.

The member row lock serializes entry with eligibility changes. A shared device lock checks the current generation against rotation and revocation before checking wall time. Unique constraints protect open visits, manual keys and per-member scans even after checkout. The exit condition updates only an open visit. Audit events and mutations commit together. Disable command execution and forward-fix without removing visits. Retention for unused token rows needs operational review.

## Phase 09 policy inventory

20261221001000_reports adds no tables. branch_report(uuid,date,date) is a stable fixed-path definer callable only by the restricted application role and database administrators. Require directory_access and either reports.read or reports.branch for the selected branch. Scope every source to the host tenant and branch. Refunds inherit the branch through the tenant-bound invoice. Use invoice_balance and contract_status for current snapshots. Added date indexes for refunds, invoices and confirmed membership starts. Disable execution and forward-fix if a projection is incorrect. No backfill or business data rewrite is required.

## Phase 10 policy inventory

Migration 20261221001100 implements the logical publishing model above with three default-deny RLS tables. gym_websites uses the tenant key, branch FK, mutable JSON draft, revision and nullable composite FK to website_versions. Versions use (tenant_id, revision) and published_at. No runtime update or delete operation exists for snapshots. The typed JSON contains sections, SEO, template choice and inline media. website_enquiries stores UUID, tenant and version FK, phone, message, consent version and UTC submission time. Branch or tenant deletion cascades through the site. Review retention before enabling deletions. Subscriptions gate reads, expiry checks apply at request time and subscription revocation clears publication. Keep history during recovery by disabling function grants and applying a forward fix.

## Phase 11 policy inventory

Migration 20261221001200 adds a pwa feature for Growth and Professional, invitations.member_id and member_revision and tenant/branch/member indexes for invitations, recent payments and visits. The composite FK pins the existing directory record. No new tables. Scoped security-definer functions preserve existing default-deny RLS. The acceptance trigger updates the unique tenant/profile link and increments the directory revision in the same transaction as the grant and token consumption. Legacy unbound member invitations need reissue. Preserve accepted links on recovery and disable portal and invite functions pending a forward fix.

## Phase 12 policy inventory

Migration 20261221001300 adds seven default-deny RLS tables. leads references the scoped enquiry and branch and keeps one unique tenant/enquiry pair. lead_activities retains notes, actor and stage. lead_followups uses tenant-scoped staff grants and a partial unique index for one open action. Existing eligible enquiries are backfilled. notification_preferences and communication_consents track the current email choice and decision history. The original website consent remains attached to its enquiry. notification_jobs pins the tenant, branch, member, contract, end date, offset and address digest. notification_logs stores one result per attempt. V1 uses a single email purpose and a code template. The private renewal_candidates view resolves the verified recipient only for dispatch. The worker receives function execution only. No browser or runtime table grants.

## Phase 13 local schema

20261221001400 extends saas_subscriptions with paid_until and adds six default-deny RLS tables. billing_intents freezes version, price, provider mapping and renewal instructions. saas_invoices and saas_payments have independent provider keys. The invoice period is unique per tenant and locked overlap checks run before posting. saas_reversals references the original tenant payment. billing_outbox records deduplicated facts alongside audit_logs in the posting transaction. webhook_events stores the account and event key, digest, minimal identifiers, attempts and retry deadline. This inbox is dedicated to Razorpay test mode. Active directory rows supply usage directly. The proposed usage_records table is unnecessary for this quota. Preserve rows on recovery and forward-fix. Never roll back financial data by deleting a tenant.

Migration 20261221001500 adds preview_hosts with default-deny RLS and an operator-managed pool of verified Vercel aliases for protected app previews. preview_gym_host requires an elevated verified owner with the original active branch and reserved staging domain. It registers a second tenant_domains entry once, scoped to that gym. Ordinary private requests still resolve the exact host and bind the Auth session to it. The local transaction fixture tests reuse, exhaustion, MFA and cross-gym rejection.

## Phase 14 · Operations

20261221001600 adds tenants.revision, platform_audit.target and reason, and four default-deny RLS tables. support_tickets binds the opening owner grant to its tenant. support_messages binds each reply to that same tenant and ticket, with a sender profile and server-derived platform flag. sales_leads and sales_activities are global platform records separate from gym CRM. A fixed-path definer operations(jsonb) is the only new runtime grant. Live MFA, host and grants gate projections and revision-checked writes. Audit rows reference actor and target without copying sales contacts or message bodies. Tenant state changes use the existing active gate. No plan, provider or webhook schema changes.

## Phase 15 · Marketing intake

20261221001700 adds callback_consent_at and a partial contact/time index to sales_leads. No new tables. Only the restricted runtime can invoke the new fixed-path request_demo function on behalf of web callers. The function checks the marketing context, serializes on normalized mobile number, and suppresses repeats for the same channel within 24 hours. Each accepted new request starts qualified with source web-demo or web-contact, consent time and follow-up due in one day. Existing sales history and gym CRM stay separate.

## Phase 16 · Grant inventory

20261221001800 adds session_hosts.cookie_digest and a partial unique index, updates bind_session and grants end_session only to the web runtime among application roles. No new table. Seven transactional SQL tests cover the private schema. tests/db/grants.sql pins the effective function inventory, default deny for direct writes including column grants, allowed reads, disabled trainer permissions and definer search paths. Observed 61 RLS tables and 49 fixed-path definer functions. Runtime SELECT is limited to profiles, tenants, branches and members under RLS. The mail and billing workers can call six and two functions respectively and cannot access tables directly. Browser roles have no gymos schema usage.

Migration 01900 adds branches.settings_revision and gymos.desk_admin(uuid,jsonb). Keep the migration when rolling application code back. Branch role removal preserves tenant users and other branch grants. Pending invitations remain independently revocable.
Migration 02000 stores optional inclusive_tax_bps and a paired tax_policy_ref on tenant_settings. Both default to null. No customer-facing write permission is added. On new membership creation the terms snapshot captures the internal policy code, basis points and tax paise. The invoice item trigger copies that amount and its constraint checks the breakdown. No historical update. Disable future inclusion by clearing the pair after approval. Preserve earlier snapshots.

Migration 02100 pins actor, scope, allowed, elevated and term_end to pg_catalog followed by pg_temp. References to gymos functions are qualified. No grants were added.

## 02200 · Phase B authorization

Replaces bind_session and grants_for_actor without changing their signatures or grants. Adds the non-callable trigger function expire_removed_staff_invites and AFTER DELETE trigger expire_staff_invites on branch_grants. No table, plan or tenant backfill. Phase A catalog counts remain a historical baseline. Review current pending invites separately for removals predating this trigger.

Apply once transactionally after 02100. Verify tests/db/grants.sql, identity.sql, session_guards.sql, desk.sql, branch_matrix.sql and operations.sql on isolated data. If migration fails, roll back the transaction. After commit pause affected operations and apply a reviewed forward correction preserving audit, revoked access and expired invitations. Do not reactivate secrets or restore null-session acceptance. A hosted rollout requires separate authorization and environment-specific verification.

## Phase C migration plan
02300 depends on 02200. Nullable branch hours, trial and conversion fields preserve historical stages. 02400 adds nullable payment dates and branch close boundary. Never infer old expense payments. Check grants, null defaults and existing counts on an isolated copy. Apply each transactionally. On failure roll back that transaction. After new writes preserve links and close records, restrict writes and roll forward with a corrective migration. Use a pre-change snapshot only for disposable rehearsal.

## 22 December 2026 · Phase D

02500 adds trainer_assignments, exercises, fitness_plans, workout_items, fitness_entries and trainer_notes. RLS and revoked direct grants protect all six. fitness_command is the sole new runtime RPC. [Rules and evidence](PHASE_D_VERIFICATION.md).

## 22 December 2026 · Phase E catalog and conversion

02700 extends saas_plans, billing_intents, sales_leads and sales_activities. The new public_catalog projection returns current prices and caps only on the marketing host. Service deadline and conversion helpers remain private. [Contracts and evidence](PHASE_E_VERIFICATION.md).

Migration 20261222040351 adds nullable billing_outbox disposition and checked_at, a partial backlog index and private automation_status and automation_incidents tables. Existing rows remain pending for the worker. [Verification and recovery](PHASE_F_VERIFICATION.md).

## Phase G
20261222045503 adds gymos.dashboard(text,uuid,date,date,timestamptz,uuid) and five indexes supporting branch registrations, expiry, platform growth, conversions and observed failures. Runtime has execute only. [Contract and rollback](PHASE_G_VERIFICATION.md).

### Email outbox 20261222210115
Two RLS tables email_outbox and email_attempts, private email_sources and email_targets views and three gymos_mail functions. See [transaction semantics](EMAIL_FOUNDATION.md). No changes to reminder history or billing dispositions.

### Email presentation 20261222210121
Operator-managed email_reply_addresses is RLS protected. Only gymos_mail can request email_brand for an active job. See [E3 controls](EMAIL_FOUNDATION.md).

### Email receipts 20261222210123
Adds email_receipts, email_outbox.delivery and restricted gymos_receipts RPCs. Legacy poll and result RPC access revoked from gymos_mail. See [E4](EMAIL_FOUNDATION.md) for outcome and suppression rules.

### Scheduler 20261222210124
Adds RLS-protected email_schedule_consents and mail_scheduler. Only gymos_mail may claim and release scheduler leases or enqueue scheduled reminders. Activation SQL is separate from migration replay. See [E5](EMAIL_FOUNDATION.md).

### Email center 20261222210126
Migration 35 adds a tenant-bound owner grant reference to email_reply_addresses and filters current verification through active_reply_addresses in email_brand. Legacy operator approvals retain a null grant. email_center resolves actor and scope inside the session transaction. Renewal preferences expose consent independently from suppression. Dues and trial use email_schedule_consents with address hashes and revocation timestamps. Two branch history indexes support scoped reads. No new tables or automatic opt-ins.

### Email capacity · 20261222210426 and 20261222210849
Migrations 36 and 37 add the singleton mail_budget, timestamped mail_reservations, restricted mail_capacity view, quota-aware claims, monitor checks, platform-only metrics and a covering index for the Reply-To owner reference. mail_slot rejects transaction snapshots that could retain stale capacity across lock waits. Runtime cannot call email_center_base directly. All 37 filenames match the migration names and versions on staging and the local Supabase stack.

### Scheduler authentication · 20261222220500
Migration 38 adds consume_mail_tick(uuid) for gymos_mail. Only the staging wake-up function issues a nonce. Its 60-second entry in limits is removed atomically on consumption. The Edge handler checks the signature first. No reusable secret is inserted in the HTTP queue.

### Staging verification infrastructure
[Installer](../scripts/staging/verify-billing.sql) creates gymos_verify.runs outside gymos with RLS, a scoped worker login and fixed-search-path functions. Only verification history and automation_status are written during checks. The application migration count stays at 38. This is separate from billing_completed and reconcile_settlement. Do not run concurrent writers for the same task. See [runbook](PHASE_F_VERIFICATION.md).

## Platform gym reads

[20261224030000_platform_gyms.sql](../supabase/migrations/20261224030000_platform_gyms.sql) adds the runtime-only platform_gyms(jsonb) projection and platform_access_history partial index. List reads cap at 20 rows. Details limit owner emails and access events to ten each. [Mapping and rollback](SA4.md).

## SA-5 subscription filters

[20261224083000_subscription_filters.sql](../supabase/migrations/20261224083000_subscription_filters.sql) adds only gymos.platform_subscriptions(jsonb), executable by the runtime role. It returns a global summary, exact filtered count and 21 ordered records at most. [Scope and rollback](SA5.md).

## SA-6 · Local sales projection

20261224120000_sales_queue.sql adds gymos.platform_sales(jsonb), restricted to gymos_runtime. Fixed search path, platform host and existing operations authorization. Source and slug use literal case-insensitive substrings. Queue pages show 20 records with one lookahead, ordered by followup_at then ID. Due includes open leads at or before database now. Activities are limited to the latest ten per visible lead. Lookup excludes disabled gyms, expired or non-trialing subscriptions and existing links. No writer, table or RLS changes. Counts and substring searches can scan large sets. Revert consumers before removing the function.

## SA-9 · Local platform records

20261224160000_platform_records.sql adds gymos.platform_records(jsonb) with a fixed search path and execute permission for gymos_runtime. Three indexes support ticket state ordering, lead history and tenant-bound message history. The existing partial audit index supports gym history. Ticket messages join on tenant and ticket IDs. Each history read records the operator and target. The audit list logs first-page reads only. No search text is written to the audit trail. Date bounds use IST midnight through the exclusive midnight following the selected end date. Literal substring matching and exact counts can scan large sets. Consumers must be reverted before removing this function and its three indexes.

## SA-10 · Local trial attribution
The approved [migration](../supabase/migrations/20261225001000_trial_link_eligibility.sql) was applied in a single transaction to supabase_db_gymos only. Hosted migration history was untouched. The guarded function replacement requires one match in the previous dispatcher and preserves its signature, owner and ACL. linkTrial locks the trialing subscription and active gym, then the lead, before evaluating trial_end against clock_timestamp(). A mismatch raises P0409. Existing unique attribution, revision, stage and manual paid restrictions remain. Contending writes may wait. Review lock contention under hosted workload before rollout. Reverting the guard reopens stale attribution, so prefer a reviewed forward correction.

### GO-3 · Local owner directory
[20261226120100](../supabase/migrations/20261226120100_owner_directory.sql) adds gymos.owner_directory(uuid,text,text,text,text,text,boolean). The function requires a live owner reports grant and directory access on the selected branch. It returns up to 26 rows for a page or 1,001 for the export overflow check. The API exports only the four existing spreadsheet fields. Local only. See [verification and release limits](GO3.md).
