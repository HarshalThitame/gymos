# GymCrest · Owner motion and focus

26 December 2026 · [Offline motion study](../design/owner/Motion.html) · [Owner visual rules](OWNER_UX2.md)

Choose Try weekly chart, switch periods, then expand Daily figures. Compare with Reduce motion. The dates represent two complete Sunday–Saturday sample weeks ending 26 December. Only the weekly panel changes. The daily overview stays anchored to 26 December.

## Timing contract

|Interaction|Duration|Change|
|---|---|---|
|Button press and release|100 ms|Scale between 1 and 0.98, ease-out|
|Button border|120 ms|Ease-out, keep focus outline immediate|
|Form success or report selection|140 ms|Opacity 0.7 to 1, success text rises 3 px|
|In-page destination|160 ms|Opacity 0.82 to 1, rise 4 px|
|Weekly chart|220 ms|Scale bars vertically from the visible height with a fixed baseline|
|First paint, theme, errors, check-in, focus, data labels|0 ms|Immediate|

Use cubic-bezier(0.2, 0, 0, 1) for feedback, destination and chart effects. The reviewed recordings inform continuity and contextual labels. Keep the dashboard stationary during normal scrolling. No camera moves, pinned scenes, scroll capture or staggered entrance delays. Use native anchor scrolling and native history behavior. Keep the selected period and amounts readable from the first frame.

## Keyboard and interruption

- On section activation, focus its destination with tabindex -1 and let the next Tab reach its first control. Leave modified link clicks to the browser. For future route changes, focus the new heading after navigation and retain scroll position on back navigation.
- Keep focus on the period button. Announce the new total once. Commit all numbers, labels and table cells together. Never count currency through intermediate values.
- Focus the first invalid field. Keep success feedback in the status region. Restore focus before removing a retry trigger. Future dialogs should contain focus, close on Escape and restore the opener.
- Replace in-flight effects on the same element. Read visible bar heights before writing new targets. Never queue clicks behind animation completion. For future live reads discard stale responses and announce only the selected result.
- Respect the system Reduce motion preference on load and during use. A local toggle can further reduce motion. Cancel running effects and display final values immediately. Keep color, text, focus, selection and status feedback. Fall back to immediate changes without Web Animations support.

## Evidence and limits

Local Chromium at 320, 390, 768, 1024 and 1440 CSS pixels. Verified keyboard anchor focus and Tab, chart animation, 15 rapid switches ending on current total and first date, local and emulated system reduction with zero running animations. Form, retry, six report states and overflow checks ran in both themes. Four axe scans at 390 and 1440 found no violations in the tested success view. No physical-device frame rates, screen-reader testing, authenticated routes or production integration measured.
