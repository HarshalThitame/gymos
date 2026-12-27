"""Branch authorization cases for the local Auth harness, using synthetic IDs only."""
from uuid import uuid4


def verify_foreign_branch(call, client, sql, role="owner"):
    tenant, branch, subject = [str(uuid4()) for _ in range(3)]
    version = dict(id=subject, revision=1)
    contact = dict(name="Test User", phone="9000000011", reviewed=True)
    lookup = dict(status="all", query="")
    upload = dict(format="csv", file="YQ==")
    period = dict(member=subject, revision=1)
    change = dict(**period, id=subject, reason="test")
    invoice = dict(**period, invoice=subject)
    correction = dict(**invoice, reason="test")
    fields = dict(theme="Performance", palette="Classic", name="Test", headline="",
                  description="", plans="", offer="", trainers="", hours="",
                  address="", phone="", video="")
    fitness_subject = dict(member="B1", assignment=subject)
    fitness_plan = dict(**fitness_subject, revision=0, publish=True, effective="2027-01-01")
    commands = {
        "fitness": dict(roster={}, library={}, mine={}, assignment=dict(member="B1"),
            assign=dict(member="B1", previous=None, trainer=subject, start="2027-01-01", end="2027-02-01"),
            end=fitness_subject, history=fitness_subject, notes=fitness_subject,
            note=dict(**fitness_subject, body="Private"), exercise=dict(name="Press", instructions="Slow"),
            nutrition=dict(**fitness_plan, body="Lunch"),
            workout=dict(**fitness_plan, items=[dict(exercise=subject, sets=2, reps=10)]),
            measure=dict(**fitness_subject, day="2027-01-01", revision=0, metric="weight", unit="kg", value=70),
            log=dict(**fitness_subject, day="2027-01-01", revision=0, plan=subject, position=1, reps=[10])),
        "deskAdmin": dict(staff={}, settings={}, cancel=dict(id=subject), remove=dict(id=subject),
                          save=dict(expectedName="Test", name="Test", address="Test Road", revision=0)),
        "members": dict(list=lookup, create=dict(**contact, member_no="B2", adult=True),
                        edit=dict(**contact, **version), archive=version, restore=version,
                        preview=upload, export=dict(**lookup, format="csv")),
        "contracts": dict(list={}, plan=dict(code="TEST", revision=0, price=100, unit="days", duration=1),
                          start=dict(**period, plan=subject), freeze=dict(**change, days=1),
                          resume=change, cancel=change),
        "finance": dict(list={}, issue=dict(**period, contract=subject),
                        receive=dict(member=subject, method="cash", amount=1, reference="test",
                                     confirmed=True, allocations=[dict(invoice=subject, revision=1, amount=1)]),
                        credit=dict(**correction, due="2030-01-01"), adjust=dict(**correction, amount=1),
                        refund=dict(**correction, allocation=subject, amount=1, reference="test"),
                        expense=dict(category="Rent", date="2026-12-01", amount=1, reference="test", reason="test")),
        "attendance": dict(list={}, manual=dict(number="B1"), checkout=dict(visit=subject),
                           provision={}, rotate=dict(device=subject), revoke=dict(device=subject),
                           scan=dict(token="0"*64)),
        "leads": dict(list={}, update=dict(**version, stage="lost", note="test")),
        "website": dict(read={}, save=dict(revision=1, fields=fields),
                        media=dict(revision=1, slot="logo", image=""), publish=dict(revision=1),
                        unpublish=dict(revision=1), restore=dict(revision=1, version=1)),
        "subscription": dict(read={}, export={}, cancel=dict(id=subject, reason="test"),
                             checkout=dict(plan="starter", cycle="monthly")),
    }
    if role != "owner":
        del commands["subscription"]
    commands["deskAdmin"].update(hours={}, saveHours=dict(revision=0, days=[None]*7))
    commands["leads"].update(book=dict(**version, at="2027-01-01T10:00:00Z", assignee=subject),
                             convert=dict(**version, number="B2", name="Test User", adult=True, reviewed=False))
    commands["finance"].update(period=dict(month="2026-12-01"), close=dict(month="2026-12-01"),
                               payExpense=dict(expense=subject, paidOn="2026-12-01"))
    commands["members"]["import"] = dict(**upload, digest="0"*64, adult=True, reviewed=True)
    sql(f"""begin; set local search_path=gymos,pg_catalog;
        insert into tenants(id,slug) values('{tenant}','test-{tenant}');
        insert into branches(id,tenant_id,code) values('{branch}','{tenant}','B');
        insert into saas_subscriptions(tenant_id,plan_id)
          select '{tenant}',id from saas_plans where available and code='growth';
        insert into members(id,tenant_id,branch_id,member_no,name,normalized_phone)
          values('{subject}','{tenant}','{branch}','B1','Other User','+919000000011');
        commit;""")
    try:
        for action, operations in commands.items():
            for op, args in operations.items():
                try:
                    call(client, action, 403, branch=branch, command=dict(op=op, **args),
                         extra_headers={"Idempotency-Key": str(uuid4())})
                except RuntimeError as error:
                    raise AssertionError(f"{action}.{op} scope check failed") from error
        call(client, "dashboard", 403, branch=branch, view=role)
        call(client, "reports", 403, branch=branch)
        assert sql(f"""select count(*) from gymos.members where tenant_id='{tenant}'
                       and id='{subject}' and revision=1 and status='active'""") == "1"
        assert sql(f"select count(*) from gymos.audit_logs where tenant_id='{tenant}'") == "0"
        print(role, sum(map(len, commands.values())) + 2, "foreign branch HTTP denials passed", flush=True)
    finally:
        sql(f"""begin; set local search_path=gymos,pg_catalog;
            delete from members where tenant_id='{tenant}';
            delete from saas_subscriptions where tenant_id='{tenant}';
            delete from branches where tenant_id='{tenant}';
            delete from tenants where id='{tenant}';
            commit;""")
