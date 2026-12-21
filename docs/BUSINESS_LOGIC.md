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
