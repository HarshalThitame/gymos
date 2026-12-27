"""Phase H. Both journeys use a fresh network-isolated PostgreSQL container."""
import json
import os
from pathlib import Path
import subprocess
import local_auth
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4
from desk_fixture import admin, branch, cleanup, command, gym, host, rejected, runtime, setup


def read(query, person=None):
    login = f"set local gymos.actor='{person}';" if person else ""
    return json.loads(runtime(f"{login} select {query};"))


def request(service, op, **fields):
    payload = json.dumps(dict(op=op, **fields))
    key = f",'{uuid4()}'" if service == "finance" else ""
    return f"{service}_command('{branch}','{payload}'{key})"


def replay(query):
    with ThreadPoolExecutor(2) as workers:
        first, second = workers.map(read, [query, query])
    assert first == second
    return first


def mail(query):
    return runtime("set local role gymos_mail; select " + query + ";")


def invite(person, role, number=None):
    email = f"{person}@example.invalid"
    digest = uuid4().hex + uuid4().hex
    issue = "invite_member" if number else "issue_invite"
    admin(f"insert into auth.users(id,email,email_confirmed_at) values('{person}','{email}',now());")
    runtime(f"""select {issue}('{branch}','{email}','{number or role}','{digest}');
        set local gymos.actor='{person}'; select accept_invite('{digest}');""")


def period(member, plan, ref):
    revision = command("list", number="H1")["revision"]
    contract = command("start", member=member, revision=revision, plan=plan)["id"]
    invoice = replay(request("finance", "issue", member=member, contract=contract, revision=1))["id"]
    rejected(request("finance", "receive", member=member, amount=10000, method="upi",
                     confirmed=False, reference=ref, allocations=[dict(invoice=invoice, revision=1, amount=10000)]), "P0409")
    replay(request("finance", "receive", member=member, amount=10000, method="upi",
                   confirmed=True, reference=ref, allocations=[dict(invoice=invoice, revision=1, amount=10000)]))
    return contract, invoice


def journey(cancel):
    person, coach = uuid4(), uuid4()
    setup()
    try:
        admin(f"""update saas_subscriptions set plan_id=(select id from saas_plans where code='growth' and available)
          where tenant_id='{gym}';
          insert into website_versions(tenant_id,revision,content) values('{gym}',1,'{{}}');
          update gym_websites set published=1 where tenant_id='{gym}';""")
        plan = command("plan", code="WEEK", revision=0, unit="days", duration=7, price=10000)["id"]
        for _ in range(2):
            runtime(f"select website_enquire('{host}',1,'+919123456780','Trial');")
        inbox = read(request("lead", "list"))
        assert len(inbox["items"]) == 1
        lead, staff = inbox["items"][0]["id"], inbox["staff"][0]["id"]
        slot = admin("select date_trunc('hour',now())+interval '1 day';")
        read(request("lead", "update", id=lead, stage="contacted", revision=1,
                     note="Confirmed", due=slot, assignee=staff))
        read(request("lead", "book", id=lead, revision=2, at=slot, assignee=staff))
        member = replay(request("lead", "convert", id=lead, revision=3, number="H1",
                                name="Journey Fixture", adult=True, reviewed=False))["member"]
        visit = f"""attendance_command('{branch}','{{"op":"manual","number":"H1"}}','session','{uuid4()}')"""
        rejected(visit, "P0422")
        contract, invoice = period(member, plan, "SALE")
        recorded = replay(visit)
        read(f"""attendance_command('{branch}','{{"op":"checkout","visit":"{recorded['visit']}"}}','session',null)""")
        invite(person, "member", "H1")
        invite(coach, "trainer")
        staff = read(f"""desk_admin('{branch}','{{"op":"staff"}}')""")
        trainer = next(x["id"] for x in staff["people"] if x["role"] == "trainer")
        today, end = admin("select d,d+7 from (select (now() at time zone 'Asia/Kolkata')::date d) q;").split("|")
        link = read(request("fitness", "assign", member="H1", trainer=trainer, previous=None, start=today, end=end))
        assert read(request("fitness", "roster"), coach)[0]["assignment"] == link["id"]
        read(request("fitness", "nutrition", member="H1", assignment=link["id"],
                     revision=0, publish=True, effective=today, body="Lunch"), coach)
        assert len(read(request("fitness", "mine"), person)["plans"]) == 1
        assert mail("queue_renewals()") == "0"
        read("reminder_preference(true)", person)
        with ThreadPoolExecutor(2) as workers:
            assert sorted(workers.map(mail, ["queue_renewals()"] * 2)) == ["0", "1"]
        # Fixture advances only its own clock gate after checking the offset.
        admin(f"update notification_jobs set run_at=now() where tenant_id='{gym}' and state='queued';")
        job = mail("claim_renewal()")
        assert not mail("claim_renewal()")
        assert admin(f"select contract from notification_jobs where tenant_id='{gym}' and id='{job}';") == contract
        if cancel:
            record = command("list", number="H1")
            command("cancel", member=member, id=contract, revision=record["revision"], reason="Cancelled")
            assert not mail(f"prepare_renewal('{job}')")
            item = read(request("finance", "list", number="H1"))["invoices"][0]
            refund = request("finance", "refund", revision=2, allocation=item["payments"][0]["id"],
                             member=member, invoice=invoice, amount=10000, reference="BACK", reason="Cancelled")
            replay(refund)
            assert read("member_portal()", person)["dues"] == 10000
            rejected(f"""attendance_command('{branch}','{{"op":"manual","number":"H1"}}','session','{uuid4()}')""", "P0422")
            expected = ("cancelled", 1, 0)
        else:
            provider = uuid4()
            # Simulated provider acknowledgement confined to this transaction.
            runtime(f"""set local role gymos_mail;
                do $$ begin
                 assert prepare_renewal('{job}')->>'email'='{person}@example.invalid';
                 perform finish_renewal('{job}','accepted','{provider}');
                end $$;""")
            for _ in range(2):
                runtime(f"set local role gymos_receipts; select receive_email('{provider}',repeat('a',64),'{provider}','delivered');")
            successor, _ = period(member, plan, "RENEW")
            assert admin(f"select start_date from memberships where id='{successor}';") == end
            expected = ("delivered", 2, 20000)
        assert mail("queue_renewals()") == "0"
        home = read(f"dashboard('owner','{branch}',null,null,null,null)")
        assert home["metrics"]["net"] == expected[2] and not home["rows"]
        assert home["metrics"]["visits"] == 1
        assert admin(f"select state from notification_jobs where tenant_id='{gym}';") == expected[0]
        assert admin(f"select count(*) from payments where tenant_id='{gym}' and member_id='{member}';") == str(expected[1])
        assert admin(f"select count(*) from notification_logs where tenant_id='{gym}';") == "1"
        print("Cancelled and refunded" if cancel else "Delivered and renewed", "journey passed")
    finally:
        admin("".join(f"delete from {t} where tenant_id='{gym}';" for t in (
            "notification_jobs", "communication_consents", "notification_preferences",
            "fitness_plans", "trainer_assignments", "invitations")))
        cleanup()
        admin(f"""delete from profiles where id in ('{person}','{coach}');
                  delete from auth.users where id in ('{person}','{coach}');""")


def main():
    if not __debug__:
        raise SystemExit("Run with Python assertions enabled")
    root = Path(__file__).resolve().parents[1]
    image = "postgres:17-bookworm" if os.getenv("GITHUB_ACTIONS") == "true" else subprocess.check_output(
        ["docker", "inspect", "-f", "{{.Image}}", "supabase_db_gymos"], text=True
    ).strip()
    instance = subprocess.check_output([
        "docker", "run", "--rm", "-d", "--network", "none", "--user", "postgres",
        "--tmpfs", "/work:rw,size=480m,mode=1777", "-w", "/work", "--entrypoint", "bash",
        image, "-ec", 'initdb -D data -A trust --no-sync --locale=C -E UTF8 >/dev/null; exec postgres -D data -h ""'
    ], text=True).strip()
    try:
        subprocess.run(["docker", "exec", instance, "bash", "-ec",
                        "for i in {1..60}; do pg_isready -q && exit 0; sleep .25; done; exit 1"], check=True)
        local_auth.DATABASE_CONTAINER = instance
        local_auth.sql((root / "scripts/assurance/bootstrap.sql").read_text())
        local_auth.sql("create role supabase_admin login superuser;")
        for migration in sorted((root / "supabase/migrations").glob("*.sql")):
            local_auth.sql("begin;\n" + migration.read_text() + "\ncommit;")
            if os.getenv("GYMOS_GO9") == "1":
                print("Replayed", migration.name, flush=True)
        if os.getenv("GYMOS_GO9") == "1":
            # Use the fresh network-isolated database so shared mail usage cannot change assertions.
            for suite in sorted((root / "tests/db").glob("*.sql")):
                if suite.name == "automation.sql":
                    continue  # Includes the deferred provider settlement job.
                subprocess.run(
                    ["docker", "exec", "-i", instance, "psql", "-U", "supabase_admin",
                     "-d", "postgres", "-XqAt", "-v", "ON_ERROR_STOP=1"],
                    input=suite.read_text(), text=True, check=True,
                )
                print("Passed", suite.name, flush=True)
        admin("update mail_budget set daily_cap=10,monthly_cap=10,reviewed_at=now(),expires_at=now()+interval '1 hour';")
        for cancelled in (False, True):
            journey(cancelled)
            assert admin("select count(*) from tenants;") == "0"
    finally:
        subprocess.run(["docker", "stop", instance], check=True, stdout=subprocess.DEVNULL)


if __name__ == "__main__":
    main()
