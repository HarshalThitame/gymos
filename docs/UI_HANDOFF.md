# UI work queue · 23 December 2026

Start with the gym owner's daily overview and shared navigation. Preserve working operations. This is a source audit and implementation order, with no percentage assigned to screens. The [role matrix](ROLE_FEATURE_MATRIX.md) is historical. The [dashboard contract](PHASE_G_VERIFICATION.md) and [response schemas](../features/dashboard/schema.ts) describe available data.

|Role|What the user can reach today|First implementation and acceptance check|
|---|---|---|
|Owner|[Desk overview](../features/analytics/desk.tsx) calls reports. Staff, settings, finance, memberships and attendance have separate screens.|Connect the owner dashboard to branch and date controls. Reconcile net, dues, eligibility, ending contracts, follow-ups and visits against fixtures. Keep report links and branch context.|
|Manager|[DeskShell](../components/ui/desk-shell.tsx) filters report access and staff by grant. Navigation examines multiple branches together.|Use selected-branch grants for each action. Manager must not inherit owner controls after switching. Test a mixed-grant identity.|
|Reception|[Account links](../app/login/login.tsx) and directory, check-in and invoice screens exist. The report overview requires report access.|Give reception a queue for renewals and due leads with member lookup and check-in. Verify no branch totals or managerial actions.|
|Trainer|Fitness API has roster, assignment and plans. The invitation choices in login and [administration](../features/administration.tsx) omit trainer. No trainer workspace route.|Add eligible trainer invitation and a scoped roster, effective plans, progress and author-only notes. Remove reassigned members immediately.|
|Member|[Portal sections](../features/member-portal/schema.ts) include pass, scan, attendance, receipts and preferences.|Add published fitness and progress views. Exercise empty, revoked, frozen and expired states. No private notes.|
|Platform|[Operations desk](../features/operations/desk.tsx) uses the operations contract.|Separate platform metrics from tenant operations. Enforce admin origin and MFA. Preserve unavailable values and evidence dates.|
|New owner and visitor|Signup, setup and marketing routes exist. The gym's public site uses published content.|Check signup errors, OTP, resume, first branch and empty states. Keep drafts private and preserve public enquiry consent.|

## First UI acceptance run

1. Verify login and branch selection with owner, manager and reception sessions. Restore selection only if still authorized. Clear stale rows on scope change.
2. Verify loading, empty, unavailable, expired and forbidden states. Show dates in the branch zone and format paise once. Match dashboard totals with the same date range on reports.
3. Inspect keyboard navigation, visible focus, light and dark themes, 320, 390, 768 and 1440 px widths. Check tables, labels, contrast and repeated navigation with Playwright and axe.
4. Record screen evidence by role separately from API and database tests. No production sign-off implied.
