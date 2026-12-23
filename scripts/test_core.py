"""Run after 02400 against disposable local fixtures only."""
import json
from uuid import uuid4
from concurrent.futures import ThreadPoolExecutor
from desk_fixture import setup, cleanup, runtime, admin, rejected, command, gym, branch, host, second


def expr(fn, op, b=branch, **fields):
    key = f",'{uuid4()}'" if fn == 'finance' else ''
    name = 'desk_admin' if fn == 'desk' else fn + '_command'
    return f"{name}('{b}','{json.dumps(dict(op=op, **fields))}'{key})"


def run(q):
    return json.loads(runtime(f"select {q};"))


def role(name):
    admin(f"update tenant_users set role_id=(select id from roles where code='{name}') where tenant_id='{gym}';")


def race(q):
    with ThreadPoolExecutor(2) as pool:
        a, b = pool.map(run, [q, q])
    assert a == b
    return a


try:
    setup()
    runtime(f"select member_preview('{branch}','batch',false);")

    def consume(_):
        return runtime(f"""do $$ begin perform member_preview('{branch}','batch',true);
          perform set_config('gymos.test_result','saved',true);
          exception when sqlstate 'P0409' then perform set_config('gymos.test_result','stale',true);
          end $$; select current_setting('gymos.test_result');""")

    with ThreadPoolExecutor(2) as pool:
        assert sorted(pool.map(consume, range(2))) == ["saved", "stale"]
    role("manager")
    hours = expr("desk", "saveHours", revision=0, days=["06:00-21:00"]*6+[None])
    assert run(hours)["revision"] == 1
    rejected(hours)
    rejected(expr("desk", "hours", second), "42501")
    rejected(expr("desk", "saveHours", revision=1, days=["22:00-08:00"]*7), "P0422")
    role("reception")
    rejected(expr("desk", "hours"), "42501")
    role("owner")
    admin(f"""update saas_subscriptions set plan_id=(select id from saas_plans where code='growth') where tenant_id='{gym}';
    insert into website_versions(tenant_id,revision,content) values('{gym}',1,'{{}}');
    update gym_websites set published=1 where tenant_id='{gym}';""")
    plan = command("plan", code="CORE", revision=0, unit="months", duration=1, price=100000)["id"]
    for n in [3, 3, 4]:
        runtime(f"select website_enquire('{host}',1,'+91900000000{n}','Visit');")
    inbox = run(expr("lead", "list"))
    assert len(inbox["items"]) == 2
    slot = admin("select date_trunc('hour',now())+interval '1 day';")
    staff = inbox["staff"][0]["id"]
    first, other = [item["id"] for item in inbox["items"]]
    for lead in (first, other):
        run(expr("lead", "update", id=lead, stage="contacted", revision=1, note="Called", due=slot, assignee=staff))
    booking = dict(revision=2, at=slot, assignee=staff)
    assert run(expr("lead", "book", id=first, **booking))["revision"] == 3
    rejected(expr("lead", "book", id=other, **booking))
    role("reception")
    conversion = dict(id=first, revision=3, number="C1", name="Core Test", adult=True, reviewed=False)
    rejected(expr("lead", "convert", **dict(conversion, adult=False)), "P0422")
    member = race(expr("lead", "convert", **conversion))["member"]
    rejected(expr("lead", "convert", **dict(conversion, number="C2")))
    assert command("list", number="C1")["member"] == member
    contract = command("start", member=member, revision=1, plan=plan)["id"]
    invoice = run(expr("finance", "issue", member=member, contract=contract, revision=1))["id"]
    visit = f"""attendance_command('{branch}','{{"op":"manual","number":"C1"}}','session','{uuid4()}')"""
    for rev, method, amount in [(1,"upi",40000),(2,"cash",60000)]:
        rejected(visit, "P0422")
        race(expr("finance","receive",member=member,method=method,reference=method,
                  amount=amount,confirmed=True,allocations=[dict(invoice=invoice,revision=rev,amount=amount)]))
    assert run(visit) == run(visit)
    month = admin("select date_trunc('month',now() at time zone 'Asia/Kolkata')::date;")
    prev = admin(f"select (date '{month}'-interval '1 month')::date;")
    report = expr("finance","period",month=month)
    close = expr("finance","close",month=prev)
    rejected(report,"42501")
    role("manager")
    assert run(report)["received"] == 100000
    rejected(close,"42501")
    role("owner")
    alternate = admin(f"""with added as (
      insert into tenant_users(tenant_id,profile_id,role_id)
      select tenant_id,profile_id,(select id from roles where code='manager')
      from tenant_users where tenant_id='{gym}' returning id,tenant_id)
      insert into branch_grants(tenant_id,grant_id,branch_id)
      select tenant_id,id,'{branch}' from added returning grant_id;""")
    run(expr("lead","update",id=other,revision=2,stage="contacted",note="Reassigned",due=slot,assignee=alternate))
    admin(f"update tenant_users set active=false where id='{alternate}';")
    rejected(expr("lead","update",id=other,revision=3,stage="contacted",note="Inactive",due=slot,assignee=alternate),"P0422")
    run(expr("lead","update",id=other,revision=3,stage="contacted",note="Returned",due=slot,assignee=staff))
    # Move invoice and first receipt into previous month, retaining an opening debt.
    admin(f"""update invoices set created_at=date '{prev}'+interval '1 day' where id='{invoice}';
      update payments set created_at=date '{prev}'+interval '2 days' where tenant_id='{gym}' and method='upi';""")
    cost = expr("finance","expense",category="Rent",date=prev,amount=20000,reason="Rent",reference="E1")
    expense = run(cost)["id"]
    closed = race(close)
    assert closed["closing"] == 60000 and closed["incurred"] == 20000 and closed["paid"] == 0
    assert run(cost)["id"] == expense
    rejected(expr("finance","close",month=month))
    rejected(expr("finance","expense",category="Rent",date=prev,amount=1,reason="Rent",reference="E2"))
    rejected(expr("finance","payExpense",expense=expense,paidOn=prev))
    race(expr("finance","payExpense",expense=expense,paidOn=month))
    rejected(expr("finance","payExpense",expense=expense,paidOn=month))
    assert run(report)["netCash"] == 40000
    record = command("list",number="C1")
    command("cancel",member=member,id=contract,revision=record["revision"],reason="Returned")
    rows = run(expr("finance","list",number="C1"))["invoices"][0]
    for rev, payment in enumerate(rows["payments"],3):
        race(expr("finance","refund",revision=rev,allocation=payment["id"],member=member,
                  invoice=invoice,amount=payment["amount"],reference="R"+str(rev),reason="Returned"))
    result = run(expr("finance","period",month=month,invoice=invoice))
    assert result["opening"] == 60000 and result["closing"] == 100000 and result["refunded"] == 100000
    run(expr("finance","adjust",member=member,invoice=invoice,revision=5,amount=-100000,reason="Cancelled fee"))
    assert run(report)["closing"] == 0 and run(report)["netCash"] == -60000
    assert run(expr("finance","period",month=prev)) == closed
    print("Hours, enquiry, booking, registration, receipts, visit, close, settlement and cancellation passed")
finally:
    cleanup()
