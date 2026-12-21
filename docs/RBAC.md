# Authorization matrix

Every unspecified capability is denied. W includes read and operational writes within granted branches. R is read only. Own means the authenticated member link in this tenant. Platform admin has only platform rights. Combine valid grants per branch, then apply entitlement and object checks. Never combine a role from A with branch access from B.

| Action | Platform | Owner | Manager | Reception | Trainer V2 | Member |
|---|---|---|---|---|---|---|
| Tenant status, catalog, sales, SaaS metrics | W | — | — | — | — | — |
| SaaS subscription | administer | own gym | — | — | — | — |
| Settings | — | W | hours | — | — | — |
| Roles and staff | — | W | roster R | — | — | — |
| Member registration and edits | — | W | W | W | — | — |
| Membership and renewal | — | W | W | W | — | own R |
| Collect and issue receipts | — | W | W | W | — | own R |
| Credit, override, refund, adjustment | — | W | — | — | — | — |
| Expenses and revenue | — | W | branch totals R | — | — | — |
| Branch reports | — | granted branches R | granted branches R | — | — | — |
| Attendance | — | W | W | W | assigned R | own scan and R |
| Import and export | — | W | — | — | — | own rights request |
| Website | — | W | draft only | — | — | — |
| Leads | — | W | W | W | — | — |
| Workout and diet V2 | — | W | W | — | assigned W | own R |
| Support | tickets | own gym | — | — | — | — |

Proposed least-privilege defaults pending owner review. No removing the last owner. Trainer grants inactive in V1. Member online payment deferred. Private support access disabled by default. Any future exception needs owner approval, reason, ticket, named operator, explicit fields, short expiry, MFA, audit and revocation. No silent impersonation.

## Phase 10

The website desk requires website.draft, branch scope, MFA and an eligible trial. Managers may save text and media. website.publish additionally gates publication, unpublishing, history, restore and recent enquiry reads. Visitors may submit a consented enquiry for the current host and version.

## Phase 11

Only an MFA-authorized branch owner issues the member link. A verified recipient with a redeemed invitation, live self.read grant, active linked directory record and PWA entitlement reads their own history. Expired or frozen contracts can still be viewed. Scans additionally require self.scan, QR entitlement and active contract. Staff roles alone confer no member projection.

## Phase 12

Owner, manager and reception need leads.write, branch directory access and CRM entitlement. Assignment choices are limited to active staff on that branch. A member may change only their own renewal preference. Staff cannot opt in on a member's behalf. The gymos_mail database login is reserved for worker operations and has no application session grant.
