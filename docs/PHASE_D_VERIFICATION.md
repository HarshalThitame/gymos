# Phase D · Trainer and fitness

22 December 2026 · working tree at 78111f4 with existing A–C changes retained. Local backend only. Hosted migration history was read through 20261221002400. No hosted write, final UI, push, deployment or Phase E.

## Business defaults for review

Use the existing pwa entitlement on Growth and Professional for the whole module, including trainer invitations. This avoids changing commercial quotas before approval. Staff removal still uses the existing desk rules. Trainer grants add only fitness.coach. A trainer who separately holds another role retains that role's rights subject to the existing MFA and branch checks. Trainer alone cannot open the directory, reports, finance or desk. No support impersonation. Use the authenticated /api/access host, session binding, enrolled-factor checks and 40-request fitness throttle. Owner and manager require MFA. Members must be linked and active. Membership payment state is independent of coaching.

## POST /api/access

Use action fitness, branch UUID and command with op. Input schema is features/fitness/schema.ts. Supply the member number as member and assignment UUID as assignment for scoped operations. Write responses contain id and, where versioned, revision. Denials are 403, invalid payloads 400, stale versions or duplicate exercise names 409 and ineligible dates or values 422.

|Operations|Policy and result|
|---|---|
|invite, accept, deskAdmin|Existing actions. Owner invites trainer without member number. Use the trainer row id from staff as trainer. Cancellation and removal use desk IDs.|
|assignment, assign, end|Owner or manager. Look up by member. Send previous equal to the current assignment UUID or null, trainer, start and end. Local dates include start and exclude end. No past start. One unrevoked assignment per member. Replacement immediately ends the old relationship even if the new one starts later. End takes member and assignment. Archive, branch move, trainer deactivation, grant removal or linking the member to the assigned trainer retires the relationship.|
|roster, history|Trainer gets current member numbers, names, dates and assignment IDs. History contains only that assignment's plans, entries, trends and visit times since assignment creation and start. No contact or payment fields.|
|exercise, library|Trainers add name and instructions to a shared branch library. Names are case insensitive. Items are immutable to preserve history. Members receive exercise details inside published workouts.|
|workout, nutrition|Assigned trainer supplies revision (0 initially), publish boolean and effective date from today through the last assignment day. Workout takes 1–30 ordered items with exercise UUID, sets and reps. Nutrition takes body. Each save creates an immutable revision per assignment and kind. To publish a draft resubmit its content against the latest revision. Publication makes the schedule visible immediately. Drafts never replace published history.|
|mine|Linked member needs no subject identifier. Returns current or scheduled assignment, own published history across assignments, entries and trends. No trainer notes or drafts.|
|log, measure|Linked member or assigned trainer. Use day within the active assignment through today and revision (0 initially). Log uses a published workout plan UUID, one-based position and actual reps per completed set, up to prescribed sets. Measure uses positive value to two decimals, weight in kg, height or waist in cm, bodyFat in %. One reading per metric or workout item per assignment per day. Only its original author can correct it. Retain revisions, mark current and compute deltas from current readings per metric.|
|note, notes|Assigned trainer only. Append body or read own notes on the current assignment. No transfer to a replacement trainer. No note fields in history, member portal, support, exports or audit payloads.|

## Architecture and limits

Migration 20261222002500_fitness adds six RLS tables. Reuse tenant_users and branch_grants for trainer identity. Use typed relational workout items and one append-only entry table with metric-specific constraints. Member row locks serialize assignment changes, revisions and corrections. This trades same-member concurrency for deterministic conflicts. The existing invite and desk functions retain their grants and use guarded allowlist replacements. Application roles cannot select the new tables or execute private helpers. Audit writes and private note reads by actor and target only.

History and roster return full lists. Paging and dashboard contracts remain in G. No photos, PT billing, commissions, automated advice or wearables. Review entitlement, retention and correction rules before launch. Rehearse on a disposable database before hosted application. Roll back a failed transaction in full. After committed writes preserve history and use a forward migration.

## Verification record

- Supabase read-only migration listing matched all 24 prior version/name pairs. Main local stack stayed at 02100. Replayed 00100–02400 against an empty disposable PostgreSQL database using Auth schema only. Nine SQL suites passed before D.
- Applied 02500 on that baseline and replayed the complete chain on another empty database after tightening attendance dates and member linkage. Nine SQL suites passed, including grants, 67 RLS tables, two gyms × two branches and multi-role revocation. test_fitness.py passed restricted SQL checks including two concurrent writers with one winner, denied cross-member access, immutable corrections, trend delta, reassignment, expiry, archive, subscription loss and staff re-invite. test_core.py and test_core_branches.py passed.
- Corepack pnpm lint, typecheck, test (220 tests across 19 files), build and test:e2e --workers=2 (28 desktop/mobile) passed. Browser coverage is for existing screens.
- Second isolated Supabase project on 56321–56324 with a local Next server on 3448. Temporary harness copies redirected ports and container names. test_auth.py passed including 67 foreign-branch HTTP denials, trainer invite and accept, published nutrition, two linked members, private notes, end, finance denial and previous journeys. Zero fixture tenants remained. This HTTP run used the first 02500 build. The later two SQL boundary refinements were verified on fresh PostgreSQL, without rerunning the browser harness.

## Hosted follow-up · 22 December 2026

User authorized the pending migration. Applied 02500 fitness with the grants assertions on rvgwcajtzkzjhgdzggum. Aligned the generated fitness history version 20261221214304 to 20261222002500. All 25 names and versions matched the checkout before starting E. All 67 gymos tables have RLS. Counts before and after remained two tenants, one member, zero gym invoices and zero gym payments. No application deployment.
