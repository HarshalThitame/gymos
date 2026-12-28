# RU-2 · Reception

28 December 2026 · Local implementation

Open **Front desk** from the signed-in account or visit `/desk/front-desk`. On a reception-only branch, Overview opens the same workspace. The selected branch must grant directory access and Reception. When reports are available on a mixed branch, Overview still prefers Owner and then Manager. The explicit Front desk route requests the Reception projection. Permission enforcement stays in the existing API.

## Workflows

1. Search by name or member number. Select an active member, check eligibility and use Check in. An open visit blocks another entry. Check out from that member’s visits. The attendance service rechecks eligibility at submission.
2. Open a renewal or select Membership after searching. Review coverage, choose a plan and request renewal. Open Billing, verify the pending period and issue the invoice. Record only funds already received. Check the receipt number and outstanding amount. Done clears the member and reloads the queue.
3. Open leads from the follow-up count to continue in the existing CRM workspace. Without CRM entitlement, follow-ups show Unavailable. The queue uses the server cursor and never treats page length as a total.

## Design and recovery

[Reception](../features/dashboard/reception.tsx) keeps member selection out of URLs and storage. Switching branches unmounts the workspace. The search and dashboard reads are cancellable. The selected member flows through the existing [attendance](../features/attendance/desk.tsx), [membership](../features/memberships/desk.tsx) and [finance](../features/finance/desk.tsx) workspaces. Loading these on demand avoids three separate implementations. Changing tabs discards unsubmitted form edits.

An uncertain membership write triggers a schedule read. An uncertain receipt triggers a ledger read and requires a deliberate retry using the original idempotency key. That retry is available while the billing form stays mounted. After leaving the screen, review recorded receipts before any further entry. No payment gateway is invoked.

## Local evidence

[Desktop light](evidence/role-ui/reception/1440-light.png) · [Desktop dark](evidence/role-ui/reception/1440-dark.png) · [Mobile light](evidence/role-ui/reception/390-light.png) · [Mobile dark](evidence/role-ui/reception/390-dark.png)

[Disposable fixture](../scripts/test_owner_shell.py) and [browser assertions](../scripts/check_owner_shell.mjs) use local Supabase and Chromium. Run `python3 scripts/test_owner_shell.py PORT reception` against the local production build. The fixture removes the initial Owner branch grants after MFA and checks that only Reception remains. The browser loses a successful receipt response deliberately. Independent SQL assertions check exactly one payment with that reference and one completed visit.

[Check results](evidence/role-ui/reception/checks.txt). Synthetic data only. No migration, live payment, push or deployment. RU-3 is pending.
