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

## Phase 07 local implementation

Issue one INR invoice from a pending membership at its frozen price, initially due on its start date. Local invoice and receipt numbers are database identities and may have gaps. A single line snapshots the terms, quantity one, with zero tax. This is a provisional internal ledger pending commercial and tax review. Cash requires a unique desk reference. UPI and bank entries use the verified transfer reference. Uniqueness is case-insensitive per gym and method. Refunds need a distinct evidence reference and reason. Expense evidence is a reference only. No payment processor, file collection or actual money transfer occurs.

A partial receipt leaves a request pending. Net allocations must cover the adjusted total with a positive net payment, or the owner must approve remaining credit with a due date and reason. Full settlement of credit changes the contract to paid. An adjustment to zero without any money received cannot grant access. A past pending start cannot activate. Resolve the old invoice and cancel and reissue the period before proceeding. Cancellation preserves all entries. Refunds and increased dues reopen the balance without automatically cancelling access. Review cancellation separately. This provisional policy requires owner review. Any outstanding debt blocks archive.

## Phase 13 local test integration

The owner chooses a version 1 tier and cycle on /desk/subscription. One open intent per tenant. The worker validates the mapped INR plan and interval before claiming it. A test mandate requests 60 monthly or five yearly charges, with a 24-hour authorization deadline. Checkout uses the provider-hosted short URL. No browser callback posts money. A timeout after claiming requires lookup by the intent UUID in provider notes. Leave missing or ambiguous matches for manual investigation. Never create a second mandate to resolve a timeout.

Only an authenticated provider read matching the configured plan, intent, subscription, paid invoice, captured payment, currency, full amount and service period can activate access. The test account is bound operationally by its API keys and signing secret. Confirm both belong to the configured account before enabling checkout. Earlier invoices are recorded without shortening access. Every worker run also searches invoices for open mandates independently of events. This can recover missing deliveries but does not verify bank settlement.

Provisional policy pending approval
- Paid access replaces a trial immediately. No extra grace. Pending or halted renewal keeps the verified interval, then gates operations. An owner can still inspect billing and export branch members.
- Cancel renewal at cycle end. After the provider closes the mandate and the paid interval ends, choose another plan. This manual change avoids overlapping mandates. It can leave a service gap. A lower cap preserves existing members and blocks additions until usage permits.
- Processed refunds and lost disputes require provider verification, a distinct immutable reversal and manual review. Any refunded amount seen on a payment during polling also holds access for review. Resolve open disputes, missing reversal events and recovery from review manually. Do not silently restore access.

Before pilot, verify [creation](https://razorpay.com/docs/api/payments/subscriptions/create-subscription/), [cancellation](https://razorpay.com/docs/api/payments/subscriptions/cancel-subscription/) and [webhook handling](https://razorpay.com/docs/webhooks/validate-test/) with dedicated test credentials. Confirm supported checkout domains, notes, invoice subscription and billing fields, mandate limits, refunds and disputes on actual responses. Missing evidence fails closed. Daily settlement matching, alert delivery, outbox consumers, provider account activation and commercial approval remain open.

### Cancellation and refund verification

An accepted cycle-end cancellation request can leave a pending subscription in pending status. Treat cancel_sent as acknowledgement of the request only. Confirm final closure through provider status. The worker can request cancellation on active and pending mandates. It does not convert this into immediate cancellation.

When a payment on an open mandate reports a refund, poll its refund list and verify each processed refund independently against the payment before posting a reversal. This recovery path does not synthesize webhook receipts. Repeated polling and later webhooks use the same reversal identifier. Preserve the payment and hold access for manual review. Refunds do not cancel subscriptions. Review closed mandates separately if delivery was missed.

Razorpay [subscription payloads](https://razorpay.com/docs/webhooks/subscriptions/) include an acc_ prefix on account_id. Verify the original bytes first, then match the exact configured merchant ID or that same 14-character ID with the single provider prefix. Keep the bare merchant ID unchanged across the worker, intents and receipts. Changing the database partition key would orphan existing mandates.
## Internal tax breakdown · disabled by default

For approved tax-inclusive test profiles only, gross paise stay fixed. Round gross × basis points / (10000 + basis points) once to the nearest paise with positive half ties rounded up. Freeze this at membership creation. Prior memberships retain their terms. This provisional model does not issue statutory GST documents or implement credit notes, tax components or tax-exclusive pricing. Obtain the applicable pricing, rounding and invoice rules before enabling anything. The synthetic test percentage has no commercial meaning.

## 22 December 2026 · Phase E catalog and conversion

Existing agreements keep their terms. A successor can configure past-due grace. Change requests use cancellation at cycle end and a new owner-confirmed checkout. No new mandate is created by a plan change alone. [Contracts and evidence](PHASE_E_VERIFICATION.md).

### Advance payment boundary · 02800

An early capture may extend a running agreement only from its existing paid boundary, with the preceding invoice and unreversed payment on the same intent. Future first periods and gaps remain ineligible. Reconcile paid invoices oldest first across pages. See [hosted verification](PHASE_E_VERIFICATION.md).

The Test inventory check now requires two adjacent paid periods with matching end and start timestamps on one subscription and paid_count of at least two. Cycle-limit failures count historical attempts, including those on agreements that later recover. A passing inventory check still requires independent hosted reconciliation.

### Isolated Live pilot
Only pilot/razorpay deploys to gymos-live-pilot.vercel.app/api/razorpay. Sensitive PILOT_CONFIG binds the merchant, plan, subscription and webhook secret. Private Blob receipts are keyed by event ID and raw digest. Ignore receipts/pilot-check in reconciliation. This endpoint grants no access and never posts to the Test ledger. Verify both real captures and period continuity separately. Disable the pilot webhook after completion and rotate the exposed API credential with the shared merchant operator.

### Staging verification
[Recurring Test checks](PHASE_F_VERIFICATION.md) compare existing records with GET-only provider evidence. The automated settlement comparison is scoped to known staging gross payments. Missing captures in a settlement report remain open for review. Full reconciliation including reversals, fees, taxes and net bank credit remains a separate release check. This worker cannot authorize renewal or alter the isolated Live pilot.

### Isolated Live pilot receipt check
Run `node scripts/staging/check-pilot.mjs` with the existing Vercel login and the linked pilot project. It reads private receipts saved by the signature-verifying handler, skips synthetic probes and requires distinct ₹1 captured payment and invoice references, paid counts 1 and 2, the known first interval and an adjacent seven-day second interval. Duplicate event copies cannot establish renewal. Exit 2 indicates pending evidence or a recorded adverse event. Exit 1 indicates incomplete access or inconsistent data. This does not query the Live merchant API, revalidate the original raw signature or confirm bank settlement. Keep separate from staging and never retry a charge. Run `node scripts/assurance/check-pilot.mjs` for offline checks.
