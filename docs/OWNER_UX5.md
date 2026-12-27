# GymCrest · UX-5 owner prototype

Open [Owner.html](../design/owner/Owner.html) locally in a browser with JavaScript. The file contains its font, crest, icons, styles and sample records. It makes no API calls. Reload to discard changes. The simulated date is 26 December 2026.

- Baner has 600 records. Kothrud has 400. Branch changes clear search, sorting and pagination and reset the chart to the latest seven days.
- Compare periods and expand Daily figures. Daily collections, renewals and previous visit counts are fixtures. Eligible, expiry, balances and today's attendance are computed from members.
- Review renewals and View dues open filtered lists. Attendance and Finance are member-list shortcuts. Choose Awaiting check-in, open a name and check in. Return to Overview to see attendance change. Expired and previously checked-in members cannot check in.
- Search by name or ID. Sort by name, ID, expiry or highest balance. Only 25 rows render per page. Sample data is all in memory. No real account isolation, billing, or server pagination is implied.

Local headless Chromium tested both themes at widths 320, 390, 768, 1024 and 1440. Tested chart totals, routes, empty search and reset, branch switches, page navigation, single check-in, blocked duplicates and expired membership, and reduced motion. Traversed all 40 pages with 1,000 unique IDs in their expected branch. Nine automated axe scans reported no violations across overview and members at 390/1440 in both themes plus one member dialog. No physical phone, screen reader or refresh-rate benchmark. UX-6 remains separate.
