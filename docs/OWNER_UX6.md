# GymCrest owner benchmark · 26 December 2026

Scope: [UX-5 standalone prototype](../design/owner/Owner.html), synthetic members and in-memory interactions. No changes to the application, authentication, data services, Super Admin or deployment.

## Lighthouse

One local simulation per profile using Lighthouse 13.9.1, Chrome 152 headless, loopback Python static server without compression. [Mobile evidence](../design/owner/ux6/mobile.json) and [desktop evidence](../design/owner/ux6/desktop.json).

|Profile|Performance|Accessibility|LCP|Total blocking|CLS|
|---|---:|---:|---:|---:|---:|
|Mobile|100|100|1,218 ms|62.5 ms|0|
|Desktop|100|100|282 ms|0 ms|0.0038|

Both samples meet the provisional scores, LCP and CLS targets. The file embeds its font and contains no remote API calls. The simulated mobile profile and a resized desktop window cannot establish phone performance.

## Repeated lab runs

Intel Core i5-8265U, Linux, Chrome 152.0.7977.82 headed, eDP-1 display configured at 1920×1080 and 59.96 Hz. Desktop viewport 1440×850 and narrow viewport 390×844. Native CPU speed, loopback network, dark theme. Fresh context per pair, followed by same-context return from a blank page. Only the public synthetic HTML uses a 60 s private test cache. Zero warm transfer bytes verified separately. No browser startup time included.

Each completed warm run records six alternating Overview/Members transitions, six filters, and 120 requestAnimationFrame intervals during scripted scrolling down and up a 25-member page. Timing samples cover activation through the next frame after observing a destination, or two callbacks for filters. They are lab proxies. Event Timing captures qualifying interactions over its reporting threshold. The DOM-ready mark checks the expected sample total. It does not measure when pixels became visible.

Five completed cold/warm pairs per row. LCP shows median (range), navigation and filters show median / p95, all in ms.

|Chrome flags and width|Cold LCP|Warm LCP|Navigation|Filter|
|---|---|---|---|---|
|Default GPU setting 1440|184 (164–324)|76 (64–80)|33.4 / 33.6|33.3 / 33.5|
|Default GPU setting 390|200 (152–348)|68 (52–88)|33.4 / 33.5|33.2 / 33.5|
|GPU disabled 1440|156 (148–188)|68 (56–88)|33.4 / 34.2|33.3 / 33.6|
|GPU disabled 390|132 (124–152)|52 (48–56)|33.4 / 33.6|33.3 / 34.1|

Chrome background throttling was disabled. Several initial or default-GPU attempts timed out waiting for an LCP entry. Incomplete pairs were discarded and retried in fresh browser sessions. This makes the table conditional on successful paint reporting. The GPU flag does not prove hardware acceleration. [Default GPU samples](../design/owner/ux6/default-gpu.json) · [GPU disabled samples](../design/owner/ux6/measurements.json).

All four sets had 16.7 ms median and 16.8 ms p95 callback spacing. Across 2,400 intervals none exceeded 1.5 nominal refresh periods. This estimates callback pacing only. Physical dropped frames, touch scrolling, 120/240 Hz and 200+ FPS remain unverified. Maximum qualifying interaction duration in the samples was 80 ms. The navigation proxy met 150 ms. Field INP is unknown.

## Accessibility and behavior

[60 automated scans](../design/owner/ux6/checks.json) returned no axe violations. Covered Overview, Members and the member dialog at 320, 390, 768, 1024 and 1440 px in dark and light with normal and reduced motion. Checked document overflow, Enter, Tab to search, Escape and focus restoration, paging focus and suppressed period animation. Screen-reader testing and physical phone use remain open.

## Findings for integration

1. Every completed cold run recorded a long task (59–137 ms). Lighthouse located forced layout at Owner.html line 234 in week(), about 55–58 ms. The first render reads previous bar geometry even when animation is disabled. Skip those reads on initial and reduced-motion renders, batch reads before writes on period changes, then repeat the benchmark. UX-6 leaves the measured prototype intact.
2. The uncompressed static server and embedded Inter font affect Lighthouse transfer and unused CSS findings. Separate reusable assets and verify compression for a hosted build. Preserve the offline preview.
3. Live session, permissions, slow or reordered responses, refunds, midnight rollover, throttling and offline recovery require the authorized application path. This study cannot certify production readiness.

## Reproduction

From design/owner/ux6 run node measure.mjs --default-gpu and node measure.mjs with a visible Chrome display. Use --resume with --default-gpu only for an interrupted batch of the same build and browser. Run node summarize.mjs default-gpu.json and node summarize.mjs for min, median, p95 and max. Run node check.mjs for the keyboard and accessibility matrix. These scripts overwrite local evidence. For Lighthouse serve the owner folder on loopback, audit Owner.html with only performance and accessibility, first mobile defaults then the desktop preset. Screens and traces contain synthetic data only.
