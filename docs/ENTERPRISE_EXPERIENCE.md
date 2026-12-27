# GYMOS Enterprise Experience Foundation

25 December 2026 · staging-app · working tree over 812b59b
Current state — roadmap agreed for discussion. UX-0 research and implementation have not started. [SA-10](SA10.md) remains local review GO and production NO-GO.

## Product decisions

Keep Super Admin and its Concept D UI unchanged. From Gym Owner onward, aim for a distinct premium enterprise experience with fluid scrolling, purposeful motion and role-specific layouts. Protect existing workflows, backend permissions and shared components. Scope new visual tokens to avoid changing Super Admin.

Operational screens for owners, managers, receptionists and trainers should keep common actions immediately usable. Use restrained feedback, animated charts, navigation transitions and scroll-linked context where helpful. Member progress, onboarding and marketing can use richer storytelling and gestures. Support keyboard, touch, both themes, reduced motion and low-end devices. Avoid blocking input or hiding data behind entrance animations.

## Multi-session roadmap

|Stage|Deliverable for review|
|---|---|
|UX-0|Study real references, current stack and device constraints. Record original design principles, baseline measurements and benchmark scenarios.|
|UX-1|Compare three original directions on the same owner dashboard data, desktop and phone, light and dark. Choose one with the user.|
|UX-2|Document typography, spacing, color, elevation, navigation, charts, tables, forms and loading, empty, error and success states.|
|UX-3|Define transitions, durations, easing, focus behavior, scroll effects, reduced motion and interruption rules.|
|UX-4|Plan rendering, data freshness, prefetch, virtualization and measurement. Verify costs before adding dependencies.|
|UX-5|Build an isolated interactive dashboard prototype with representative synthetic data and a dense list.|
|UX-6|Benchmark scrolling, interactions, responsive layouts and accessibility. Record device, refresh rate, browser, traces, bottlenecks and outstanding gaps.|
|GO-0|Audit existing owner UI, APIs, DB, permissions and missing workflows. Produce a requirement matrix and phased implementation plan.|
|GO-1 onward|Implement approved owner phases, then separately approved roles. Preserve evidence and handoffs.|

Candidate techniques include native scrolling, compositor-friendly transforms and opacity, CSS scroll timelines where supported, Motion, selective GSAP, server components, route prefetching and list virtualization. Evaluate caching and workers against actual bottlenecks. No new library selected.

## Provisional targets

Aim for stable frame pacing near the device refresh rate. Validate 200+ FPS on suitable hardware with a 240 Hz display (4.17 ms per refresh). Check 60 and 120 Hz separately. Record dropped frames and frame-time distributions during repeated scroll, filter and navigation runs. Emulation alone cannot prove physical display performance.

Proposed goals from discussion include under 1% dropped frames, cached navigation under 150 ms, LCP under 2 s, INP under 150 ms, CLS under 0.05 and Lighthouse performance and accessibility scores of 95+. Separate lab observations from field metrics. These are unverified goals. Keep manual keyboard and accessibility checks alongside scores.

## Session handoff

Read AGENTS.md, PLANS.md, this document and docs/UI_HANDOFF.md. Check live branch, HEAD and dirty changes. Preserve all local work. Continue only the approved stage. No migration, push, deployment or new role without approval. Razorpay and Supabase Free limitations remain deferred.

At each handoff append date, stage, decisions, changed paths, evidence, open issues and next authorized step here. Update PLANS.md with the current checkpoint. Distinguish proposals from approved decisions.

- 25 December 2026 — Planning only. Next discussion concerns what an owner needs to see and do in the first few seconds, primary device, visual density and motion intensity. No visual concept chosen. No implementation authorized yet.

- 25 December 2026 — User selected Custom Hybrid with an original GYMOS identity balancing luxury, futuristic technology, enterprise clarity and fitness energy. References guide motion and composition only. The website should be entirely gym-related.
- Reference review in upload order. 7b81eaea (24 fps) follows a continuous process through successive scenes. 94d6fb02 (60 fps) moves from a wide establishing shot into a space with contextual callouts. 33bcff91 (30 fps) uses horizontal panels, alternating themes and a typographic pause. These recordings do not demonstrate 200+ fps.
- Discussion proposal only — follow a gym from opening through check-in, training and owner insights. Confirm the primary audience and action before choosing the narrative. No implementation started.

## Approved scope · Option D

25 December 2026 — Apply the Custom Hybrid identity across the GYMOS marketing site, individual gyms’ public websites, owner and staff dashboards, and member experience. Scale motion to each task. Preserve the approved Super Admin UI.

Proposed applications for discussion include cinematic scroll storytelling on the marketing site, gym-specific imagery and tour interactions on public gym sites, quick feedback and chart transitions in dashboards, and progress animation for members. Keep check-in and other frequent actions immediately available. No particular scene, visual palette or technology has been selected. Next discussion concerns visual direction. Implementation has not started.

## Approved visual identity · Option E

25 December 2026 — Adaptive Custom Identity complements Option D. Use a distinctive GYMOS signature colour, light and dark themes, gym-specific brand colours and dynamic lighting in cinematic sections. Maintain a consistent enterprise design system and preserve Super Admin. The scope of gym-specific colour overrides remains open. No implementation started.

## Selected dark palette · Option A

25 December 2026 — [Pure Black preview](../design/palette-preview/black.html), option A. Electric Lime #C1FA42 is the GYMOS signature accent on Pure Black #000000 with #070707 cards and white text. This selection complements the adaptive identity. Gym branding overrides remain open. Preserve Super Admin. Design decision only.

## Accepted light theme preview

25 December 2026 — [Light and dark comparison](../design/palette-preview/Compare.png). White cards, black text and Electric Lime highlights. Darker green for chart contrast. Dark as default remains a recommendation. No implementation authorized.

## Logo and typography review
[Three vector concepts](../design/identity/index.html) with [type notes](../design/identity/README.txt). A Drive, B Barbell and C Apex are proposals awaiting selection. Production UI unchanged.

### 26 December 2026 · GymCrest owner concept review
Local visual study on staging-app over 812b59b. [Review A/B/C](../design/owner/GymCrest.html). Uses synthetic values matching Summary in features/analytics/desk.tsx. A prioritizes today's receipts and visits, B puts collections follow-up and expiry first, C emphasizes the weekly trend. Compare time to find today's net, next-week expiries and peak day. Static navigation represents possible destinations. Layout and theme controls work. The reference recordings inform continuity, contextual labels and alternating contrast. Keep operational data visible immediately, with optional hover feedback and reduced motion.

Standalone file 78,990 bytes. Headless Chromium with reduced motion, 320/390/768/1024/1440 CSS pixels × three layouts × two themes, 30 checks without horizontal overflow. At 1440px page heights including review controls were 864/978/903px. No real-device timing, live data, accessibility certification or production changes. UX-0 device benchmarks remain open. Next discuss layout and primary device before proceeding.

### 26 December 2026 · Owner layout approved
Option A (Today) selected. [Selected preview](../design/owner/Today.html). Keep daily metrics first, weekly trend and follow-up visible, with follow-up before trend on phones. Primary device unspecified. UX-2 design system next. No production change.

### 26 December 2026 · UX-2
[Owner design system](OWNER_UX2.md) and [offline examples](../design/owner/System.html) ready for review. Five widths in both themes and four automated accessibility scans passed. No production edits. Hardware benchmarks pending. Next approval covers UX-3 motion and focus rules.

### 26 December 2026 · UX-3
[Owner motion and focus](OWNER_UX3.md) and [offline study](../design/owner/Motion.html) ready for review. Keyboard, interruption and reduced motion checks passed at five widths. Device benchmarks pending. UX-4 rendering and data planning awaits approval.

### 26 December 2026 · UX-4
[Owner rendering and data plan](OWNER_UX4.md) ready. Existing local build measured at 349,560 gzip bytes across 13 desk JS chunks. No runtime benchmarks or production changes. UX-5 isolated synthetic prototype awaits approval.

### 26 December 2026 · UX-5
[Isolated owner prototype](../design/owner/Owner.html) ready. [Review steps and results](OWNER_UX5.md). All 1,000 synthetic members checked across 40 pages. Production untouched. UX-6 benchmarks await approval.

### 26 December 2026 · UX-6
[Owner lab results](OWNER_UX6.md) ready. 40 completed loads and 60 automated accessibility scans. Paint reporting retries, initial chart reflow and physical-device gaps documented. GO-0 owner audit awaits approval.

### 26 December 2026 · GO-0
[Owner audit and proposed delivery order](GO0.md) ready for review. Local owner reads on 13 routes, 375 unit tests, six rollback SQL suites and ten fixture scripts passed. Outstanding browser write, mixed-grant and migration-history checks remain. GO-1 branch context and navigation await approval.

### 26 December 2026 · GO-1
[Owner shell and branch verification](GO1.md) ready for local review. Mixed roles, removed grants, restricted subscription export, logout, full local Auth, 379 unit and 28 browser tests passed. No deployment. GO-2 awaits approval.
