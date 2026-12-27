"""Extra loopback checks for the disposable MFA session in test_monitor."""
import json
import subprocess
import time
from statistics import median


def verify(post, port, token):
    commands = [
        dict(op="gymDirectory", tab="gyms", access="all", trials=False, sort="newest", search="", page=0),
        dict(op="subscriptions", tab="tenants", status="trialing", cycle="all", page=0),
        dict(op="catalog", tab="catalog"),
        dict(op="salesQueue", tab="sales", stage="all", search="", dueOnly=False, page=0),
        dict(op="ticketSearch", tab="records", status="all", search="", page=0),
        dict(op="auditSearch", tab="records", action="", operator="", search="", page=0, **{"from": "", "to": ""}),
    ]
    reads = [(c["op"], "operations", dict(command=c)) for c in commands]
    reads += [("overview", "dashboard", dict(view="platform")),
              ("email", "emailCenter", dict(audience="platform", command=dict(op="read")))]
    for name, action, fields in reads:
        samples = []
        for _ in range(4):
            start = time.perf_counter()
            assert post(action, **fields)
            samples.append(round((time.perf_counter() - start) * 1000, 1))
        print(name, "ms", samples, "median", round(median(samples), 1), "max", max(samples), flush=True)
    subprocess.run(["node", "scripts/check_sa10.mjs"], input=json.dumps([port, token]), text=True, check=True)
