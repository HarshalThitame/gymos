"""Local restricted-role ledger, race and reconciliation regression."""
import json
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4
from desk_fixture import setup, cleanup, command, admin, runtime, rejected, branch, second, gym


def key():
    return str(uuid4())


def query(op, token=None, **values):
    payload = json.dumps(dict(op=op, **values))
    return f"finance_command('{branch}','{payload}','{token or key()}')"


def run(expr):
    return json.loads(runtime("select "+expr+";"))


def ledger(number="1"):
    return run(query("list", number=number))


def race(expr):
    return runtime(f"""do $$ begin perform {expr};
       exception when sqlstate 'P0409' then null; end $$;""")


def issue(number):
    data = command("list", number=number)
    member = data["member"]
    contract = command("start", member=member, plan=plan, revision=data["revision"])["id"]
    assert ledger(number)["pending"]["id"] == contract
    request = query("issue", member=member, contract=contract, revision=1)
    issued = run(request)
    assert issued == run(request) and issued["total"] == 100000
    return dict(member=member, invoice=issued["id"])


def receive(t, revision, amount, ref, token=None, allocated=None):
    return query("receive", token, member=t["member"], amount=amount, method="upi",
                 confirmed=True, reference=ref, allocations=[dict(invoice=t["invoice"],
                 revision=revision, amount=allocated or amount)])


def role(code):
    admin(f"""update tenant_users set role_id=(select id from roles where code='{code}')
        where tenant_id='{gym}';""")


try:
    setup()
    rejected("1 from payments", "42501")
    rejected(f"""finance_command('{second}','{{"op":"list"}}',null)""", "42501")
    plan = command("plan", code="MONTH", revision=0, unit="months", duration=1, price=100000)["id"]
    t = issue("1")
    token = key()
    first = receive(t, 1, 60000, "TX1", token)
    with ThreadPoolExecutor(max_workers=2) as workers:
        a, b = workers.map(run, [first, first])
    assert a == b
    rejected(receive(t, 1, 50000, "TX1", token))
    rejected(receive(t, 2, 10000, "tx1"))
    rejected(receive(t, 2, 40001, "over"))
    # Force failure after the allocation and activation to verify full rollback.
    rejected(receive(t, 2, 40001, "mismatch", allocated=40000))
    partial = ledger()["invoices"][0]
    assert partial["due"] == 40000 and partial["status"] == "pending" and len(partial["payments"]) == 1
    final = receive(t, 2, 40000, "TX2")
    assert run(final) == run(final)
    paid = ledger()["invoices"][0]
    assert paid["due"] == 0 and paid["status"] == "active" and len(paid["payments"]) == 2
    assert command("list", number="1")["periods"][0]["events"].count("paid") == 1
    allocation = paid["payments"][0]["id"]
    refund = dict(**t, allocation=allocation, amount=30000, reason="Returned")
    with ThreadPoolExecutor(max_workers=2) as workers:
        list(workers.map(race,[query("refund", revision=3, reference=r, **refund) for r in ["R1","R2"]]))
    rejected(query("refund", revision=4, reference="R3", **refund))
    assert ledger()["outstanding"] == 30000
    rejected(query("adjust", revision=4, amount=-30001, reason="too much", **t))
    run(query("adjust", revision=4, amount=-30000, reason="Corrected fee", **t))
    assert ledger()["outstanding"] == 0
    other = issue("2")
    rejected(receive(dict(member=other["member"], invoice=t["invoice"]),5,100,"wrong"),"P0404")
    credit = query("credit", revision=1, due=ledger()["today"], reason="Approved", **other)
    expense = query("expense", category="Rent", amount=80000, date=ledger()["today"],
                    reference="RENT1", reason="Branch rent")
    role("reception")
    for expr in [credit, expense, query("refund", revision=5, reference="R4", **refund),
                 query("adjust", revision=5, amount=1, reason="test", **t)]:
        rejected(expr, "42501")
    assert ledger()["summary"] is None and ledger()["expenses"] is None
    role("owner")
    run(credit)
    assert ledger("2")["invoices"][0]["status"] == "active"
    admin(f"""update invoice_credit set due_date=date '{ledger()["today"]}'-3
              where tenant_id='{gym}' and invoice='{other["invoice"]}';""")
    aged = ledger("2")["invoices"][0]
    assert aged["status"] == "active" and aged["overdue_days"] == 3
    third = issue("2")
    split = query("receive", member=other["member"], method="cash", amount=150000,
        confirmed=True, reference="CASH1", allocations=[
         dict(invoice=other["invoice"], revision=2, amount=100000),
         dict(invoice=third["invoice"], revision=1, amount=50000)])
    run(split)
    assert ledger("2")["outstanding"] == 50000
    assert run(expense) == run(expense)
    assert ledger()["summary"] == {"collected":250000,"refunded":30000,"spent":80000}
    report_query = f"branch_report('{branch}',null,null)"
    report = run(report_query)
    home = run(f"dashboard('owner','{branch}',null,null,null,null)")
    assert home["days"] == report["days"]
    assert [home["metrics"][k] for k in ("gross","refunds","net","expenses","dues","eligible")] == [250000,30000,220000,80000,50000,2]
    assert report["dues"] == 50000 and report["eligible"] == 2
    assert report["days"][-1] == dict(day=ledger()["today"], gross=250000, refunds=30000,
        net=220000, expenses=80000, sales=300000, visits=0, renewals=0)
    role("reception")
    rejected(report_query, "42501")
    role("manager")
    assert run(report_query) == report
    manager = run(f"dashboard('manager','{branch}',null,null,null,null)")
    assert manager["metrics"] == home["metrics"]
    assert manager["days"] == home["days"]
    assert ledger()["summary"]["spent"] == 80000 and ledger()["expenses"] is None
    role("owner")
    # Kolkata midnight separates refunds from receipts. Keep the cash payment outside both days.
    admin(f"""update payments set created_at=case reference
        when 'TX1' then '2026-01-31 18:30:00Z'::timestamptz
        when 'TX2' then '2026-02-01 18:29:59.999999Z'::timestamptz
        else '2026-02-02 18:30:00Z'::timestamptz end where tenant_id='{gym}';
        update refunds set created_at='2026-02-01 18:30:00Z' where tenant_id='{gym}';
        update expenses set incurred_on='2026-02-02' where tenant_id='{gym}';""")
    series=run(f"branch_report('{branch}','2026-02-01','2026-02-02')")["days"]
    assert [(d["gross"],d["net"],d["expenses"]) for d in series]==[(100000,100000,0),(0,-30000,80000)]
    boundary = run(f"dashboard('owner','{branch}','2026-02-01','2026-02-02',null,null)")
    assert boundary["days"] == series
    assert {k: boundary["metrics"][k] for k in ("gross","refunds","net","expenses","dues")} == {
        "gross": 100000, "refunds": 30000, "net": 70000, "expenses": 80000, "dues": 50000}
    print("Reports reconcile split payments, refunds, sales, adjustments, dues, roles and midnight")
    record = command("list", number="2")
    for period in record["periods"]:
        current = command("list", number="2")
        command("cancel", member=other["member"], id=period["id"], revision=current["revision"],reason="closed")
    row = command("list", number="2")
    archive = json.dumps([dict(id=row["member"],revision=row["revision"])])
    rejected(f"""directory_change('{branch}','archive','{archive}',true)""")
    admin(f"""do $$ begin
      assert (select count(*) from audit_logs where tenant_id='{gym}' and action='finance.receive')=3;
      assert not exists(select from payments p where tenant_id='{gym}' and amount<>(
        select sum(a.amount) from payment_allocations a where a.tenant_id=p.tenant_id and a.payment=p.id));
      end $$; update saas_subscriptions set status='expired' where tenant_id='{gym}';""")
    rejected(first,"42501")
    print("Finance replay, rollback, partial, split, refund race, credit, debt and reconciliation passed")
finally:
    cleanup()
