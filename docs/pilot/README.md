# GYMOS pilot · Staff rehearsal

Use synthetic records in an isolated training environment only. Keep calls, email delivery, payment collection and other outbound services off. The example phone numbers are placeholders. Do not call or message them. The [Phase 16 hold](../evidence/phase-16/review.md) remains open.

## Owner exercise

1. Use a separate disposable gym for each tier. Verify email, enrol an authenticator, save the profile and activate the selected trial. Verify the gym name, branch and entitlement before entering data.
2. Open Members → Import → Preview file. Select just one training CSV below. Check headings, active row count, member numbers and warnings. Confirm once. Re-preview the same file and check that duplicate member numbers are flagged. Stop if the displayed gym or count is wrong.
3. Create a one-month membership plan at the fee shown below. Start the membership for M1 and issue one invoice. Use the same M1 number in each gym to test isolation.
4. Invite reception using only a controlled local test identity. Confirm that reception can record attendance and cannot export the directory. Keep owner and platform credentials separate.

| File | Active rows | M1 fee | Cash | UPI | Visits |
|---|---:|---:|---:|---:|---:|
| [Starter](starter.csv) | 2 | ₹500 | ₹250 | ₹250 | 1 |
| [Growth](growth.csv) | 3 | ₹1,000 | ₹500 | ₹500 | 2 |
| [Professional](professional.csv) | 4 | ₹1,500 | ₹750 | ₹750 | 3 |

## Reception exercise

Record half the invoice as a simulated cash receipt. Confirm the outstanding balance and check that entry is refused while the membership is pending. Record the remainder using a distinct simulated UPI reference. Do not transfer money. Verify a zero balance and active membership. Check M1 in and out for each visit. Count each accepted visit once. If the screen times out, check the receipt history and open visits before trying again.

## Daily close and support

Copy [daily-close.csv](daily-close.csv) into a private training workspace. Use one row per gym and local business date. Enter money in integer paise. Compare independent source totals against Reports for that date.

- Source rows less approved exclusions must equal saved rows. Track rejected duplicate retries separately.
- Cash plus UPI plus bank less refunds must equal report net. Compare outstanding dues separately. Compare manual plus QR entries with visits and review any open visits.
- For a mismatch pause the affected workflow. Keep original receipts intact. Owner opens Support tickets with a short description, date and counts. Omit private member details, credentials and payment data. Platform support replies from /admin → Support. Owner verifies the fix and closes the ticket.
- Practise with the question “How do I check today’s visits?” Open Reports for today and compare with the manual tally. Record the outcome in [feedback.csv](feedback.csv). Keep unresolved issues open with a responsible role and next check.
- Treat suspected disclosure or money loss as Critical. Stop the affected operation, restrict access and escalate immediately. Treat blocked core flows as High. Retest before resuming. Track lower-impact problems separately.

## Field pilot hold

The blank [readiness register](readiness.csv) is for a later approved field run. Keep completed registers outside Git. Use gym codes and references to restricted evidence. Record consent, approved scope, owner and staff training, reconciliation and support outcomes independently for each participant. Do not mark a simulated result as customer acceptance. Resolve the Phase 16 gates and obtain approval before onboarding 3–5 consenting gyms.
