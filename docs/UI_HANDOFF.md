# UI work queue · 23 December 2026

The approved order is Super Admin, Gym Owner, Manager, Receptionist, Trainer and Member. [SA-2](SA2.md) is the first management shell implementation. SA-2 is visually approved. [SA-3](SA3.md) approved for progression. Review [SA-4](SA4.md) before SA-5. Preserve working operations. This is a source audit and implementation order, with no percentage assigned to screens. The [role matrix](ROLE_FEATURE_MATRIX.md) is historical. The [dashboard contract](PHASE_G_VERIFICATION.md) and [response schemas](../features/dashboard/schema.ts) describe available data.

|Role|What the user can reach today|First implementation and acceptance check|
|---|---|---|
|Owner|[Desk overview](../features/analytics/desk.tsx) calls reports. Staff, settings, finance, memberships and attendance have separate screens.|Connect the owner dashboard to branch and date controls. Reconcile net, dues, eligibility, ending contracts, follow-ups and visits against fixtures. Keep report links and branch context.|
|Manager|[DeskShell](../components/ui/desk-shell.tsx) filters report access and staff by grant. Navigation examines multiple branches together.|Use selected-branch grants for each action. Manager must not inherit owner controls after switching. Test a mixed-grant identity.|
|Reception|[Account links](../app/login/login.tsx) and directory, check-in and invoice screens exist. The report overview requires report access.|Give reception a queue for renewals and due leads with member lookup and check-in. Verify no branch totals or managerial actions.|
|Trainer|Fitness API has roster, assignment and plans. The invitation choices in login and [administration](../features/administration.tsx) omit trainer. No trainer workspace route.|Add eligible trainer invitation and a scoped roster, effective plans, progress and author-only notes. Remove reassigned members immediately.|
|Member|[Portal sections](../features/member-portal/schema.ts) include pass, scan, attendance, receipts and preferences.|Add published fitness and progress views. Exercise empty, revoked, frozen and expired states. No private notes.|
|Platform|[Operations desk](../features/operations/desk.tsx) uses the operations contract.|Overview is the default after MFA. Gyms supports global search, access and trial filters, details and audited access changes. Check the three Overview drill-downs.|
|New owner and visitor|Signup, setup and marketing routes exist. The gym's public site uses published content.|Check signup errors, OTP, resume, first branch and empty states. Keep drafts private and preserve public enquiry consent.|

## First UI acceptance run

1. Verify login and branch selection with owner, manager and reception sessions. Restore selection only if still authorized. Clear stale rows on scope change.
2. Verify loading, empty, unavailable, expired and forbidden states. Show dates in the branch zone and format paise once. Match dashboard totals with the same date range on reports.
3. Inspect keyboard navigation, visible focus, light and dark themes, 320, 390, 768 and 1440 px widths. Check tables, labels, contrast and repeated navigation with Playwright and axe.
4. Record screen evidence by role separately from API and database tests. No production sign-off implied.

### SA-5 review

[Subscription details and pricing review](SA5.md) are available in the platform shell. Subscription status and billing cycle are server-side filters. The displayed MRR remains global. No hosted pricing or provider mutation was made.

[SA-6 Sales and demos](SA6.md) uses the approved local read migration and existing sales writers. Review stage and source combinations, Due now, history and trial confirmation. Keep SA-7 gated.

[SA-7](SA7.md) adds platform ticket filters and read-only closed conversations. See the review gallery and sparse paging limits before sign-off.

[SA-8](SA8.md) covers read-only platform mail, audit details and account sign-out. See the gallery for both themes and mobile captures.

[SA-9](SA9.md) covers gym, sales and ticket history, audit filters and server-side support search. Review the 30 local captures before SA-10.

### SA-10 · Local Super Admin review
[Verification matrix and release decision](SA10.md) · [Offline gallery](../design/sa10/index.html) · [Review ZIP](../design/sa10/GYMOS-SA10-review.zip). Concept D and the shared design system remain in place. Approval for another role is separate.

### Future role experience
Resume from the [Enterprise Experience roadmap and session handoff](ENTERPRISE_EXPERIENCE.md). Super Admin stays unchanged.

### 26 December 2026 · GO-0
[Owner audit and proposed delivery order](GO0.md) ready for review. Local owner reads on 13 routes, 375 unit tests, six rollback SQL suites and ten fixture scripts passed. Outstanding browser write, mixed-grant and migration-history checks remain. GO-1 branch context and navigation await approval.

### 26 December 2026 · GO-1
[Owner shell and branch verification](GO1.md) ready for local review. Mixed roles, removed grants, restricted subscription export, logout, full local Auth, 379 unit and 28 browser tests passed. No deployment. GO-2 awaits approval.
