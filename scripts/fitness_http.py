"""Phase D checks using the authenticated local test tenant."""
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo


def verify_fitness(call, owner, trainer, email, member, other, branch):
    def fitness(client, op, status=200, **fields):
        return call(client, "fitness", status, branch=branch, command=dict(op=op, **fields))

    token = call(owner, "invite", branch=branch, email=email, role="trainer")["secret"]
    grant = call(trainer, "accept", token=token)["grants"][0]
    assert grant["role"] == "trainer" and not grant["directory"] and not grant["reports"]
    people = call(owner, "deskAdmin", branch=branch, command={"op": "staff"})["people"]
    key = next(p["id"] for p in people if p["role"] == "trainer")
    today = datetime.now(ZoneInfo("Asia/Kolkata")).date()
    link = fitness(owner, "assign", trainer=key, member="M-001", previous=None,
                   start=str(today), end=str(today + timedelta(days=30)))
    sub = dict(member="M-001", assignment=link["id"])
    assert fitness(trainer, "roster")[0]["member"] == "M-001"
    assert call(trainer,"dashboard",view="trainer",branch=branch)["metrics"]["assigned"]==1
    fitness(trainer, "note", body="PRIVATE", **sub)
    fitness(trainer, "nutrition", revision=0, publish=False, effective=str(today), body="DRAFT", **sub)
    fitness(trainer, "nutrition", revision=1, publish=True, effective=str(today), body="Lunch", **sub)
    mine = fitness(member, "mine")
    assert mine["plans"][0]["body"] == "Lunch" and "PRIVATE" not in str(mine) and "DRAFT" not in str(mine)
    assert not fitness(other, "mine")["plans"]
    assert "PRIVATE" not in str(call(member, "portal"))
    fitness(member, "notes", 403, **sub)
    fitness(owner, "notes", 403, **sub)
    fitness(member, "mine", 400, member="M-002")
    call(trainer, "finance", 403, branch=branch, command={"op": "list", "number": "M-001"})
    exercise = fitness(trainer, "exercise", name="Box squat", instructions="Use a bench")
    plan = fitness(trainer, "workout", revision=0, publish=True, effective=str(today),
                   items=[dict(exercise=exercise["id"], sets=2, reps=10)], **sub)
    fitness(trainer, "log", revision=0, day=str(today), plan=plan["id"], position=1, reps=[10,9], **sub)
    fitness(trainer, "measure", revision=0, day=str(today), metric="weight", unit="kg", value=72, **sub)
    fitness(owner, "end", **sub)
    fitness(trainer, "notes", 403, **sub)
    assert not fitness(trainer, "roster")
    print("Authenticated trainer scope, published plans and private note isolation passed", flush=True)
