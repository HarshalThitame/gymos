# HTTP contracts · proposed /api/v1

Relative to ROUTES.md hosts. Server components may call the same services directly. Deny unexpected fields including tenant_id. UUID identifiers, ISO local dates, UTC instants, integer paise with currency. Validate size and type before processing. GET lists return {items,nextCursor}, default 25, max 100, stable sort by time and id. Bind cursor to tenant and filters.

| Method and path | Caller and input | Result |
|---|---|---|
| POST /onboarding | Verified owner, slug, branch, zone, selected plan | Created context or replay |
| POST /invitations, /invitations/accept | Owner supplies role and address, verified recipient supplies token | Invite or scoped grant |
| GET, POST /members | Desk, query or validated profile | Page or member |
| PATCH /members/{id} | Desk, revision and allowed fields | Updated record |
| POST /members/import, /members/export | Owner, file preview or confirmed batch, filters | Validation report or job |
| POST /memberships | Desk, memberId, planId, start | Pending contract |
| POST /memberships/{id}/{renew,freeze,resume,cancel,credit} | Desk, revision, dates, reason, owner for credit | Updated schedule |
| POST /invoices, /payments | Collector, lines or method and allocations | Issued invoice or receipt |
| POST /refunds, /expenses | Owner, payment or category, amount and reason | Posted entry |
| POST /attendance/tokens | Display grant, device proof | Token and expiry |
| POST /attendance/{scan,manual,checkout} | Own scan of display token or staff member selection, visit for exit | Visit state |
| GET /reports/overview | Authorized staff, branch and dates | Scoped metrics |
| PUT /website/draft, POST /website/publish | Editor or publisher, validated version | Saved or published revision |
| GET /me/{pass,attendance,receipts} | Linked member from session | Own projection |
| POST /enquiries, /demos | Gym or marketing public form, contact and preferences | Accepted |
| POST /leads/{id}/followups | Desk, due time, assignee | Scheduled action |
| POST /subscriptions/{checkout,cancel} | Owner, plan cycle or cancellation reason | Pending provider state |
| POST /webhooks/razorpay/saas | Signed raw event only | Durable acknowledgement |
| GET /admin/tenants, PATCH /admin/tenants/{id} | Platform MFA, revision and reason on change | Metadata only |

Require Idempotency-Key for retryable creates and financial commands. Same actor, tenant, operation and key returns prior outcome after authorization, changed digest returns 409. Use provider ID for callbacks. Writes check expected revision under lock. Return 200 read/update, 201 created, 202 queued. Errors {code,fieldErrors,requestId} with 400 malformed, 401 missing session, 403 denied, 404 hidden object, 409 conflict, 422 invalid rule, 429 throttled with Retry-After, 503 temporary dependency failure. Never expose SQL, secrets or unrelated record existence.

## Phase 03 actual transport

POST /api/access is the internal same-origin form endpoint. No v1 business endpoints are live. Strict JSON actions include login (email, password), session, logout, enroll, verify (factor, code), invite (email, branch, role) and accept (token). No client tenant or profile field. Roles allowed for invites are reception, manager and member. Existing verified accounts accept codes on the issuing host. The response state is signedOut, unassigned, mfa, gym or platform. Store no response in shared caches. Invitation codes are random single-use values with SHA-256 digests and a 24-hour expiry. Replays and unauthorized actions fail. The future public v1 contract remains deferred.

## Phase 04 self-service actions

On the accounts host, POST /api/access accepts signup (email and 12–128 character password), confirm (email and six-digit signup code) and resend (email). Sign in after confirmation. The existing login, session and verify actions return the MFA challenge or an owner setup projection. A verified AAL2 session is required for all setup data.

- details accepts name, branch, address, slug and revision (initially zero). It saves a draft and returns the available plan versions.
- activate accepts the returned plan UUID and revision. A duplicate activation returns the previously provisioned workspace. Prices, expiry, tenant, owner and scope are never client inputs.
- brand accepts revision, hex accent and optional base64 PNG/JPEG. Maximum original size 256 KiB. The endpoint decodes bounded input and stores only a resized WebP derivative.
- Conflict status 409 distinguishes a stale revision from a taken slug. Invalid uploads return 422. The request ceiling is 4096 bytes except for branding, which allows 351000 bytes. Tenant login reads the workspace for its original active owner. The public dashboard preview does not consume this projection.

## Phase 05 directory transport

The existing same-origin POST /api/access uses action members, a branch UUID checked against the authenticated grants and a strict command. No tenant input. A session grant contains directory availability. The public v1 API remains proposed.

- list accepts query, status (active, archived or all) and optional after member number. Returns up to 25 ordered rows, next cursor, gym usage, cap and transfer permissions. The cursor is a position only. Every page recomputes scope and filters.
- create requires member_no, name, phone, adult confirmation and reviewed boolean. edit requires id, revision, name, phone and reviewed. archive and restore take id and revision. A stale revision fails with 409.
- preview takes format and base64 file. Returns record errors or sample, count, shared-phone record numbers and digest. import requires the same file, digest, adult confirmation and review flag. Validation reports do not imply changes. Only saved indicates a committed count. A repeated number is rejected. No replacement or silent merge.
- export takes query, status and format. Rechecks current authorization and returns a no-store attachment synchronously. No reusable public link or stored file. Exports above 1,000 matches require narrower filters. Import and preview requests are limited to 1,401,000 bytes of JSON, with 1 MiB maximum source file, 4 MiB total inflated XML archive budget and 64 entries.

## Phase 06 desk transport

Same-origin POST /api/access takes action contracts, branch UUID and a strict command. No payment, credit, tenant, actor or clock input. A list command optionally takes an exact active member number and returns current plans, local today and the member schedule. The desk shows up to 100 current plan codes and 50 periods with open periods prioritized. A plan command publishes code, expected revision (zero for new), unit, duration and integer price in paise. Start takes member UUID, member revision, plan version UUID and optional ISO start. Freeze, resume and cancel take member, revision, contract id and reason. Freeze also requires days. Refresh after writes. A stale or conflicting schedule returns 409. A missing member returns 404.

## Phase 07 desk transport

POST /api/access with action finance, branch and a strict command. All writes require a UUID Idempotency-Key header. Replay checks authorization before returning the original result. A changed body or branch with the same actor, operation and key conflicts. Keys are durable in PostgreSQL. The desk retains an uncertain request for retry while the page remains open. Check history after navigation or reload.

- list accepts optional member number and before invoice number. Returns 25 newest invoices per page and overall outstanding. Owners see 25 recent expenses. Managers and owners see branch totals.
- issue takes member, pending contract and contract revision. Server chooses amount and number.
- receive takes member, amount in paise, method, reference, confirmed true and 1–10 distinct allocations containing invoice, revision and amount. The desk posts to one invoice at a time.
- credit, adjust and refund take member, invoice, invoice revision and reason. Credit requires due date, adjustment requires signed amount and refund requires allocation, positive amount and evidence reference.
- expense takes category, local date, positive amount, reason and evidence reference.

## Phase 08 actual transport

POST /api/access with the existing host-bound session and strict JSON {action: "attendance", branch, command}. Use the following command fields. No client actor, time, plan, proof or override flag is accepted.

| op | Additional fields | Success |
|---|---|---|
| list | optional number | visits (50, open first), override, qr, device |
| provision | none | device UUID for this branch and session |
| rotate | device | 64 lowercase hex token and server expires timestamp |
| revoke | device | revoked device UUID |
| manual | number, optional reason, mandatory UUID Idempotency-Key header | visit UUID, including authorized same-key retries |
| scan | token | own visit UUID |
| checkout | visit | closed visit UUID |

A scan carries only the raw QR value inside command.token. The authenticated app supplies the branch. A display control or exit acts on the exact ID. Recheck state on ambiguous completion. Invalid input returns 400, inaccessible display or scan 403, missing active member 404, duplicate entry, spent token or closed visit 409, ineligible contract 422 and rate limit 429. Always use the HTTP status. The shared 409 body retains its legacy revision label.

## Phase 09 actual transport

POST /api/access on a verified gym host with action "reports", branch UUID and optional range object containing from and to as YYYY-MM-DD. Omit range for the last seven branch dates including today. Both endpoints are inclusive. Accept 1–92 dates in 2000–2099. Reject partial ranges and caller-supplied zones, roles or tenant identifiers. Invalid input returns 400, denied access 403 and throttling 429.

The private response contains zone, today, eligible, ending, dues and chronological days including zeros. Each day has day, gross, refunds, net, sales, expenses, visits and renewals. Use integer INR paise for monetary fields. No customer rows or payment references are returned. Session grants include a reports flag for navigation.

## Phase 10 website

The implemented transport for the proposed draft and publish endpoints is same-origin POST /api/access. Send action website, branch and command. Operations are read, save with fields, media with slot and base64 JPEG or PNG (empty removes), publish, unpublish and restore with version. Every write requires the current revision. Conflicts return 409 and incomplete publication or invalid image returns 422. The response includes draft, revision, published revision and owner flag. Only owners receive history and enquiries, latest 50 each.

Public action enquiry accepts published revision, ten-digit Indian mobile, plain message and consent true. Returns received true on insert. Derive tenant from verified host. A stale publication fails with 409. No payment or CRM actions.

## Phase 11 member access

Same-origin JSON POST /api/access. For action invite, role member requires branch, email and number. Staff roles reject number. Action accept keeps its single-use token contract. Action portal takes no selectors and returns name, member number, gym and branch, dated pass, dues in paise, recent visits, receipts including refunded amounts, scan permission, session marker and expiration. Unknown fields return 400. Missing link, inactive membership record or missing entitlement denies access. The existing attendance scan action checks the submitted branch against the session-derived branch. The scanner sends X-Member-Session to reject a switch between reading the pass and scanning. The marker alone grants no access.

## Phase 12 engagement

Use same-origin POST /api/access. Action leads requires branch and command. List accepts op list, optional filter (new, contacted, visit, converted, lost or due) and skip. The desk displays 25 leads plus a next-page indicator and up to ten recent notes per lead. Update requires op update, lead id, revision, stage, note and for open stages an assignee grant ID and UTC ISO due time within 366 days. Conflicts return 409. Invalid transitions and assignments return 422.

Action preferences accepts no subject identifiers. Read returns enabled, blocked and a session marker. Write sends enabled as a boolean and X-Member-Session from the read. Recheck the authenticated session, active directory record and verified account email. Members can withdraw even after losing the reminder plan entitlement. Both actions apply host-bound authentication, MFA where enrolled and shared actor and IP limits. The Phase 10 enquiry now creates an eligible gym lead in the same transaction.

## Phase 13 local routes

POST /api/access with action subscription, branch UUID and strict command. Operations are read, checkout with plan and cycle (monthly or annual), cancel with intent id and reason, and export. The owner view includes usage, current expiry, plan choices in paise and pending instructions. Disabled checkout returns 503 and concurrent mandates return 409. Export returns ordered number, name, phone and status arrays for the selected branch.

POST /api/webhooks/razorpay/saas on the platform host takes a raw signed event with X-Razorpay-Signature and X-Razorpay-Event-Id. A 204 acknowledges durable receipt or identical replay. A changed digest returns 409. Invalid proof returns 400. No synchronous entitlement grant.

## Phase 14 · Private operations

POST /api/access with action operations and a strict command. The list operation accepts tab tenants, sales, support or audit and a zero-based page. Display 20 rows and use the extra row for next-page availability. Tenant status changes take id, revision, active and reason. Lead creation takes gym, city, source, international phone contact, website, requirements and future due time. Advance takes id, revision, stage, outcome and due (null on paid or lost). Owners open support with subject and body. Reply and close require ticket id and revision. Reply also requires body. No caller-selected support tenant or sender. See features/operations/schema.ts. Writes return the refreshed first page. Stale or closed records return 409. Access failures return no private data.

## Phase 15 · Callback requests

POST /api/demos accepts same-origin JSON on www only. Send channel (demo or contact), gym, city, phone (Indian mobile, optional +91), needs, consent true and empty companyUrl. Responses carry no data. 202 covers accepted requests and repeats within 24 hours. 400 indicates invalid fields or size, 403 wrong origin, 429 throttling and 503 unavailable storage. This does not schedule an appointment or send a notification.

POST /api/access accepts deskAdmin with a branch UUID and a strict command. Operations include staff, settings, save (name, address, revision), cancel (invitation id) and remove (branch grant id). Existing invite issues private codes. MFA, active directory access and operation permissions are required.
