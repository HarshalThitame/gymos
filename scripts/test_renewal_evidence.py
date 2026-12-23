"""Synthetic checks for the read-only test-account evidence filter."""
from check_test_renewals import has_renewal, periods


def verify():
    subscriptions = {"sub": {"paid_count": 2}}
    invoice = dict(id="inv", subscription_id="sub", payment_id="pay", status="paid",
                   amount=49900, amount_paid=49900, currency="INR", billing_start=1, billing_end=2592001)
    payment = dict(invoice_id="inv", captured=True, amount_refunded=0,
                   status="captured", currency="INR", amount=49900)
    assert periods(subscriptions, {"inv": invoice}, {"pay": payment}) == {"sub": {(1, 2592001)}}
    for change in [dict(status="refunded"), dict(amount_refunded=1), dict(amount=1),
                   dict(currency="USD"), dict(captured=False), dict(invoice_id="other")]:
        assert not periods(subscriptions, {"inv": invoice}, {"pay": {**payment, **change}})
    for change in [dict(status="issued"), dict(billing_end=1), dict(billing_start=None),
                   dict(subscription_id="other"), dict(payment_id="other"), dict(amount_paid=1)]:
        assert not periods(subscriptions, {"inv": {**invoice, **change}}, {"pay": payment})
    sub = subscriptions["sub"]
    pair = [(10, 20), (1, 10)]
    assert has_renewal(sub, pair)
    assert not has_renewal({"paid_count": 1}, pair)
    for other in [(11, 20), (9, 20), (1, 10)]:
        assert not has_renewal(sub, [(1, 10), other])
    print("Provider evidence filtering passed")


if __name__ == "__main__":
    verify()
