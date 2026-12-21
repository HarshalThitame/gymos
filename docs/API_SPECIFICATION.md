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
