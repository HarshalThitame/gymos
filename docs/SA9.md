# SA-9 · History and search

25 December 2026 · staging-app · local working tree over 812b59b

[Review ZIP](../design/sa9/GYMOS-SA9-review.zip) · [Offline gallery](../design/sa9/index.html) · [Audit filters](../design/sa9/audit-1440-light.png) · [Mobile support](../design/sa9/support-390-dark.png)

## Review paths

|View|How to use it|
|---|---|
|Gyms|Open View details and Full access history to browse recorded suspensions and restorations, reasons and operator IDs.|
|Sales|Open Full activity history on a lead to browse recorded stages, outcomes and times.|
|Support|Combine All, Open or Closed with a subject, gym slug or ticket ID. Select Search to apply text. Reset clears both filters. Open Full conversation to browse messages beyond the latest 30.|
|Audit|Combine inclusive IST dates, action text, exact operator UUID and a record ID, event ID or reason. Expand Event details for identifiers. Reset clears the query.|

Search is scoped to the corresponding screen. Text searches match literal substrings without case sensitivity. Ticket search excludes message bodies. History is newest first, 20 rows at a time. Older and Newer navigate with timestamp and UUID cursors. The compact preview returns when history is closed. The admin ticket list now filters on the server before paging. Owner permissions, existing writers and the Concept D shell remain unchanged.

## Implementation and limits

The approved local migration 20261224160000_platform_records.sql was applied directly to loopback Supabase in one transaction. Hosted schema and migration tracking were untouched. See [Database](DATABASE.md), [Architecture](ARCHITECTURE.md) and [RBAC](RBAC.md). Offset pages for audit and ticket search can shift during concurrent updates. Exact counts and substring searches have no production-scale performance guarantee. Opening the first audit page creates its normal audit event. History only covers retained records.

The client uses features/operations/records.tsx, desk.tsx, desk.css, gyms.tsx and schema.ts. server/access.ts dispatches the records tab. The old SA-7 inbox helper and tests remain in the working tree. The platform no longer calls its browser scan.

## Evidence

- [Build](evidence/sa9/build.txt), [lint](evidence/sa9/lint.txt), [typecheck](evidence/sa9/typecheck.txt), [375 unit cases](evidence/sa9/test.txt), [28 Playwright cases](evidence/sa9/test-e2e.txt) and [21 restored database suites](evidence/sa9/database.txt). tests/db/platform_records.sql includes tied timestamps, IST boundaries, literal search, ticket status pagination, grant revocation, host and MFA checks.
- [Authenticated records](evidence/sa9/records.txt). Three histories of 36 synthetic entries each returned 36 distinct IDs across two pages. Keyboard activation, older and newer navigation, invalid date rejection, combined audit filters and search reset passed. The initial validation test also matched the framework route announcer. The final assertion targets the audit form.
- [Gallery integrity](evidence/sa9/gallery.txt). Support and Audit were checked at 320, 390, 768, 1024, 1280 and 1440 px in light and dark themes. Each of the three expanded histories was checked at 390 and 1440 px. Browser geometry and axe checks cover the scanned Chromium states. No physical device or full accessibility certification is claimed.
- [Authenticated regression](evidence/sa9/auth.txt) passed, including 324 cross-branch denials, support replies, MFA, Overview and live grant revocation.
- To reproduce, run corepack pnpm lint, typecheck, test, build and test:e2e as separate commands. Use bash scripts/assurance/run.sh restore for isolated database checks. With the compiled application on 127.0.0.1 port 3430 and loopback Supabase, run python3 scripts/test_records.py 3430 and python3 scripts/test_auth.py 3430.

Razorpay and hosted Supabase Free limitations remain deferred. No push or deployment. Stop before SA-10.
