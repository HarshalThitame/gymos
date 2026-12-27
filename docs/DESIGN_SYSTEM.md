# Experience foundations

## Shared primitives

Tailwind semantic tokens and shadcn/ui variants. Proposed light canvas #F6F8FA, surface #FFFFFF, ink #121923, action #115E59. Dark canvas #10151D, surface #19222D, ink #F4F7FA, action #5EEAD4 with dark text. Validate every combination including owner colors against WCAG 2.2 AA targets. Use labels and icons alongside status colors. Use local licensed sans with Devanagari fallback, tabular numerals, 16px body, 14px dense labels, fluid display type, 4px spacing unit and 12px card radius.

Design from 360px, test down to 320px. Collapse sidebar into drawer and convert dense rows to labeled cards with persistent primary action. Target 44px controls, visible focus, skip links, semantic forms, inline errors and focus restoration. Every module needs skeleton, empty with next step, success, retry, forbidden and offline states. Prevent duplicate submits and announce committed results.

## Surface direction

- Marketing opens with “Run Your Gym. Grow Your Business.” and “The all-in-one operating system built for modern fitness businesses.” Reveal an interactive synthetic dashboard, kinetic heading, feature bento, guided tour, template previews, before/after, assumption-visible ROI calculator, monthly/yearly toggle, verified stories only, demo, trial, FAQ, contact and legal links.
- Desk overview prioritizes collections, members, check-ins and renewals with period labels, branch filters, performance chart with table alternative and actionable upcoming renewals. Reception sees operational shortcuts instead of revenue. Admin separates SaaS metrics and support. Follow ROUTES.md navigation.
- Generate Performance with bold condensed headings and athletic photography, Luxury with editorial whitespace and restrained motion. Shared typed sections expose logo, palette, video poster and playback, gallery, trainer cards, plans, offers, hours, address and contact. Provide accessible fallback colors. Studio and Power follow launch in V2.
- Member home puts validity, scan and latest receipt within thumb reach. Offer manual desk fallback on camera denial. Trainer V2 opens assigned roster only.

Use Motion for short button feedback, sidebar, page fades and chart changes. Lazy-load GSAP for marketing hero and scroll storytelling. No scroll traps. Reduced motion displays final content immediately. Avoid autoplay on data-saving mobile connections. Reserve media dimensions and keep operations usable during transitions.

## Phase 02 implementation

The root is a synthetic workspace for visual review. Use the sidebar toggle to inspect the compact rail, or the menu at widths up to 980px. The theme button changes the current preview only. Components demonstrates six feedback states. Members demonstrates search, empty results and a temporary form. Attendance illustrates mobile cards. Finance switches periods and exposes chart data in a table.

The source of truth for implemented colors and breakpoints is app/globals.css. The shared shell uses a navy rail, teal actions, 14px panel radii, local Inter Variable and system Devanagari fallback. Keyboard access uses a skip link, visible focus and native modal dialogs. Reuse components/ui/primitives.tsx for Button, Field, Modal, Feedback, Reveal and DataTable. Motion handles content entry, CSS handles control transitions. No GSAP bundle until marketing work. Owner-defined palettes still require contrast checks.

Preview navigation and names live in memory. No routes, permissions, financial calculations, persistent records or exports are implied by the examples. Replace fixtures with authorized projections in the respective phases.

## Phase 10 themes

Performance uses dark surfaces, uppercase italic display text and a short entry movement. Luxury uses ivory, serif display text, an arched cover and a soft fade. Both support Classic and Ocean palettes and respect reduced motion. The live hero uses the cover image. The gallery supports one additional photo and optional click-to-load video. The desk preview shares rendering and omits public navigation and enquiry submission.

## SA-2 · GYMOS Hybrid

Concept D is the approved visual reference. [Management tokens](../components/management/management.css) apply to the management workspace. The [component inventory and visual review](SA2.md) cover desktop, tablet and phone. Preserve existing desk styles outside this scope.

Use named color roles for foreground and background together, including action text, low-emphasis labels, positive, warning and critical badges. Keep tabular Inter Variable numerals. Use the shared 13 px panel and 8 px control radii and 18 px Lucide icon size. The desktop navigation uses a 228 px rail, 202 px at small laptop sizes and 72 px collapsed. Use the drawer at widths through 1000 px and the bottom navigation through 700 px. The local appearance cookie lasts up to a year and has no access authority.

## SA-3 · Overview

Use the shared management cards, attention strip, role navigation, disclosure and native dialog. The line and area chart uses the action token and dashed grid. A native slider exposes daily values, with the complete table available separately. Compare [Concept D and local captures](evidence/sa3/index.html). The two-column chart and summary grid stacks at 960 px. Small tables keep headers and aligned numeric columns, scoped to Overview. Mobile Sales remains in More and Quick actions.

## SA-4 · Gym Directory

[Authenticated gallery](evidence/sa4/index.html). Use management cards, filters, native disclosures and dialogs. Row actions prioritize View details. Access changes require confirmation. The six-column table becomes a two-column card grid at 905 px of content width and a single column at 680 px. Phone navigation stays in the shared dock and drawer.

## SA-5 · Plans and pricing

The [local gallery](evidence/sa5/index.html) covers the subscription list, tier cards, detail drawer, edit fields and review dialog. Monthly and annual amounts are explicitly labeled. Prior and proposed values are paired before publication. The existing management shell and theme controls remain shared.

## SA-6 · Sales

Global stage totals double as filter buttons. The queue uses Concept D panels, paired badge tones and explicit IST labels. Activity and trial forms expand inline. Filters wrap on narrow screens. The shared navigation, theme and tokens are unchanged.

## SA-7 · Support

The ticket status group uses native pressed buttons and wraps at phone widths. Thread headers identify the gym, state and most recent change in IST. Messages label both authors and distinguish staff replies with the shared tint. Confirmation names the gym and subject. Closed conversations retain readable history without mutation controls.

## SA-8 · Monitoring

Use shared metric cards and status badges for queue and allocation data, explicit IST times, native audit disclosures and the profile detail drawer. [Review gallery](../design/sa8/index.html).

## SA-9 · History and search

Use native date controls labeled IST and explicit Apply and Reset buttons. Status filters and ticket search combine. Full history replaces the compact preview while open. Older and Newer preserve the current record and return focus to the history toggle. [Review gallery](../design/sa9/index.html).

## GymCrest identity
Use GYMCREST and the shared gold shield in components/crest.tsx. The simplified shield omits the hanging ornament for small sizes. Tenant logos remain independent.

## Owner workspace · UX-2
[Today design system](OWNER_UX2.md) defines owner-specific tokens and component behavior. Keep the Super Admin theme isolated.

### 26 December 2026 · UX-3
[Owner motion and focus](OWNER_UX3.md) and [offline study](../design/owner/Motion.html) ready for review. Keyboard, interruption and reduced motion checks passed at five widths. Device benchmarks pending. UX-4 rendering and data planning awaits approval.
