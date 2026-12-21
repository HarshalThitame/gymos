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
