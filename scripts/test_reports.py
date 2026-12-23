"""Local branch report authorization, calendar and query-plan checks."""
import json
from uuid import uuid4
from desk_fixture import admin, branch, cleanup, command, gym, rejected, runtime, second, setup, view

def report(start="null", end="null"):
    return json.loads(runtime(f"select branch_report('{branch}',{start},{end});"))

try:
    setup()
    empty=report()
    assert len(empty["days"])==7 and empty["ending"]==empty["eligible"]==empty["dues"]==0
    assert all(not any(v for k,v in d.items() if k!="day") for d in empty["days"])
    assert len(report("'2028-02-28'","'2028-03-01'")["days"])==3
    rejected(f"branch_report('{second}',null,null)", "42501")
    for dates in ["null,'2026-01-01'", "'2026-01-01','2026-04-03'", "'2026-01-03','2026-01-01'"]:
        rejected(f"branch_report('{branch}',{dates})","P0422")
    plan=command("plan",code="WEEK",revision=0,unit="days",duration=7,price=50000)["id"]
    member=view()["member"]
    def period():
        mid=command("start",member=member,plan=plan,revision=view()["revision"])["id"]
        admin(f"select qualify_contract('{mid}',50000,null,null);")
        return mid
    period()
    renewal=period()
    today=empty["today"]
    for i in range(2):
        visit=json.loads(runtime(f"""select attendance_command('{branch}','{{"op":"manual","number":"1"}}','staff','{uuid4()}');"""))
        if not i:
            runtime(f"""select attendance_command('{branch}','{{"op":"checkout","visit":"{visit["visit"]}"}}','staff',null);""")
    data=report(f"'{today}'",f"'{today}'::date+7")
    assert data["eligible"]==1 and data["ending"]==1
    assert data["days"][0]["visits"]==2 and data["days"][0]["renewals"]==0
    assert data["days"][-1]["renewals"]==1
    home=json.loads(runtime(f"select dashboard('owner','{branch}','{today}','{today}'::date+7,null,null);"))
    assert home["days"] == data["days"]
    for metric, expected in dict(members=99, registrations=99, eligible=1, ending=1,
                                 visits=2, renewals=1, gross=0, refunds=0, expenses=0, net=0).items():
        assert home["metrics"][metric] == expected, metric
    command("cancel",member=member,id=renewal,revision=view()["revision"],reason="fixture")
    assert report(f"'{today}'",f"'{today}'::date+7")["days"][-1]["renewals"]==0
    # Inspect inner predicates as a definer, not just the opaque function call.
    for table,col in [("payments","created_at"),("invoices","created_at"),("expenses","incurred_on"),
                      ("attendance_logs","in_at"),("refunds","created_at"),("memberships","start_date")]:
        scope="" if table=="refunds" else f"and branch_id='{branch}'"
        state="and state in ('paid','credit')" if table=="memberships" else ""
        plan_text=admin(f"""explain (analyze,buffers) select count(*) from {table}
            where tenant_id='{gym}' {scope} {state} and {col}>=current_date-6 and {col}<current_date+1;""")
        print(table, next(line.strip() for line in plan_text.splitlines() if "Scan" in line))
    admin(f"update saas_subscriptions set status='expired' where tenant_id='{gym}';")
    rejected(f"branch_report('{branch}',null,null)", "42501")
    print("Empty windows, scope, limits, eligibility, repeat visits, renewals, expiry and plans passed")
finally:
    cleanup()
