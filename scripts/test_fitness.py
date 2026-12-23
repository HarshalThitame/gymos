"""Disposable local database only. Uses synthetic desk fixtures and runtime permissions."""
import json
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

from desk_fixture import actor, admin, branch, cleanup, gym, runtime, second, setup

coach, replacement, member, manager, reception = [str(uuid4()) for _ in range(5)]
owner = actor


def call(who, op, *, location=branch, error=None, **fields):
    c = json.dumps(dict(op=op, **fields)).replace("'", "''")
    expr = f"fitness_command('{location}','{c}')"
    prefix = f"set local gymos.actor='{who}';"
    if error:
        runtime(prefix + f"""do $$ begin perform {expr};
          raise exception 'Unexpected success'; exception when sqlstate '{error}' then null; end $$;""")
        return
    return json.loads(runtime(prefix + f"select {expr};"))


def staff():
    return json.loads(runtime(f"""select desk_admin('{branch}','{{"op":"staff"}}');"""))


def invite(person, role):
    digest = uuid4().hex + uuid4().hex
    runtime(f"""select issue_invite('{branch}','{person}@example.invalid','{role}','{digest}');
      set local gymos.actor='{person}'; select accept_invite('{digest}');""")


def race(command):
    def attempt(_):
        payload = json.dumps(command)
        return runtime(f"""set local gymos.actor='{coach}';
          do $$ begin perform fitness_command('{branch}','{payload}');
          exception when sqlstate 'P0409' then perform set_config('gymos.stale','yes',true); end $$;
          select coalesce(current_setting('gymos.stale',true),'no');""")
    with ThreadPoolExecutor(2) as pool:
        assert sorted(pool.map(attempt, [1, 2])) == ["no", "yes"]


people = ",".join(f"'{x}'" for x in [coach, replacement, member, manager, reception])
setup()
try:
    admin(f"""update saas_subscriptions set plan_id=(select id from saas_plans where code='growth' and available)
        where tenant_id='{gym}';
        insert into auth.users(id,email,email_confirmed_at)
        select id,id::text||'@example.invalid',now() from unnest(array[{people}]::uuid[]) id;""")
    for person, role in [(coach, "trainer"), (replacement, "trainer"), (manager, "manager"), (reception, "reception")]:
        invite(person, role)
    digest = uuid4().hex + uuid4().hex
    runtime(f"""select invite_member('{branch}','{member}@example.invalid','1','{digest}');
      set local gymos.actor='{member}'; select accept_invite('{digest}');""")
    grants = {x["email"].split("@")[0]: x["id"] for x in staff()["people"]}
    today, tomorrow, end = admin("""select d,d+1,d+30 from
        (select (now() at time zone 'Asia/Kolkata')::date d) days;""").split("|")
    denied = "42501"
    assign = dict(member="1", trainer=grants[coach], previous=None, start=today, end=end)
    for who in (reception, member, coach):
        call(who, "assign", error=denied, **assign)
    call(owner, "assign", error=denied, **{**assign, "trainer": grants[manager]})
    call(owner, "assign", error="P0422", **{**assign, "end": today})
    future = call(owner, "assign", **{**assign, "start": tomorrow})["id"]
    assert call(coach, "roster") == []
    call(coach, "history", member="1", assignment=future, error=denied)
    call(manager, "end", member="1", assignment=future)
    aid = call(manager, "assign", **assign)["id"]
    call(owner, "assign", error="P0409", **assign)
    assert call(owner, "assignment", member="1")["assignment"] == aid
    assert [x["member"] for x in call(coach, "roster")] == ["1"]
    home=json.loads(runtime(f"set local gymos.actor='{coach}'; select dashboard('trainer','{branch}',null,null,null,null);"))
    def coach_metrics():
        return json.loads(runtime(f"set local gymos.actor='{coach}'; select dashboard('trainer','{branch}',null,null,null,null);"))["metrics"]

    assert home["metrics"]["assigned"]==1 and home["rows"][0]["id"]==aid
    assert set(home["rows"][0])=={"member","id","at","last"}
    sub = dict(member="1", assignment=aid)
    for who in (owner, manager, member, reception, replacement):
        call(who, "history", error=denied, **sub)
        call(who, "notes", error=denied, **sub)
    call(coach, "history", location=second, error=denied, **sub)
    call(coach, "history", member="2", assignment=aid, error=denied)
    runtime(f"""set local gymos.actor='{coach}';
        do $$ begin perform finance_command('{branch}','{{"op":"list"}}',null); assert false;
        exception when insufficient_privilege then null; end $$;""")
    exercise = call(coach, "exercise", name="Press", instructions="Slow")["id"]
    assert call(coach, "library")[0]["id"] == exercise
    call(coach, "note", body="PRIVATE", **sub)
    assert call(coach, "notes", **sub)[0]["body"] == "PRIVATE"
    plan = dict(**sub, effective=today, publish=False, revision=0)
    call(coach, "nutrition", body="DRAFT", **plan)
    call(coach, "nutrition", body="Lunch", **{**plan, "publish": True, "revision": 1})
    items = [dict(exercise=exercise, sets=2, reps=10)]
    call(coach, "workout", items=[dict(exercise=str(uuid4()), sets=1, reps=1)], error=denied, **plan)
    draft = call(coach, "workout", items=items, **plan)["id"]
    assert coach_metrics() == dict(assigned=1, drafts=1, scheduledWorkouts=0, workoutDays=0)
    race(dict(plan, op="workout", publish=True, revision=1, items=items))
    mine = call(member, "mine")
    assert len(mine["plans"]) == 2 and "DRAFT" not in str(mine) and "PRIVATE" not in str(mine)
    published = next(x for x in mine["plans"] if x["kind"] == "workout")
    assert published["items"][0]["name"] == "Press"
    entry = dict(**sub, revision=0, day=today)
    call(member, "log", plan=draft, position=1, reps=[8], error=denied, **entry)
    call(member, "log", plan=published["id"], position=1, reps=[8, 9], **entry)
    call(member, "measure", metric="weight", unit="cm", value=70, error="P0422", **entry)
    measure = dict(entry, metric="weight", unit="kg", value=70)
    call(member, "measure", error="P0422", **dict(measure, day=tomorrow))
    call(member, "measure", **measure)
    call(coach, "measure", error=denied, **dict(measure, revision=1))
    call(member, "measure", **dict(measure, revision=1, value=71))
    call(member, "measure", error="P0409", **measure)
    assert coach_metrics() == dict(assigned=1, drafts=0, scheduledWorkouts=1, workoutDays=1)
    history = call(coach, "history", **sub)
    assert len(history["entries"]) == 3 and len(history["plans"]) == 4
    assert len(history["trends"]) == 1 and history["trends"][0]["value"] == 71
    assert "PRIVATE" not in str(history)
    # Simulate the preceding branch day to check deltas and superseded values.
    admin(f"update trainer_assignments set starts_on=starts_on-1 where id='{aid}';")
    yesterday = admin(f"select date '{today}'-1;")
    call(coach, "measure", **dict(measure, day=yesterday, value=72))
    assert call(member, "mine")["trends"][-1]["delta"] == -1
    new = call(owner, "assign", **dict(assign, previous=aid, trainer=grants[replacement]))["id"]
    assert call(coach, "roster") == []
    assert coach_metrics() == dict(assigned=0, drafts=0, scheduledWorkouts=0, workoutDays=0)
    for op in ("notes", "history"):
        call(coach, op, error=denied, **sub)
    call(coach, "note", body="late", error=denied, **sub)
    newsub = dict(sub, assignment=new)
    assert not call(replacement, "notes", **newsub)
    assert not call(replacement, "history", **newsub)["plans"]
    assert len(call(member, "mine")["plans"]) == 2
    call(member, "measure", error=denied, **measure)
    admin(f"update saas_subscriptions set status='expired' where tenant_id='{gym}';")
    for who, op in [(member, "mine"), (replacement, "roster"), (owner, "assignment")]:
        call(who, op, error=denied)
    admin(f"update saas_subscriptions set status='trialing' where tenant_id='{gym}';")
    runtime(f"""select desk_admin('{branch}','{{"op":"remove","id":"{grants[replacement]}"}}');""")
    call(replacement, "roster", error=denied)
    invite(replacement, "trainer")
    assert call(replacement, "roster") == []
    ending = call(owner, "assign", **assign)["id"]
    admin(f"update trainer_assignments set starts_on=starts_on-1,end_exclusive='{today}' where id='{ending}';")
    assert call(coach, "roster") == []
    call(coach, "history", assignment=ending, member="1", error=denied)
    call(owner, "assign", **assign)
    admin(f"update members set status='archived' where tenant_id='{gym}' and member_no='1';")
    call(member, "mine", error=denied)
    assert call(coach, "roster") == []
    admin(f"update members set status='active' where tenant_id='{gym}' and member_no='1';")
    assert call(coach, "roster") == []
    call(owner, "assign", **dict(assign, member="2"))
    admin(f"update members set profile_id='{coach}' where tenant_id='{gym}' and member_no='2';")
    assert not call(coach, "roster")
    assert not call(owner, "assignment", member="2")
    print("Fitness invitations, scope, publication race, history, corrections and revocation passed")
finally:
    admin("".join(f"delete from {table} where tenant_id='{gym}';" for table in
        ["trainer_notes", "fitness_entries", "workout_items", "fitness_plans", "exercises",
         "trainer_assignments", "invitations"]))
    cleanup()
    admin(f"delete from profiles where id in ({people}); delete from auth.users where id in ({people});")
