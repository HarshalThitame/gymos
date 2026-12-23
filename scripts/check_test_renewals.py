"""GET-only Razorpay test evidence. No identifiers, secrets or customer fields in output."""
import os
from collections import Counter, defaultdict

import requests


def listing(resource, credentials):
    rows = {}
    for page in range(100):
        response = requests.get(
            "https://api.razorpay.com/v1/" + resource,
            auth=credentials, params={"count": 100, "skip": page * 100},
            timeout=15, allow_redirects=False,
        )
        if response.status_code != 200:
            raise SystemExit(f"{resource} unavailable ({response.status_code})")
        items = response.json()["items"]
        for item in items:
            rows[item["id"]] = item
        if len(items) < 100:
            return rows
    raise SystemExit("Account exceeds the verification window")


def periods(subscriptions, invoices, payments):
    result = defaultdict(set)
    for invoice in invoices.values():
        sid = invoice.get("subscription_id")
        payment = payments.get(invoice.get("payment_id"))
        if sid not in subscriptions or not payment or invoice.get("status") != "paid":
            continue
        start, end = invoice.get("billing_start"), invoice.get("billing_end")
        if not isinstance(start, int) or not isinstance(end, int) or end <= start:
            continue
        if (payment.get("invoice_id") == invoice["id"] and payment.get("captured") is True
                and payment.get("status") == "captured" and payment.get("amount_refunded") == 0
                and invoice.get("currency") == payment.get("currency") == "INR"
                and invoice["amount"] == invoice["amount_paid"] == payment["amount"] > 0):
            result[sid].add((start, end))
    return result


def has_renewal(subscription, intervals):
    if (subscription.get("paid_count") or 0) < 2:
        return False
    ordered = sorted(set(intervals))
    return any(first[1] == second[0] for first, second in zip(ordered, ordered[1:]))


def main():
    credentials = os.environ["RAZORPAY_KEY_ID"], os.environ["RAZORPAY_KEY_SECRET"]
    if not credentials[0].startswith("rzp_test_") or not credentials[1]:
        raise SystemExit("Only test credentials are accepted")
    subs, invoices, payments = [listing(name, credentials)
                                 for name in ("subscriptions", "invoices", "payments")]
    verified = periods(subs, invoices, payments)
    repeated = sum(
        has_renewal(subs[sid], intervals) for sid, intervals in verified.items()
    )
    blocked = sum(
        payment.get("status") == "failed"
        and payment.get("error_reason") == "card_mandate_current_cycle_allowed_debit_exceeds"
        and invoices.get(payment.get("invoice_id"), {}).get("subscription_id") in subs
        for payment in payments.values()
    )
    print("Subscription payment attempts exceeding the mandate cycle limit", blocked)
    print("Subscription states", dict(Counter(s["status"] for s in subs.values())))
    print("Verified payment periods", sum(map(len, verified.values())))
    print("Subscriptions with contiguous paid periods", repeated)
    if not repeated:
        raise SystemExit("Renewal proof pending")


if __name__ == "__main__":
    main()
