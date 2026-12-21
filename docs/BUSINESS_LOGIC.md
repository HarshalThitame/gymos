# Workflow contracts

## Registration and access

Verified owner → gym details and address → trial or selected plan → atomically reserve slug, tenant, first branch, owner grant, settings, subdomain and trial → branding → first gym plan → register/import → optional publish → overview. Persist resumable steps. Lock signup key against retries and concurrent slug claims. A selected paid plan remains pending until Phase 13 verification. Trial grants come from Phase 04 server catalog. Never grant paid access from a redirect.

Proposed cap counts non-archived member records across branches. Lock tenant quota for create, reactivation and import. Preview CSV/XLSX, normalize phones, treat shared phones as review cases, match by stable member number, show row errors and reject invalid batches atomically. Bound file and decompressed size, disallow macros and formulas, neutralize spreadsheet exports. Archive preserves invoices and history. Block archive with open access or debt until resolved.

## Membership clock

Use branch IANA zone captured at purchase. UTC events and local half-open date periods [start,end). Display last valid date as end minus one day. Add calendar months with original anchor clamped to month end. Example 31 Jan 2027 → 28 Feb exclusive → 31 Mar exclusive on uninterrupted monthly renewal. Fixed-day plans use local calendar days.

- Pending → scheduled or active only after full allocation or recorded owner credit with due date and reason. Until Phase 07 test the eligibility contract using fixtures only. Derive eligibility on every read even if expiry jobs lag.
- Lock member and plan family. Early renewal starts at last committed exclusive end. Lapsed renewal defaults to today or approved future date. Reject accidental overlaps, stale versions and duplicate submissions.
- Active → frozen blocks entry. Pause [10 May,15 May) preserves five days. Extend end and shift queued periods atomically, invalidate reminders and reset future renewal anchor to shifted end. Early resume uses actual paused days. Reject overlaps and unbounded freezes.
- Proposed upgrades take effect at renewal at snapshotted new price. Block mid-term changes until proration approved. Cancel access at recorded effective date, preserve invoices, review queued periods and handle any refund separately.
- Dashboard uses local date windows converted to UTC boundaries. Count distinct eligible members, accepted entries, contracts ending in next seven days and net collections by receipt/refund posting time. Show outstanding dues, expenses and invoiced sales separately. Never mix platform income.

## Attendance and publishing

Display a rotating random branch/device token with proposed 30-second server TTL. Verify active device, tenant, branch, member session, entitlement, contract and server expiry under lock. One token supports multiple members once each. Deduplicate open visits across QR and manual paths. Close explicitly or flag stale visits for review. Staff can check in manually. Owner override requires reason and audit for expired access only. Reject offline scans. Update authorized desk view after commit via scoped polling. Live QR sharing remains possible, offer staff confirmation.

Create draft automatically when website access is enabled. Validate required content, media visibility, plan and template revision. Publish one immutable snapshot atomically, purge previous cache and roll back by republishing reviewed content. Draft preview requires staff access. Unpublish on revoked rights. Route enquiries once to gym CRM when enabled.

## Communication

Lead → contacted → demo/visit → converted or lost. Keep contact history, next action and consent. Proposed renewal emails seven days and one day before local expiry. Deduplicate by contract, expiry, offset and channel. Recheck current expiry, preference, eligibility and purpose before delivery. Cancel stale work, suppress bounces and opt-outs, retry transient failures with backoff and quarantine ambiguous sends. Marketing requires separate opt-in.

## Phase 04 defaults

One verified account can self-provision one gym with one branch. An identity can still hold invited roles at other gyms. The selected catalog version determines a 336-hour trial. Starter, Growth and Professional use 100, 300 and 750 member limits. The only trial operations now exposed are setup, owner access and authorized invitations. Enterprise and payments remain unavailable. Choosing a plan does not create a debt, paid subscription or auto-renewal. Approval of commercial terms remains open.

## Phase 05 implementation

Register adults only, with staff confirmation, name, identifier and phone. A bare ten-digit Indian mobile number becomes +91 followed by the number. Accept international numbers in +country format. Normalize identifiers to uppercase, retaining leading zeroes. Flag shared phone numbers within the visible branch or batch for explicit review. Active and archived are directory states only. Reuse of an archived number is blocked. Restore counts toward the live gym-wide cap. Future membership and finance migrations must block archive while access or debt is open before exposing those workflows.

## Phase 06 desk defaults

One open pending request per member. Start and renewal use the same operation. Plan changes apply only to new requests. Late pending requests must be cancelled and reissued if their start has passed. Cancel takes effect today, latest period first, so staff must explicitly resolve queued periods. No automatic reversal. Freeze starts today for 1–90 calendar days per request, provisionally. Resume today restores unused days, including a zero-day pause. A shifted schedule resets the anchor to its adjusted end. Freeze and cancellation require a reason. Retain the original schedule in history. Limits and approval rules need review before pilot.

### Phase 08 desk rules

All current trials include manual check-in. Growth and Professional add QR. One active display per branch rotates every 25 seconds with a hard 30-second server lifetime and immediate replacement. The same token admits distinct eligible members. Checkout does not reset its per-member use. Staff close visits explicitly. Flag open visits older than 12 hours for review without inventing an exit time. Refresh visible desk tabs every eight seconds. These intervals are initial operating choices.

Use Phase 06 contract status in the captured zone after acquiring the member lock. Prefer a current active or frozen period, otherwise examine the most recent start. A reason requests an owner exception and is valid only if that selected period is expired. No override of frozen, pending, scheduled, cancelled, missing or archived access. No change to the Phase 07 refund policy.

### Phase 09 report conventions

- Use branch-local midnight through midnight after the last selected date. Convert the endpoints separately to UTC. Gross is payment postings, counted once across allocations. Subtract refunds on their own posting dates, allowing negative net days. Invoiced sales show original face value when issued. Adjustments affect dues. Expenses use incurred_on.
- Count accepted entries by in_at, including repeat, override and subsequently closed visits. Renewal starts are paid or credit periods with a prior paid or credit period ending by the new start. This includes lapsed returns and future confirmed starts when selected. The current schedule reflects cancellations and freeze shifts.
- Snapshot values are current at query time regardless of filters. Eligible means distinct active directory members with active access. Ending counts confirmed contracts with last valid dates from today through today + 6, including already renewed and frozen periods. Dues sum current Phase 07 invoice balances including credit, refunds and adjustments.

## Phase 10 site lifecycle

Eligible trials receive a draft with gym name and branch address. Owners review their own public plan descriptions and offers. These are promotional text and never create membership or finance records. A new publication requires gym name, headline, description, plans, address, hours and public phone. Restoring replaces the current draft. It preserves the existing live site until the owner publishes again. Enquiries stay attached to the submitted publication. Lead conversion is deferred to the authorized CRM phase.

## Phase 12 engagement

Growth and Professional trials route website enquiries into CRM once. Keep the existing phone and message on the enquiry. New → contacted → visit → converted. A lead can stay in the same open stage for another follow-up or close as lost. Converted and lost are terminal. A stage records the sales outcome only. Membership creation and billing still use the desk workflows. Saving a note closes any former follow-up and requires a future IST time and active branch staff assignment for an open stage.

Renewal email defaults off. Consent covers the current verified address only. Schedule 7 and 1 calendar days before the local end-exclusive boundary. The email shows the inclusive last valid date. Require an active linked member, active paid or credit period, current grant, branch and entitlement. Skip future confirmed renewals, frozen and cancelled access, blocked addresses and stale dates. Each contract, expiry and offset gets at most one email job. Turning off cancels queued work. Re-enabling does not revive a cancelled offset. Website contact consent never opts a person into email or marketing.

## Phase 14 · Platform reporting

MRR in INR paise sums running mandates matching the current paid plan while active and before paid_until. Divide annual amounts by 12 and round once at the aggregate. Exclude cancellation requests, ended mandates, trials, past due, review and expired access. Suspended gyms still count if recurring charges continue. Count unexpired trials and past-due statuses separately. These are run-rate estimates, distinct from settlements. Funnel counts show current stages across all platform prospects. Qualified → conversation → demo → trial → paid, with repeat contact or loss from any open stage. Paid and lost are terminal manual outcomes and confer no entitlement.

## Phase 15 · Monthly ROI

Estimate time value as hours saved multiplied by the hourly rate. Add the extra renewal count multiplied by the fee, then subtract the selected monthly price. Calculate in integer paise and round net value divided by monthly price to a whole percentage. A zero benefit yields −100%. This illustrative estimate excludes tax and incremental expenses. Avoid presenting time value as cash or assuming future renewal success.
