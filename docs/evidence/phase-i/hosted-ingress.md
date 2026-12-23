# Protected preview check · 23 December 2026, 09:30 UTC

Vercel deployment dpl_FXrenVHW6GGouXnPtZhmUVSp9dFh reported READY with GitHub SHA 02cb112c9b1a51f93b799a4865ff0e73d30e5572 and four desk aliases. [CI](https://github.com/HarshalThitame/gymos/actions/runs/51293193844) passed for that SHA.

The operator authenticated to Vercel. The CLI created temporary automation access. A protected login page returned 200 with CSP and private no-store caching. An initial session request on each alias returned 401 on two and 404 on two. A separate two-worker run exercised POST /api/access on the same four aliases.

|Case|Observed|
|---|---|
|Origin of another desk|4 × 403|
|Session with injected tenant field|4 × 400|
|Missing gym session on mapped host|10 × 401|
|Unassigned host|10 × 404|

All 28 responses had distinct request IDs, no-store and only an error field. Session p95 over 20 requests was 280 ms from the remote workspace. This measures denial paths only. No authenticated member data or write load tested. Revocation of the CLI-created automation credential was verified in project settings. All four login paths then returned 302 to Vercel SSO. No production deployment or provider test.
