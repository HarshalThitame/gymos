# Owner navigation latency · 29 December 2026

The operator confirmed Back works on Desk 2 and reported slow loading. Measured against 52c7563 using a disposable local gym and a production build. A real local Owner login and MFA session drove Chromium. Added 180 ms before each browser request to /desk/* and /api/access through Playwright routing. After opening Overview, repeated Members → Attendance → Overview three times at each width. Measured from the click command to the first rendered member row, attendance number input or dashboard metric using requestAnimationFrame polling. Playwright routing disables the browser HTTP cache.

| Width | Baseline median | Changed median | Decrease |
| --- | ---: | ---: | ---: |
| 390 px | 869 ms | 467 ms | 46% |
| 1366 px | 867 ms | 451 ms | 48% |

Raw elapsed milliseconds in click order

| Width | Revision | Observations |
| --- | --- | --- |
| 390 | Baseline | 901 866 900 880 833 884 850 849 869 |
| 390 | Changed | 517 467 464 467 465 434 450 467 468 |
| 1366 | Baseline | 864 883 897 900 849 867 867 832 867 |
| 1366 | Changed | 521 479 450 450 465 484 451 432 434 |

The route, session and data requests previously ran in sequence. The clicked Owner destination now starts its default read and a fresh session check alongside routing. API enforcement is unchanged. Only a matching request in the mounted workspace consumes the one-use response. Changing branch, session or destination discards pending work. History traversal and page hiding invalidate pending reads. Unclaimed requests expire after five seconds. No timer-driven prefetch, persistent data cache or speculative writes. The tradeoff is that abandoning a navigation can start a read that never renders.

Results describe local link navigation with simulated delay. Cold sign-in, direct reloads, history traversal latency, concurrent hosted load and actual phone timings are outside these measurements.

Production build, lint, typecheck, 408 unit tests and 46 Playwright checks passed. In a separate authenticated local run at each width, the six primary Owner screens each made one session request and one corresponding screen read. Each screen read returned HTTP 200. Back to Finance, Forward to Reports and reload passed. No staging deployment is included in this local evidence.
