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

### Phase 06

Open Memberships from /desk/members on a verified gym host. /desk/memberships shows branch plans and looks up a schedule by exact member number. An active trial and staff access are required. Owners publish plan revisions. Finance actions are available on the separate Phase 07 desk.

### Phase 07

From Memberships open /desk/finance on a verified gym host. Look up the member number to issue a pending invoice, record a confirmed payment or inspect invoices and receipts. Owner controls cover credit, refund, fee corrections and expenses. Branch totals are restricted to owners and managers.

### Phase 08

Open /desk/attendance from Memberships or Finance on a verified gym host. Search by exact member number to find an older open visit. Check out by visit. Start the supervised display on a trusted desk session. Back to desk stops rotation. Revoke display invalidates the current code and frees the branch for another session. No public kiosk or member route is enabled.

### Phase 09

Open /desk/reports from Memberships, Finance or Attendance on a verified gym host. Owners and managers can select an authorized branch, dates and chart metric, inspect Daily figures, then open Memberships or Finance for follow-up. The public root remains synthetic.

### Phase 10

Open /desk/website from Members on an eligible gym host. The authenticated preview stays inside this desk. Gym /, /plans, /gallery, /trainers and /contact resolve only the live snapshot. Query parameters never select a draft. Bare development loopback retains the sample dashboard.

### Phase 11

From the verified gym /login screen an invited member can open accounts /signup?member=1 in a separate tab to verify a new identity. Return to the gym, sign in and accept the private invitation. Open member pass leads to /me/pass. /me/scan, /me/attendance and /me/receipts share online-only navigation. Manifest, icon and worker routes live under /me/. Preferences remain deferred.

### Phase 12

Open /desk/leads from Members on a verified eligible host. Filter by stage or due follow-ups and record activity, assignment and next contact in IST. Linked members use /me/preferences to allow or stop renewal email. No public worker endpoint.

## Phase 14 · Implemented routes

After MFA on the platform host open /admin from /login. Subscriptions combines tenant status, plans and recurring revenue. Sales, Support and Audit are tabs on the same route. The proposed nested platform paths remain reserved. Owners use /desk/support on a verified active gym host. The route shells contain no records before authorization.

## Phase 15 · Marketing

With the local app on port 3000 open http://www.localhost:3000/. Use /tour, /templates, /roi, /pricing, /demo, /trial, /faq, /contact and /legal/{privacy,terms,refunds} on the same host. Trial links use the reserved accounts host and keep the local port. Registration, email verification and activation remain in the existing owner flow. www is unavailable in protected app preview mode. No new public deployment or indexing enabled.

Verified gym hosts route /desk/overview, /desk/staff and /desk/settings through /desk. The overview reuses the branch report. Owners and managers can read branch roles. Only owners can manage staff and edit settings.
