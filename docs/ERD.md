# Relationship atlas

Each view shows parent to child. All tenant rows additionally belong to exactly one tenant as defined in DATABASE.md. Optional links permit unlinked members and manual attendance. Constraints in the dictionary further narrow these diagrams.

## 03 Identity

```mermaid
erDiagram
    profiles {
        uuid id PK
    }
    tenants {
        uuid id PK
    }
    tenants ||--o{ branches : links
    profiles ||--o{ tenant_users : links
    roles ||--o{ tenant_users : links
    tenant_users ||--o{ branch_grants : links
    branches ||--o{ branch_grants : links
    roles {
        uuid id PK
    }
    permissions {
        uuid id PK
    }
    roles ||--o{ role_permissions : links
    permissions ||--o{ role_permissions : links
    profiles ||--o| platform_admins : links
    tenants ||--o| tenant_settings : links
    tenants ||--o{ tenant_domains : links
    roles ||--o{ invitations : links
    branches ||--o{ invitations : links
    profiles |o--o{ audit_logs : links
```

## 04 Access

```mermaid
erDiagram
    saas_plans {
        uuid id PK
    }
    saas_features {
        uuid id PK
    }
    saas_plans ||--o{ saas_plan_features : links
    saas_features ||--o{ saas_plan_features : links
    saas_plans ||--o{ saas_subscriptions : links
```

## 05 Directory

```mermaid
erDiagram
    branches ||--o{ members : links
    branches ||--o{ member_previews : scopes
    profiles ||--o{ member_previews : reviews
    profiles |o--o{ members : links
    members ||--o{ emergency_contacts : links
    members ||--o{ member_documents : links
    members ||--o{ member_notes : links
    tenant_users ||--o{ member_notes : links
```

## 06 Contracts

```mermaid
erDiagram
    branches ||--o{ membership_plans : links
    members ||--o{ memberships : links
    membership_plans ||--o{ memberships : links
    memberships ||--o{ membership_freezes : links
    memberships ||--o{ membership_history : links
```

## 07 Accounts

```mermaid
erDiagram
    members ||--o{ invoices : links
    memberships |o--o{ invoices : links
    invoices ||--o{ invoice_items : links
    members ||--o{ payments : links
    branches ||--o{ payments : links
    payments ||--o{ payment_allocations : links
    invoices ||--o{ payment_allocations : links
    payment_allocations ||--o{ refunds : reverses
    invoices ||--o| invoice_credit : authorizes
    profiles ||--o{ finance_commands : submits
    branches ||--o{ finance_commands : scopes
    invoices ||--o{ financial_adjustments : links
    tenants ||--o{ expense_categories : links
    branches ||--o{ expenses : links
    expense_categories ||--o{ expenses : links
    tenants ||--o{ discounts : links
    discounts ||--o{ coupons : links
```

## 08 Attendance

```mermaid
erDiagram
    branches ||--o{ attendance_devices : links
    attendance_devices ||--o{ checkin_tokens : links
    members ||--o{ attendance_logs : links
    branches ||--o{ attendance_logs : links
    memberships ||--o{ attendance_logs : links
    checkin_tokens |o--o{ attendance_logs : links
    profiles ||--o{ attendance_logs : enters
```

## 10 Publishing

```mermaid
erDiagram
    website_templates {
        uuid id PK
    }
    tenants ||--o| gym_websites : links
    gym_websites ||--o{ website_versions : links
    website_templates ||--o{ website_versions : links
    website_versions ||--o{ website_sections : links
    gym_websites ||--o{ website_assets : links
    website_versions ||--o| website_seo : links
    gym_websites ||--o{ website_enquiries : links
```

## 12 Engagement

```mermaid
erDiagram
    branches ||--o{ leads : links
    website_enquiries |o--o| leads : links
    leads ||--o{ lead_activities : links
    leads ||--o{ lead_followups : links
    tenant_users ||--o{ lead_followups : links
    tenants ||--o{ notification_templates : links
    members ||--o{ notification_preferences : links
    members |o--o{ communication_consents : links
    leads |o--o{ communication_consents : links
    members ||--o{ notification_jobs : links
    notification_templates ||--o{ notification_jobs : links
    memberships |o--o{ notification_jobs : links
    notification_jobs ||--o{ notification_logs : links
```

## 13 Platform billing

```mermaid
erDiagram
    saas_subscriptions ||--o{ billing_intents : requests
    billing_intents ||--o{ saas_invoices : generates
    billing_intents ||--o{ billing_outbox : emits
    saas_invoices ||--|| saas_payments : settles
    saas_payments ||--o{ saas_reversals : reverses
    webhook_events {
        text account PK
        text event_id PK
    }
```

## 14 Operations

```mermaid
erDiagram
    tenant_users ||--o{ support_tickets : links
    support_tickets ||--o{ support_messages : links
    profiles ||--o{ support_messages : links
    sales_leads {
        uuid id PK
    }
    sales_leads ||--o{ sales_activities : links
```

## V2 Coaching

```mermaid
erDiagram
    tenant_users ||--o| trainers : links
    trainers ||--o{ trainer_assignments : links
    members ||--o{ trainer_assignments : links
    tenants ||--o{ exercises : links
    trainer_assignments ||--o{ workout_plans : links
    workout_plans ||--o{ workout_plan_items : links
    exercises ||--o{ workout_plan_items : links
    workout_plan_items ||--o{ workout_logs : links
    trainer_assignments ||--o{ diet_plans : links
    diet_plans ||--o{ diet_plan_items : links
    members ||--o{ body_measurements : links
    members ||--o{ progress_photos : links
    trainer_assignments ||--o{ personal_training_sessions : links
    branches ||--o{ personal_training_sessions : links
    personal_training_sessions ||--o{ trainer_commissions : links
```

## V2 Expansion

```mermaid
erDiagram
    branches ||--o{ classes : links
    classes ||--o{ class_sessions : links
    trainers ||--o{ class_sessions : links
    class_sessions ||--o{ class_bookings : links
    members ||--o{ class_bookings : links
    class_bookings ||--o| class_waitlists : links
    notification_templates ||--o{ campaigns : links
    members ||--o{ referrals : links
    leads ||--o| referrals : links
    branches ||--o{ inventory_items : links
    inventory_items ||--o{ inventory_movements : links
```

## Phase 10 physical mapping

The website template, section, asset and SEO nodes above are values embedded in drafts and versions. One gym_websites row belongs to one tenant and one branch. Its published revision references a version in the same tenant. Each enquiry references the exact published version submitted against.

## Phase 11

A member can have multiple historical invitations. A member invitation references exactly one tenant, branch and member tuple. Existing members.profile_id provides the unique per-tenant profile link. Attendance, membership and receipt records keep their existing member keys.

## Phase 12 physical mapping

Each website lead has one enquiry. Each open follow-up references a tenant user. The existing enquiry submission records its consent. Renewal decisions reference a member and actor. Preferences are unique per tenant/member for the single V1 purpose. Jobs reference a membership through the composite tenant/branch/member/contract key. The template is maintained in jobs/renewals.ts. Attempt numbers are unique per job.
