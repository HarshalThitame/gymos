# Product requirements · V1

The primary customer is an independent Indian gym replacing spreadsheets and manual renewal follow-ups. Success means the front desk can register a member, record a fee, check eligibility and find the receipt without switching systems. Track time to first paid membership, check-in failures and overdue renewals by tenant with aggregate telemetry.

| Surface | V1 outcome | Boundary |
|---|---|---|
| SaaS site | Tour, plan comparison, demo, trial and verified signup | Platform sales leads |
| Super Admin | Tenant lifecycle, subscription revenue, sales pipeline and tickets | Platform data only |
| Owner and staff | First branch, roles, branding, plans, members, CSV/XLSX exchange, renewals, freezes, dues, invoices, manual receipts, refunds, expenses, QR/manual attendance, basic reports, leads and email reminders | Permission and plan limited |
| Gym website | Generated draft, owner publish on subdomain, two animated themes, offers, plan enquiry | No online collection |
| Member PWA | Own pass, validity, QR scan, attendance history, dues and receipts | Online actions only |
| Trainer | Reserved role, denied by default | Portal starts V2 |

V1 sells monthly and annual SaaS subscriptions. Support multiple gyms per identity and branch-aware records now. Provision one operating branch per gym at launch. Pilot must demonstrate onboarding through renewal, publishing, member access, cancellation and data retrieval. See BUSINESS_MODEL.md for packaging.

## Later releases

V2 Growth adds additional branches and consolidated reports, advanced analytics, trainer portal, workout and diet plans, measurements, private progress photos, PT and commissions, classes and waitlists, inventory, referrals, campaigns, WhatsApp automation, custom domains and approved gym online payments.
V3 Intelligent adds optional AI assistant, churn scoring, forecasting, marketing studio, advanced automation, biometrics, RFID/access devices, native and white-label apps, franchise management, challenges and marketplace exploration. Reassess privacy, unit economics and demand before each expansion. No future capability sold in V1.
