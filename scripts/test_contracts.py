"""Local contract transition and isolation tests."""
import json
from datetime import date, timedelta
from concurrent.futures import ThreadPoolExecutor
from desk_fixture import setup, cleanup, command, admin, runtime, rejected, view, branch, second, gym

try:
    setup()
    admin("""do $$ begin
      assert term_end('2027-01-31','months',1,31)='2027-02-28';
      assert term_end('2027-02-28','months',1,31)='2027-03-31';
      assert term_end('2028-01-31','months',1,31)='2028-02-29';
      assert term_end('2028-02-28','days',2,28)='2028-03-01';
    end $$;""")
    rejected(f"contract_command('{second}','{{\"op\":\"list\"}}')","42501")
    rejected("qualify_contract(null,0,null,null)","42501")
    rejected("1 from memberships","42501")
    plan = command("plan",code="BASE",revision=0,unit="months",duration=1,price=10000)["id"]
    mid = view()["member"]
    first = command("start",member=mid,plan=plan,revision=1)["id"]
    assert view()["periods"][0]["status"]=="pending"
    rejected(f"""directory_change('{branch}','archive','[{{"id":"{mid}","revision":2}}]',true)""")
    admin(f"""do $$ declare m memberships; begin
      begin perform qualify_contract('{first}',9999,null,null); assert false;
      exception when insufficient_privilege then null; end;
      perform qualify_contract('{first}',10000,null,null);
      select * into m from memberships where id='{first}';
      assert contract_status(m,m.start_date::timestamp at time zone m.zone - interval '1 second')='scheduled';
      assert contract_status(m,m.end_exclusive::timestamp at time zone m.zone)='expired';
      m.zone:='America/New_York'; m.start_date:='2027-03-14'; m.end_exclusive:='2027-03-15';
      assert contract_status(m,'2027-03-15 03:59:59Z')='active';
      assert contract_status(m,'2027-03-15 04:00Z')='expired';
    end $$;""")
    assert view()["periods"][0]["status"]=="active"
    latest = command("plan",code="BASE",revision=1,unit="days",duration=15,price=20000)["id"]
    def renew(plan_id):
        payload=json.dumps(dict(op="start",member=mid,revision=3,plan=plan_id))
        return runtime(f"""do $$ begin
          perform contract_command('{branch}','{payload}');
          exception when sqlstate 'P0409' then null; end $$;""")
    renew(plan)
    assert len(view()["periods"])==1
    with ThreadPoolExecutor(max_workers=2) as workers:
        list(workers.map(renew,[latest,latest]))
    queued, original=view()["periods"]
    assert original["terms"]["price"]==10000 and queued["status"]=="pending"
    admin(f"""update tenant_users set role_id=(select id from roles where code='reception') where tenant_id='{gym}';
      do $$ begin
      begin perform qualify_contract('{queued["id"]}',1,current_date+5,'credit'); assert false;
      exception when insufficient_privilege then null; end;
      end $$;""")
    rejected(f"""contract_command('{branch}','{{"op":"plan"}}')""","42501")
    admin(f"""update tenant_users set role_id=(select id from roles where code='owner') where tenant_id='{gym}';
      select qualify_contract('{queued["id"]}',0,current_date+10,'fixture');""")
    assert view()["periods"][0]["status"]=="scheduled"
    forbidden_cancel=json.dumps(dict(op="cancel",member=mid,id=first,revision=5,reason="queued"))
    rejected(f"contract_command('{branch}','{forbidden_cancel}')")
    command("freeze",member=mid,id=first,revision=5,days=45,reason="travel")
    shifted, paused=view()["periods"]
    assert paused["status"]=="frozen"
    assert date.fromisoformat(shifted["start_date"])==date.fromisoformat(queued["start_date"])+timedelta(days=45)
    assert date.fromisoformat(shifted["start_date"])==date.fromisoformat(paused["last_day"])+timedelta(days=1)
    admin(f"""do $$ declare m memberships; begin
      select * into m from memberships where id='{first}';
      assert contract_status(m,'{paused["resumes"]}'::date::timestamp at time zone m.zone)='active';
    end $$;""")
    command("resume",member=mid,id=first,revision=6,reason="back")
    assert view()["periods"][0]["start_date"]==queued["start_date"]
    command("cancel",member=mid,id=queued["id"],revision=7,reason="changed")
    command("cancel",member=mid,id=first,revision=8,reason="closed")
    assert all(x["status"]=="cancelled" for x in view()["periods"])
    # Simulate a lapsed period in a second disposable account.
    second_member=command("list",number="2")["member"]
    prior=command("start",member=second_member,plan=latest,revision=1)["id"]
    admin(f"""select qualify_contract('{prior}',20000,null,null);
      update memberships set start_date=start_date-20,end_exclusive=end_exclusive-20 where id='{prior}';""")
    record=command("list",number="2")
    assert record["periods"][0]["status"]=="expired"
    command("start",member=second_member,plan=latest,revision=record["revision"])
    assert command("list",number="2")["periods"][0]["start_date"]==record["today"]
    admin(f"update saas_subscriptions set status='expired' where tenant_id='{gym}';")
    rejected(f"""contract_command('{branch}','{{"op":"list"}}')""","42501")
    print("Contract scope, clock, evidence, race, shift, resume and cancellation passed")
finally:
    cleanup()
