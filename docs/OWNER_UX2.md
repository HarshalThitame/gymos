# GymCrest · Owner design system

26 December 2026 · UX-2 · [Offline reference](../design/owner/System.html)

Use this guide for the owner workspace only. The approved Today concept sets the hierarchy. The examples contain synthetic data and no server actions. Keep Super Admin styles and tenant permissions independent.

## Visual roles

|Role|Dark|Light|
|---|---|---|
|Canvas / panel|#000000 / #070707|#F4F5F2 / #FFFFFF|
|Primary / secondary text|#FFFFFF / #AAAAAA|#131412 / #585B54|
|Dividers / input edges|#262626 / #898989|#DEDFD9 / #777777|
|Primary fill / ink|#C1FA42 / #101608|#C1FA42 / #101608|
|Links, focus, current bar|#C1FA42|#426500|
|Previous bars|#64724F|#708454|
|Error text|#FF9999|#A51B2A|

Keep the crest gold (#CB963E) and pair it with the wordmark. Reserve lime for net collections and primary actions. Default the preview to dark. Use words for status and show the affected field or record. Keep meaningful text at 4.5:1 contrast and controls at 3:1. Recheck custom tenant colors before use.

## Layout and type

- Use local Inter with system and Devanagari fallbacks. Georgia bold is reserved for the wordmark. Use 28–42 px page headings, 17 px section titles, 24–42 px tabular metrics, 16 px inputs, 14 px body and 12–13 px labels. Allow wrapping and browser zoom.
- Center content at 1280 px maximum with 5% side gutters. Use a 4 px spacing scale, 16 px grid gaps and 24 px card padding. At 1000 px and below use 10 px gaps and 16 px padding. At 760 px and below use 4% gutters and 12 px metric padding.
- Use flat panels with 20 px corners, 1 px dividers and no shadow. Use 12 px control corners. Reserve shadows for overlays. Keep focus outlines visible with 3 px stroke and offset.
- Show four metrics across on desktop, two per row on phones. Keep the branch and local date above them. Put follow-up beside the weekly chart and before it on phones.

## Component behavior

- Navigation uses labeled links with current-page indication. Only show authorized destinations. At narrow widths preserve the current branch, expose secondary destinations in a labeled drawer and return focus to its trigger on close. The reference uses in-page links for inspecting examples.
- Keep buttons at least 44 px tall with a visible keyboard focus ring. Use a filled primary and outlined secondary. During submission prevent a second request, keep the label visible and announce the outcome.
- Show net receipts less refunds in INR with Indian digit grouping. Label daily values separately from current balances. Plot seven branch-local days with a zero baseline, include negative values below zero and mark missing days unavailable. Supply exact amounts in a disclosure table. Never make hover the only way to read values.
- Use semantic header cells and right-align amounts. Preserve member, expiry and balance in compact tables. For denser records use labeled cards and keep the main action reachable. Avoid hiding unpaid amounts behind truncation.
- Give inputs persistent labels and inline errors associated via aria-describedby. On failure preserve input and focus the first invalid field. Announce results through a status region. The name example only previews text locally.

## Recovery

|State|Presentation and next action|
|---|---|
|Loading|Reserve the result area and announce what is loading. Keep navigation available.|
|Empty|Explain the period and offer a wider range. Keep missing data distinct from zero.|
|Error|Retain filters and allow retry of the failed read.|
|Success|Confirm the result after a verified response.|
|Offline|Mark stale data, give reconnect guidance and retry reads on request.|
|Permission denied|Hide protected data and explain whom to contact.|

## Verification boundary

Chromium exercised 320, 390, 768, 1024 and 1440 CSS px in both themes. Checked horizontal overflow across six states, empty and valid form submissions, reset, retry example and seven daily rows. Axe reported zero violations on the success view with the daily table collapsed at 390 and 1440 px in both themes. These are automated sample checks. Physical device performance, assistive technology, full dashboard integration and live permissions remain unverified.
