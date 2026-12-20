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
| Attendance | — | W | W | W | assigned R | own scan and R |
| Import and export | — | W | — | — | — | own rights request |
| Website | — | W | draft only | — | — | — |
| Leads | — | W | W | W | — | — |
| Workout and diet V2 | — | W | W | — | assigned W | own R |
| Support | tickets | own gym | — | — | — | — |

Proposed least-privilege defaults pending owner review. No removing the last owner. Trainer grants inactive in V1. Member online payment deferred. Private support access disabled by default. Any future exception needs owner approval, reason, ticket, named operator, explicit fields, short expiry, MFA, audit and revocation. No silent impersonation.
