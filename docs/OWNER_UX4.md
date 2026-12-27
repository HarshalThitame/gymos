# GymCrest · Owner rendering and data plan

26 December 2026 · UX-4 · Option A · [Visual system](OWNER_UX2.md) · [Motion](OWNER_UX3.md)

Planning only. Keep Super Admin unchanged. UX-5 should use synthetic fixtures in isolation. Live owner integration requires the later role and permission audit.

## What exists

- app/desk/page.tsx resolves the host. components/ui/desk-shell.tsx posts session to /api/access after mounting, filters grants by directory and reports, and mounts a workspace keyed by branch. A failed session read currently risks looking like forbidden access.
- features/analytics/desk.tsx posts reports after branch selection. Both reads use no-store. The report effect aborts obsolete requests. Refresh clears the result. Overview and full Reports share a client module with top-level Recharts imports. Overview renders totals without the full chart.
- server/access.ts handles reports and dashboard separately. Keep the reports contract for these metrics. Preserve verified host, user, MFA, throttling, scoped transaction and private no-store response. The database checks directory and report permissions in supabase/migrations/20261221001000_reports.sql.
- features/members/directory.tsx uses a cursor stack and ignores stale results. server/members.ts reads 26 rows to return 25 plus the next cursor. Export has its own limits.

### Local build snapshot

Existing build yDFwimkNNyTs3LWGfvLy2 over HEAD 812b59b with local edits. The union of rootMainFiles from .next/server/app/desk/page/build-manifest.json and the desk page entryJSFiles in page_client-reference-manifest.js contains 13 unique JS chunks, 1,159,358 bytes raw and 349,560 bytes summed after individual Node gzipSync calls. One 414,131-byte raw chunk contains Recharts identifiers. Its size includes other code. These are artifact sizes, not measured network transfers or guaranteed savings. Repeat on the same clean build configuration and compare actual browser requests, parse time and JS coverage before attributing any improvement.

## Rendering decisions

1. Render the stable shell and reserved card geometry first. Private numbers start unavailable. Display the six metrics from one authorized response, with daily numbers distinct from point-in-time balances. Keep chart and table derived from the same days. Expose missing values explicitly.
2. Start with the existing two-step grant then report flow. Record grant and report latency separately. If this sequence dominates time to usable data, compare a request-scoped server initial read reusing the same authorization service. Require equivalent grants, rate limits, host checks, errors and no duplicate hydration fetch. Do not add a new API in this phase.
3. Use simple bars for seven values, with a zero baseline, negative refunds and an exact-value table. Test separating the full report chart module from Overview. Load it only on demand with reserved height. Keep rendering and keyboard actions independent of animations.
4. Use existing primitives. No caching, animation or virtualization package added. Require comparative compressed JS size, long tasks, accessibility, maintenance and low-end device results before introducing a dependency.

## Freshness and request rules

|Event|Proposed behavior|
|---|---|
|First open or branch change|Clear private values before switching context. Resolve current grants, then request the selected authorized branch. Never reuse another branch’s in-flight response.|
|Period selection|Use **Last 7 days** ending on branch-local today, and **Previous 7 days** ending seven days earlier. Show exact dates. The UX-3 calendar-week sample happens to end on Saturday. Keep Today cards bound to the current snapshot even when browsing history.|
|Repeat selection|Coalesce identical reads within the mounted view. Abort superseded requests and reject late completions by request generation. Keep the selected period, total, table and bars consistent.|
|Refresh or confirmed write|Invalidate affected views after receipts, refunds, attendance, membership or eligibility changes. Refresh the visible current snapshot once and historical ranges only when affected. Never retry a write automatically.|
|Return to foreground|Proposed initial threshold of 60 seconds since last successful read. Revalidate older visible data once, also on branch date rollover irrespective of age. No background polling. Offer manual refresh and show last successful update.|
|Offline or failed read|Show an unavailable state and explicit retry. On 429 suppress repeated requests and respect supplied retry timing. Distinguish network failure from denied access.|
|Logout, expired session, denied access or changed grants|Discard results, invalidate pending generations and clear protected content immediately. Recheck access on restored pages before showing private data.|

Keep private data in the active view only. Scope in-flight identities by host, tenant, session generation, branch, action and normalized dates or filter/cursor. Never put tokens or member details in logs, analytics, persistent storage, service worker caches or shared HTML. Use branch calendar dates from the report, integer paise and Indian currency formatting. A historical range never changes current dues or eligible counts.

## Prefetch and dense lists

- Permit static assets and measured route-code warming on explicit intent. Check the network trace for automatic route prefetch. Disable speculative requests that trigger private work. Skip optional warming on data saver or constrained devices. Never preload another branch, exports, report periods or mutation endpoints.
- Keep 25-row cursor pages. Reset cursor on branch/filter change. Preserve keyboard focus on paging and announce result count. Ignore obsolete pages. Do not fetch the entire directory for filtering.
- UX-5 fixture proposal: 1,000 synthetic records, including long names and zero balances, with only one page mounted. Compare a 250-row local stress view only if needed. Consider windowing only if profiling demonstrates rendering stalls after pagination. Require stable keys, keyboard traversal, restored focus, row counts and a paged fallback.

## Measurement and acceptance

Use local builds and synthetic data. Capture build ID, browser, device, refresh rate, viewport, theme, motion, network and CPU settings. Record at least five cold and five warm runs per scenario, publish median and range, and separate simulated API delay from rendering. Use only aggregate marks for navigation start, grants ready, report ready and first painted metrics. Report request count, transferred JS, long tasks, layout shifts, click-to-next-paint and dropped frames. Lab interaction timings are proxies for field INP.

|Scenario|Pass or investigate|
|---|---|
|Cold overview and warm return|No duplicate reads, no card jumps. Compare first usable figures separately from shell LCP.|
|15 rapid period changes with out-of-order replies|Only the last selection commits. Today remains current. Test a midweek date, midnight rollover and negative net.|
|Branch A to B during a slow read, session loss and history restore|Zero old-branch flashes or unauthorized requests. Any leak blocks progression.|
|Offline, 403, 429 and failed session read|Correct recovery message, no retry loop or write replay.|
|Filter, page, scroll and keyboard navigation|Bounded DOM, no lost focus, no horizontal overflow at 320–1440 px. Repeat in both themes with reduced motion.|
|Bundle comparison|Compare the same routes before and after splitting. Investigate any initial JS increase or delayed first input.|

Use the [roadmap targets](ENTERPRISE_EXPERIENCE.md) as provisional goals: LCP below 2 s, INP below 150 ms, CLS below 0.05, cached navigation below 150 ms, dropped frames below 1%, Lighthouse performance and accessibility at least 95. Check 60/120/240 Hz hardware separately in UX-6. This plan establishes no runtime or physical refresh-rate result.
