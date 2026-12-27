# SA-7 · Support inbox

24 December 2026 · staging-app · local changes over 812b59b

[Review ZIP](../design/sa7/GYMOS-SA7-review.zip) · [Gallery](../design/sa7/index.html) · [Desktop](../design/sa7/inbox-1440-light.png) · [Mobile](../design/sa7/closed-320-dark.png) · [Close confirmation](../design/sa7/confirm.png)

## Workflow

Open Support or select a recent ticket from Overview. All tickets is the default. Select Open tickets or Closed tickets to start at the most recently updated matching conversation. The latest 30 messages per ticket appear oldest first. Open threads allow replies and explicit closure. Confirmation identifies the subject and gym. Closing a ticket removes it from Open tickets. Closed history is read-only. A conflict asks the operator to refresh. Refresh discards unsaved edits.

## Data and limits

The existing AAL2 operations endpoint supplies authorized pages and enforces gym scope. No migration, database policy, new grant or provider change. The platform uses features/operations/inbox.ts to filter across pages, discarding the source lookahead and resuming at the first unconsumed item. Each action reads at most five source pages. If there are no matches yet but more records exist, the UI prompts the operator to continue. No global count is inferred. Unmatched threads pass through the authorized admin browser. Each read consumes the normal throttle and audit budget. A server predicate would reduce this overhead. Concurrent updates can reorder offset-based pages. Re-select the filter from All to restart.

The shared shell remains unchanged. features/operations/desk.tsx and desk.css render the filters, status, conversation and confirmation. request.ts gives support-specific validation and conflict feedback. The owner interface retains its existing operations. Closing a support thread never executes a privacy or account request.

## Local verification

- [Build](evidence/sa7/build.txt), [typecheck](evidence/sa7/typecheck.txt), [lint](evidence/sa7/lint.txt), [374 unit tests](evidence/sa7/test.txt) and [28 desktop and mobile cases](evidence/sa7/e2e.txt). An initial TypeScript inference error in the pagination test was corrected with an explicit result type.
- [19 restored SQL suites](evidence/sa7/database.txt). tests/db/operations.sql exercises reply and close denial from another gym, stale revision, closed reply, repeated close and audit records. tests/inbox.test.ts covers cross-page matching, sparse continuation and access loss.
- [Authenticated support](evidence/sa7/auth.txt). scripts/test_support.py and scripts/check_support.mjs exercise local MFA, grant revocation, keyboard filter selection, real reply, confirmation, closure, read-only history and both HTTP 409 responses. The synthetic ticket and identity are removed after the test.
- [Gallery verification](evidence/sa7/gallery.txt). Chromium geometry and axe checks at 1440, 1280, 1024, 768, 390 and 320 px in both themes for All and Closed, plus confirmation. No physical device or hosted verification claim.
- [Full authenticated regression](evidence/sa7/regression.txt) passed on rerun after cleaning an interrupted fixture. Includes Overview ticket focus, owner and admin support round trip, MFA, 324 foreign branch denials and live revocation.
- Reproduce with corepack pnpm lint, typecheck, test, build and test:e2e as separate commands. Run bash scripts/assurance/run.sh restore. Start the compiled app on loopback port 3430 and run python3 scripts/test_support.py 3430 and python3 scripts/test_auth.py 3430 with local Supabase.

Razorpay and Supabase Free limitations remain deferred. No push or deployment. Stop before SA-8.
