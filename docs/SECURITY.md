# Security model and release risks

## Request boundary

1. Accept canonical hosts only from configured ingress. Strip untrusted forwarding headers, normalize case, port and IDNA, reject conflicting or unknown hosts. Reserve platform names. Resolve exact verified active tenant_domains mappings. Recheck ownership and invalidate caches on removal. Require fresh domain proof before reuse.
2. Validate session server-side. On a gym host intersect identity with active tenant_users, role-specific branch grants, object relationship, tenant status and plan. Never infer authority from a URL, JWT role cache or client tenant field. Keep cookies host-only, Secure, HttpOnly and SameSite. Use single-use audience-bound handoff for cross-host login. Check Origin and CSRF tokens for cookie writes. Allowlist redirects.
3. Require MFA for platform and gym admins. Reauthenticate sensitive changes. Revoke grants promptly. Bind invitations to verified address, role, branch and tenant. Store only token digests and consume once atomically. Rate-limit login, recovery, invites, QR, forms, exports and payment creation by identity, host and IP using shared counters.
4. Deny direct table writes to browser clients. Use restricted non-owner, non-bypass DB role and transaction-local verified actor and tenant context set only by trusted backend. Never let clients set context via exposed RPC. RLS USING and WITH CHECK must check context, live grants and object scope for each operation. Fail closed on missing context. Test pooled connection reuse. Protect grants against self-edit. Restrict privileged functions, fix search path and revoke public execution. Isolate migration and worker credentials. See [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).
5. Storage uses its own identity and policies. Bind bucket, tenant, object owner and live authorization. Separate public published derivatives from private originals. Issue short-lived signed reads only after authorization. Validate type, size, decoded content and scan uploads. Block active content and strip metadata. Recheck export permissions at download. No shared private caching. Public keys include host, tenant, version and locale.
6. Apply CSP, safe structured rendering, allowlisted media origins, strict schemas and parameterized queries. No arbitrary HTML, scripts or server fetching user URLs. Keep secrets in environment-specific secret stores. Redact traces, analytics, session replay and errors. Record actor, reason, scope, time and correlation ID in restricted append-only audit. Alert on exports, privilege changes, repeated denials and reconciliation failures.

## Privacy and operations

Minimize collection. Disable health/photo collection in V1. Record purpose and consent separately. Verify requester, authorize export, redact third parties, expire downloads. On deletion revoke sessions, remove or anonymize eligible tenant data and objects, retain restricted financial records per reviewed schedule, propagate to processors and reapply tombstones after restore. Preserve other gyms' identities. Require qualified Indian review of retention, minors, notices, data rights, incident obligations, processors, taxes and agreements before real data. Block minors until a reviewed workflow exists.

Highest release risks are cross-tenant exposure, account takeover, incorrect settlement and data loss. Block launch on failed isolation, MFA, reconciliation or restore drills. Queue backlog, domain misrouting and downtime require alerts, tenant kill switches and manual continuity plans. See DEPLOYMENT.md.

## Phase 03 implemented boundary

- /login checks the request authority on the server. /api/access accepts same-origin JSON POST only and ignores forwarded host. Require a trusted canonical Host and stripped, ingress-generated x-vercel-forwarded-for before staging. Configure a dedicated HTTPS project, validated runtime connection, publishable key and GYMOS_PLATFORM_HOST. No production enablement.
- The server verifies the token with Supabase Auth on each authenticated call and binds the provider session ID to the resolved host. Host-only HttpOnly SameSite Strict cookies expire with the access token. HTTPS staging uses Secure and the __Host- prefix. Local loopback uses HTTP. No refresh token persists. Sign in again after expiry. Provider logout is best effort during outages.
- Password login requires verified email. Elevated access requires TOTP for owners, managers and platform admins. Use Add authenticator after verification to enroll a second device. Select that device at the next challenge if the first is lost. Loss of all factors requires an independently reviewed operator process. There is no MFA bypass. Do not share enrollment secrets.
- Enrollment and invitation secrets appear once in the active form. Owners must send invitations privately to the intended verified email. No outbound email integration. The runtime cannot edit ownership, change grants directly or erase audit rows. Audit covers successful scoped access and invite creation and acceptance. Provider authentication events remain in Auth. Protect and monitor these separately.
- Shared database counters limit attempts by action and IP, login address and sensitive actor. Staging transport, ingress, live provider settings and recovery operations need independent verification. Recheck plan grants in Phase 04 before enabling any business operations.

## Phase 04 account and domain boundaries

Only the reserved accounts host accepts registration, email confirmation and setup. Sign-in on a new gym host requires a separate session. Automatic verification applies exclusively to managed subdomains under GYMOS_BASE_HOST. Staging requires a controlled wildcard DNS record, TLS, admin and accounts host routing, an approved email sender and the confirmation template before use. No custom domain proof is inferred. Apply signup and OTP throttling at ingress and provider too. Use reviewed limits and retention for uncompleted registrations before launch.

## Phase 05 file and directory controls

Use the private tenant session for every list, mutation, preview and download. Restrict export and import to the owner in that branch. No signed public link or reusable file store is created. Preview confirmation checks a short-lived digest scoped to the exact actor and branch. The server parses and validates again. No arbitrary formulas are evaluated. Refuse macro payloads, formula cells and XML DTDs. XLSX exports contain literal text. CSV uses quoted cells, neutralized identifier and phone fields and a restricted name alphabet. Treat downloaded files as private personal data. Age is staff-attested, with no identity documents collected by this phase. A full consent and retention review remains a prerequisite for real data.

## Phase 07 manual posting

Verified gym staff can issue invoices and record funds received. The API rejects missing write keys and unexpected inputs. Actor and IP limits apply. Recheck live permissions even on replay. Owner approvals use the existing MFA-bound owner session. Require unique references and keep evidence references free of passwords, payment credentials, identity documents and account details. Validate actual settlement outside GYMOS before posting. No bank or UPI access is configured. Retention, privileged reauthentication and independent reconciliation procedures need review before handling customer money.

## Phase 08 attendance

The display is a supervised staff browser. Never hand it to members or leave it unattended with desk access. Its proof is a digest of the verified host-bound Auth session ID. There is no hardware attestation. Only that session can rotate. Authorized staff can revoke by branch and device ID. Closing the screen or signing out stops new issuance but an issued token can survive up to 30 seconds unless revoked. Screenshots can be shared during that window. Check identity in person when needed.

Only a linked active profile with a live self.scan grant can scan. Client input cannot link a member. Runtime stores token digests only. Never log raw QR data or embed it in URLs. Shared five-minute limits cover IP (120 attendance requests), host (1200), actor (110) and scans per actor (15). Review shared gym NAT capacity, token retention and monitoring before pilot. An expired-access exception keeps the reason on the visit referenced by the audit event. Do not include sensitive personal details.

## Phase 09 report access

Reports enforce the verified session, existing MFA gates, active trial, live branch grants and report permission at read time. Owner and manager receive the same branch totals. Reception, members, trainers and platform-only identities have no report access. Never authorize from the session navigation flag. No shared caching, unrestricted table grants, cross-branch totals, export or customer details. Apply the shared IP cap and 40 report calls per actor per five minutes.

## Phase 10 publication boundary

Growth and Professional trial only. Check verified host, active tenant and branch and current entitlement on public reads. Staff operations additionally check branch grant and host-bound MFA. Managers can edit draft content only. Owners publish, restore, unpublish and read enquiries. Consent covers adult enquiry contact only. Apply five-minute limits of 120 requests per action and IP, 60 website commands per actor, 100 enquiries per host and three per host and phone. Use trusted ingress in staging.

Accept JPEG and PNG by signature and bounded Sharp decode. Strip metadata by re-encoding to WebP. Keep only derivatives. Video playback uses an explicit YouTube ID and click-to-load privacy-enhanced embed. Review scanner integration, CSP, third-party consent, abuse controls, retention and storage quotas before public rollout. Do not use real enquiries or private photos for local checks.

## Phase 11 member sessions

Verify member number and recipient email in person before issuing an invitation. Share the 24-hour code privately. A replacement expires outstanding codes for that record. Reissue after a record edit. Wrong email, inactive branch or issuer, an existing link and stale revisions prevent binding. Phone matching never assigns an account. Revoke the branch grant to suspend access. Review any mistaken identity link before reassignment.

Portal reads use the host-bound session, live database grants and shared IP and actor limits (90 reads per actor per five minutes). Recheck authority for every scan. A previously displayed pass never proves eligibility. No persistent client records, QR URLs or queued writes. Camera activation requires a user gesture. Frames are decoded locally. Stop tracks on completion, cancellation, timeout and unmount. A separate developer camera diagnostic requires device consent each time. Physical phone installation, locking behaviour and production ingress still need pilot checks.

## Phase 12

Lead notes are private to authorized branch staff. Do not record health data or payment credentials. Each enquiry carries contact permission for the submitted question only. Verified email addresses are resolved at send time. Treat address digests as sensitive. Keep worker credentials away from the frontend and normal application runtime. No raw mail content, provider responses, keys or recipient addresses in logs. The worker sends only to the revalidated account address and polls using the provider UUID. Known bounced, complained or suppressed addresses are excluded from future jobs. No automatic recovery from ambiguous submission. See DEPLOYMENT.md.

## Phase 13

Owner MFA, verified gym host, subscription.manage and branch grant are mandatory even during restricted recovery. Export requires data.export. Shared five-minute limits apply per IP (120), host (120) and actor per operation (60 reads or six changes or exports). Platform webhook requests are capped at 300 per trusted IP and 256 KiB each. Verify exact UTF-8 bytes with the official SDK, current or previous endpoint secret and expected account before storing references. Deny conflicting deliveries. Treat short links as sensitive. Runtime can enqueue receipts but cannot post payments. Only gymos_billing can read worker tasks and apply verified facts. Keep API keys, worker DSN and webhook secrets in separate environments. No live keys.

## Phase 14 · Suspension and recovery

Require a verified Auth session at AAL2 on the platform origin and a current platform_admins grant. Revoke that grant to remove operations access on subsequent calls. Gym owners at AAL2 may share ticket content only for the current verified gym, including during billing recovery. Staff and members have no support grant. Platform users have no impersonation, member, private file or gym finance access through operations.

Before suspending, confirm the slug, review any active mandate and record a short operational reason without personal information. Confirm the suspension and check the actor, target and reason in Audit. The active host lookup now fails, including for owners seeking support. Use an independently verified support channel during suspension. Suspension does not cancel charges or reset subscriptions. To recover, recheck the target and authorization, refresh the record, restore with reason, check the audit entry and verify owner sign-in and current entitlement. On a revision conflict refresh before acting. On an uncertain write inspect current state before retrying creation.

## Phase 15 · Public forms

Require canonical www Host and matching Origin. Enforce JSON size up to 4096 bytes, strict fields, callback consent and an empty honeypot. Shared database counters cap each five-minute window at 15 requests per ingress IP and three per normalized phone. Trust only the configured ingress header on staging. Expose neither prior lead existence nor sales identifiers in responses. The form grants permission to respond to one request only. No automated outreach. Policy text is a preview. Confirm operator identity, retention, contact procedures, terms and refund handling before accepting real data.

## Phase 16 · Session and browser controls

Migration 01800 checks the live Auth session deadline, verified user, deletion and ban state in bind_session on every scoped call. A host binding stores only the digest of its current cookie. A verified AAL2 transition replaces the prior digest atomically. The old cookie no longer authorizes requests through that binding. Legacy bindings require sign-in again after rollout. A rolling mix of app versions may prompt additional sign-ins. Apply the migration before enabling the new application. Drain old app instances before accepting operator traffic.

Logout attempts local host-bound revocation and provider sign-out independently. If both operations fail the user sees an unconfirmed sign-out and must retry. A local revocation does not invalidate credentials held by other services. No provider outages were induced on the hosted project.

The regular app proxy supplies a per-response script nonce, disallows embedding, base overrides and objects, and restricts camera access to the same origin. Runtime styles still need inline styles. The website video frame permits the privacy-enhanced YouTube origin. Static demo and webhook builds have separate route selection. Exercise their response headers at the intended ingress before launch. See the [Next.js CSP guide](https://nextjs.org/docs/app/guides/content-security-policy).
Owner support accepts export, correction and closure requests without modifying the account. Verify requester authority and scope separately. Keep records, credentials and identity documents out of ticket text. Check retention and outstanding billing obligations before any deletion. Record the reviewer and outcome, ensure any approved delivery is private and reapply approved removals after recovery. No automatic purge or document upload has been enabled.

## Phase B · privacy and session decisions

Migration 02200 requires a well-formed cookie fingerprint even for initial binding. Legacy null bindings cannot resume. AAL2 rotation replaces the prior digest only for the same session and host. A staff branch removal retires matching pending invitations using the current normalized Auth address. Suspension denies the next authorized operation. A newly authorized grant requires a separate decision. No change to ownership transfer or account recovery.

For POST /api/access the server creates X-Request-Id on failures. Dependency failures recognized by lib/access-errors.ts return 503. The server diagnostic contains a fixed event label, generated identifier and status only. Do not log request bodies, raw exceptions, hostnames, email addresses, SQL text, credentials, OTPs, tokens, QR data or invitation secrets. Expected business errors keep their existing codes. Platform and tenant audit logs remain the source of actor and target attribution for authorized mutations.

### Private objects and subject requests

- No private photo or document store is enabled. Never use public branding, site galleries, CRM notes or support messages to store health records or identity evidence. Public derivatives belong only to approved website snapshots.
- Before private upload approval define purpose, applicable consent and retention by data class. Require private bucket policies, tenant and branch ownership, subject or explicit assignment, validated content and size, metadata removal and malware screening. Enforce at upload, metadata read, download and delete. Deny public listing. Recheck live authorization before issuing a short-lived download. Use authenticated streaming where immediate revocation is required. Never share private caches.
- Verify requester and authority separately from ticket text. Log the request ID, reviewer, scope, decision and completion time. Deliver a redacted subject-specific export privately. Directory export and support access do not fulfill an individual subject request. Exclude unrelated members, credentials and restricted notes. Record corrections without rewriting the ledger.
- On approved closure revoke access, stop pending deliveries, preserve records under applicable holds, delete or anonymize eligible records and derivatives, record processor follow-up and replay the removal journal after recovery. Preserve other gyms' links. No automated deletion, legal retention period or signed private delivery is implied. Keep these workflows pending until approved and tested.

## 22 December 2026 · Phase D

Resolve the trainer through live grants, local assignment dates and member status on each request. Retire assignments on removal. Never return notes via general history. Privileged operators have no application override. [Rules and evidence](PHASE_D_VERIFICATION.md).

### Staging operations alerts
The [hosted monitor](PHASE_F_VERIFICATION.md) has separate HMAC scope and credentials. Staging checks denied gymos_watch_worker direct reads of billing_outbox and vault.decrypted_secrets and execution of the scheduler wake. The application runtime could not call the monitor poll. Never put Telegram credentials in pg_net. Project-level Edge secrets are a shared trust boundary. Rotate the bot credential if disclosed, verify the paired destination and replace its Edge secret before resuming.

### Test billing verification
The [staging verifier](PHASE_F_VERIFICATION.md) uses a dedicated database login and independent scheduler signature. Deny direct Vault reads, payment writes, billing_work calls and runtime access to verification tickets. Test credentials are project-scoped Edge secrets. Restrict secret access and function deployment rights. The verifier constrains outgoing provider calls to GET with a fixed host and exact paths. Maintain these checks even though the underlying Test credentials may allow other operations. No Live credentials belong in this project.
