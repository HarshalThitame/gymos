# Phase 17 · Synthetic pilot · 21 December 2026

**Simulation passed. Real-data onboarding and commercial launch remain on hold.** No gyms were contacted, no actual staff were trained and no customer feedback or consent was recorded.

| Trial | Imported | Receipts | Net | Dues | Closed visits | Support |
|---|---:|---:|---:|---:|---:|---|
| Starter | 2 | 2 | ₹500 | ₹0 | 1 | Closed |
| Growth | 3 | 2 | ₹1,000 | ₹0 | 2 | Closed |
| Professional | 4 | 2 | ₹1,500 | ₹0 | 3 | Closed |

The [database rehearsal](simulation.txt) used a disposable network-disabled PostgreSQL instance, minimal synthetic Auth tables, all 18 migrations and the restricted runtime. It activated each trial, reused local member numbers across gyms, rejected duplicate imports and foreign branch reports, and reconciled the day against known inputs. Each invoice was paid in two equal synthetic cash and UPI postings. Replaying each request returned the original result. Entry was denied on partial payment. Six accepted visits were closed. Each owner received and closed a platform support reply. The transaction rolled back and verified zero retained gyms.

Separate checks used the compiled local app for owner signup, MFA recovery, import, attendance, staff scope, operator support and responsive accessibility. The initial CSV fixtures used digits in member names. Corrected the fixtures and tested each with the real importer. A post-rollback assertion initially lost its transaction-local search path. Qualified the table and reran successfully. The [staff exercise and tracking templates](../../pilot/README.md) are available for supervised practice.

**Next decision:** keep [Phase 16 holds](../phase-16/review.md) open. Successful Phase 13 recurring debit evidence remains pending. Before any field pilot, obtain operational and policy clearance, verify hosted recovery and monitoring, and document consent for 3–5 participants. Collect owner sign-off, daily reconciliations, support outcomes and feedback before considering Phase 18.
