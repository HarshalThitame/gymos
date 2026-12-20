# Money flows

## A · Gym pays GYMOS

Razorpay SaaS subscription → platform bank. Before pilot confirm business verification, bank activation, approved recurring methods, mandates, plan IDs, test/live separation, fees, settlement, disputes, refund and cancellation terms. Verify current [subscription documentation](https://razorpay.com/docs/payments/subscriptions/) with provider. No account approval assumed.

Server chooses immutable plan version, cycle, currency and amount. Persist pending intent before provider call. Reconcile unknown timeouts before retry. Verify checkout evidence server-side and fetch authoritative provider state. Match merchant, environment, subscription, invoice, amount and currency before posting. Never unlock on client success alone.

Proposed lifecycle trialing → active on verified payment → past due on failure → restricted after approved grace. Cancel at period end. Expired trials without payment become restricted. Keep recovery, subscription, authorized export and support available. Downgrade at next cycle, block additions over cap and preserve data. Refund and dispute events require separate immutable platform reversal entries and access review. Add platform reversal schema in 13.

## Event processing

Verify signature on untouched raw bytes with official SDK and correct endpoint secret before parsing. Handle rotation for legitimate retries. Persist a unique provider/account/event receipt before acknowledgement. On duplicate acknowledge existing receipt and resume pending work. Lock subscription, reconcile out-of-order events against provider, use independent unique payment ID and subscription/period invoice keys. Commit ledger, entitlement, audit, outbox and processed status together. Quarantine mismatches. Reconcile daily against settlement and alert on missing events. See [Razorpay validation and ordering](https://razorpay.com/docs/webhooks/validate-test/).

## B · Member pays gym

V1 records cash, UPI and bank transfers received directly by the gym. Staff confirms receipt and reference. A screenshot alone cannot confirm settlement. Never pool gym funds. V2 requires independent merchant setup or approved [Route linked accounts](https://razorpay.com/docs/route/), gym verification, beneficiary mapping, settlement tests and agreed fees, liabilities, disputes and reversals. Separate keys, endpoints, provider accounts and ledgers.

Lock invoices and payments in stable order. Require positive paise, matching member and currency, total allocations equal receipt and no allocation above due. Freeze issued line prices and tax breakdown. Post receipts, allocations, audit and membership transition together. Refunds require owner approval, evidence and per-allocation reversal links. Limit cumulative refunds to settled amount. Keep original entries. Due = issued total + signed invoice adjustments − allocations + refunded allocations. Example ₹1,000 less ₹600 leaves ₹400. Refunding ₹100 reopens ₹500 unless a ₹100 credit adjustment restores ₹400. Never count a refund twice. Invoice numbering, rounding, GST, credit notes and retention require qualified review.
