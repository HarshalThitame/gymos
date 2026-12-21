# Proposed route map

Hosts are symbolic. No domain reservation assumed. Resolve host before routing and return 404 on mismatched surface. Apply RBAC.md on every nested page and data request.

| Host | Paths | Access |
|---|---|---|
| Marketing | /, /tour, /pricing, /demo, /contact, /faq, /legal/{privacy,terms,refunds} | Public |
| Accounts | /signup, /login, /verify, /recover, /invite, /choose-gym, /onboarding | Auth lifecycle, verified user for selection and onboarding |
| Platform | /admin/{tenants,revenue,subscriptions,sales,support,audit} | Platform MFA |
| Demo | /{slug} | Expiring invite, synthetic environment |
| Verified gym | /, /plans, /trainers, /gallery, /contact | Published fields only |
| Verified gym | /desk/{overview,members,memberships,attendance,finance,leads,website,reports,settings} | Staff by action |
| Verified gym | /desk/members/{id}, /desk/finance/{invoices,payments,expenses}, /desk/{staff,subscription,support} | Scoped staff |
| Verified gym | /display/checkin | Provisioned display session only |
| Verified gym | /me/{pass,scan,attendance,receipts,preferences} | Linked member with PWA entitlement |
| Verified gym | /trainer/{members,workouts,nutrition,sessions} | V2 assigned trainer |

Custom host support starts V2. V1 trainer cards are owner-supplied public content. Keep draft preview under /desk/website. Scope service worker to /me/ and purge account state on logout or tenant switch.

### Phase 05

Open /desk/members from the gym login session. An unverified, accounts or platform host receives a 404. The gym shell loads no directory rows until the session, live branch grant and trial are authorized. The synthetic public demo remains separate. Account selection, sign-in and sign-out are under /login.
