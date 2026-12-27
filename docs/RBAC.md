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

## Phase B · current command boundaries

This supplements the proposed matrix with actual V1 behavior at 02200. O means owner, M manager, R reception, U linked member and P platform administrator. A verified gym host and a live grant on the requested branch are implicit for gym operations. AAL2 is required for O, M and P. R and U may use AAL1 without an enrolled factor. Verified TOTP requires elevation for protected business operations. An active O or M role in the same gym suppresses all lower grants until elevation. No trainer capabilities exist yet.

|Action and operations|Host, subject and scope|Permitted result and enforcement|
|---|---|---|
|signup, confirm, resend|Accounts only, email challenge|Confirmation or signed-out state, no desk grants|
|login, session, enroll, verify, logout|Accounts, platform or verified gym, session bound to host|Challenge, factor ID, enrollment secret once, setup or grants. Logout clears cookie. No refresh token returned|
|details, activate, brand|Accounts, verified owner AAL2, own signup revision|Setup, plan and workspace. Branding is normalized before persistence|
|invite, accept|Gym O issues manager, reception or member invite. Recipient verified email, current issuer, active branch and unexpired token required|Single-use secret on issue, grants on acceptance. Member requires directory link, unchanged revision and PWA|
|deskAdmin staff, settings, save, cancel, remove|Gym O/M with directory access and AAL2. M roster read only|Roster identity, role and removable flags. O may see pending invites and settings. No self or owner grant removal. Staff grant deletion expires pending invitations for that role, email and branch|
|members list, create, edit, archive, restore|O/M/R with member.write and member entitlement|Branch directory and revisions. Tenant-wide usage count and quota are intentional. No other branch directory|
|members preview, import, export|O with transfer rights|Scoped preview, validated batch or selected file. Recheck permission on each request|
|contracts list, start, freeze, resume, cancel, plan|O/M/R with contract.write and directory access. Plan changes O only|Selected branch terms, periods, eligibility and history|
|finance list, issue, receive|O/M/R with payment.collect and contract.write|Member balance and receipt records. O/M aggregate totals, O expense detail only|
|finance credit, adjust, refund, expense|O with finance.write, extra override.write for credit and refunds.write for refund|Scoped result, reason and transaction record. All finance writes require request UUID|
|attendance list, manual, checkout, provision, rotate, revoke|O/M/R attendance.write and live member plan. QR entitlement for provision and rotate. Override O only|Branch visits and device state. Rotation requires display session proof. Manual requires request UUID|
|attendance scan, portal|U only, self.read, active link, PWA. Scan additionally self.scan, QR, matching branch and valid membership|Own pass, dues, receipts, visits or own visit ID. No staff-selected subject|
|preferences|U current link and self.read. Session marker for writes. Reminder entitlement for opt-in|Own enabled, blocked and session marker. Opt-out remains available|
|reports|O/M, reports.read or reports.branch and directory access|Branch daily totals, snapshot counts and balances. No individual expense evidence|
|website read, save, media|O/M website.draft, website entitlement and exact site branch|Draft and normalized branding. Restrict history and enquiries to publisher|
|website publish, unpublish, restore|O website.publish, current revision|Publication history, scoped enquiries and version|
|enquiry and public site read|Public verified gym with entitled published snapshot, consent and current revision on submission|Public snapshot or acknowledgement. No private directory or draft access|
|leads list, update|O/M/R leads.write, CRM and branch directory|Scoped leads, activities and current branch assignment choices|
|subscription read, checkout, cancel, export|O subscription.manage and AAL2. Recovery read/export remain available after expiry. Export also requires data.export|Plan, status, usage, authorized checkout metadata or branch directory export. No worker keys|
|operations list, status, lead, advance|Platform P AAL2, tenant, sales and audit tabs|Platform summaries, status, sales and audit records only. No member or gym ledger access|
|operations list, open, reply, close|Gym O support.write on own gym or P on platform, AAL2. Only gym O opens|Scoped ticket and messages. Platform and owner audit records. No private impersonation|
|POST /api/demos|www callback form, consent, origin and throttle|Acknowledgement only|
|POST /api/webhooks/razorpay/saas|Billing host, signed raw event and event ID|Durable acknowledgement, no browser session authority|
|GET /me/icon, /me/manifest.webmanifest, /me/sw.js|Verified gym shell|Static installation resources only. No personal records|

Use tests/db/grants.sql as the executable worker allowlist. Mail can claim, prepare, finish, poll and reconcile notification work. Billing can read and post billing work. Neither gets runtime table writes or application session functions. All other access is denied by default. The table groups operations by policy. Positive and negative evidence is scoped in PHASE_B_VERIFICATION.md.

## Phase C
Owner and manager with MFA can read and save branch hours. CRM staff can book and convert with live CRM and directory access. Owners and managers can read branch or invoice periods. Only owners may close a month, record or settle an expense, approve credit, adjust or refund. See [Phase C](PHASE_C_VERIFICATION.md) for inputs and replay rules.

## 22 December 2026 · Phase D

This supersedes the reserved trainer and proposed plan author rows above. Owners and managers manage assignments. Only the assigned trainer authors plans and reads their own private notes. Members see own published plans and progress. No implicit directory or finance access. [Rules and evidence](PHASE_D_VERIFICATION.md).

## 22 December 2026 · Phase E catalog and conversion

Only an MFA platform administrator may revise catalog terms or link trials. Only an MFA owner may request a plan change. A verified payment controls the paid conversion. No staff role may set it manually. [Contracts and evidence](PHASE_E_VERIFICATION.md).

Phase F grants gymos_monitor only monitor_tick and monitor_ack. Mail may record mail_completed. Billing may run billing_completed and reconcile_settlement. Restricted SQL replay remains operator-only. See tests/db/grants.sql.

## Phase G
A dashboard view selects an existing live role on a single branch. Platform uses operations MFA checks. Member links and trainer intervals are checked again at read time. No private notes, expense evidence or reception financial aggregates. [Role matrix and denial behavior](PHASE_G_VERIFICATION.md).

## E6 · Email
The emailCenter action binds changes to the current host, audience and session. Member consent requires an active linked member and self.read on that branch. An owner with AAL2 can set personal trial consent, manage the tenant Reply-To and read delivery metadata for granted active branches plus their own branchless events. Platform administrators require the platform host and AAL2 and receive aggregate totals only. No recipient export, message body, provider IDs or retry actions. Runtime has execute permission only on the new RPC, with no direct mail table grants.

### E7
Only a database operator manages capacity. Runtime, mail, receipt and monitor roles have no direct budget write access. The platform projection requires a current platform administrator with AAL2. Owners and members receive no shared capacity data. The mail role can use the metered claim functions and cannot invoke mail_slot directly.

### Scheduler wake-up
The mail worker can consume a valid unexpired nonce once. Only the staging scheduler issues nonces. No direct grants on limits were added. The signed request supplies no recipient or job selector.

## SA-4 · Platform directory

Both gymDirectory and gymDetail require admin origin, live platform grant, confirmed identity and AAL2. Owner contacts are limited to verified active owner emails. Membership usage is aggregate only. No gym role gains platform visibility. Existing revision and audit requirements apply to status changes. [Scope](SA4.md).

## SA-5 · Subscription reads

The filtered read enforces platform host and calls the existing tenant list gate before returning data. Live grant, elevated assurance, tenant list audit and operations throttling remain in effect. Catalog changes retain the existing version lock and audit reason. [SA-5 tests](SA5.md).

SA-6 salesQueue and trialLookup require a live platform admin on the admin host with AAL2. Trial results contain slug, plan code, deadline and subscription ID only. The selector filters eligibility at read time. Existing linkTrial checks lead stage, revision, subscription existence and uniqueness. It does not recheck active trial eligibility. Manual paid advances fail schema and database checks.

SA-7 keeps ticket status selection in the platform UI. The existing list enforces the platform grant or scoped gym owner entitlement on every request. Only the platform inbox offers these filters. The database checks tenant scope, revision and open state on reply and close. No new permission or grant.

SA-8 uses platform AAL2 and existing grants for aggregate email and audit reads. The platform cannot change email consent or reply addresses. The account query parameter confers no access. Logout is scoped to the current session.

SA-9 records requires the platform host, AAL2, a verified, non-deleted and non-banned identity and a current platform_admins grant. The records tab is outside the tenant support exception. Only gym access changes, sales activities, ticket messages and the platform audit fields are exposed. No member, payment or message sender profile lookup is added.

## GO-1 owner desk
[Branch selection and navigation](GO1.md) use current session grants grouped by branch. Never derive branch actions from another branch. Directory entitlement and subscription recovery are separate. Server policies remain authoritative.
