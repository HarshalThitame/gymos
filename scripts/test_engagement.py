"""Isolated role and delivery checks. Never target hosted data."""
import json
import subprocess
from concurrent.futures import ThreadPoolExecutor
import time
from desk_fixture import actor, admin, branch, cleanup, gym, host, rejected, runtime, second, setup, suffix
from local_auth import settings

def lead(**fields):
    return f"lead_command('{branch}','{json.dumps(fields)}')"

def mail(expr):
    return subprocess.check_output(["docker","exec","-i","supabase_db_gymos","psql","-U","supabase_admin","-d","postgres","-XqAt","-v","ON_ERROR_STOP=1"],
        text=True,input="begin; set local search_path=gymos,pg_catalog; set local role gymos_mail; select "+expr+";commit;").strip()

def schedule():
    count = mail("queue_renewals()")
    admin(f"update notification_jobs set run_at=now() where tenant_id='{gym}' and state='queued' and attempt=0;")
    return count

def state():
    return admin(f"select state from notification_jobs where tenant_id='{gym}';")

def reset():
    admin(f"delete from email_receipts where provider_id in (select provider_id from notification_jobs where tenant_id='{gym}'); delete from notification_jobs where tenant_id='{gym}';")

try:
    setup()
    assert admin("select count(*) from notification_jobs;")=="0"
    assert admin("select status from mail_capacity;")=="paused"
    admin("update mail_budget set daily_cap=100,monthly_cap=100,reviewed_at=now(),expires_at=now()+interval '1 hour';")
    allocated=True
    rejected(lead(op="list"),"42501")
    rejected("queue_renewals()","42501")
    rejected("(select count(*) from notification_preferences)","42501")
    admin(f"""update saas_subscriptions set plan_id=(select id from saas_plans where code='growth') where tenant_id='{gym}';
    insert into website_versions(tenant_id,revision,content) values('{gym}',1,'{{}}');
    update gym_websites set published=1 where tenant_id='{gym}';
    select website_enquire('{host}',1,'+919000000001','Tour');""")
    rejected("lead_command('"+second+"','{\"op\":\"list\"}')","42501")
    inbox=json.loads(runtime("select "+lead(op="list")+";"))
    assert len(inbox["items"])==1
    fields=dict(op="update",id=inbox["items"][0]["id"],revision=1,stage="contacted",note="Call",assignee=inbox["staff"][0]["id"])
    fields["due"]=admin("select now()+interval '1 day';")
    rejected(lead(**dict(fields,assignee=second)),"P0422")
    rejected(lead(**dict(fields,stage="converted")),"P0422")
    for i,stage in enumerate(["contacted","visit","converted"],1):
        result=json.loads(runtime("select "+lead(**dict(fields,revision=i,stage=stage))+";"))
        assert len(result["items"][0]["history"])==i
        rejected(lead(**fields))
    assert result["items"][0]["due_at"] is None
    admin(f"""update members set profile_id='{actor}' where tenant_id='{gym}' and member_no='1';
    update tenant_users set role_id=(select id from roles where code='member') where tenant_id='{gym}';
    insert into membership_plans(tenant_id,branch_id,code,revision,unit,duration,price) values('{gym}','{branch}','TEST',1,'days',30,5000);
    insert into memberships(tenant_id,branch_id,member_id,plan_id,terms_snapshot,zone,anchor,start_date,end_exclusive,state)
    select m.tenant_id,m.branch_id,m.id,p.id,'{{}}','Asia/Kolkata',1,current_date-5,(now() at time zone 'Asia/Kolkata')::date+7,'paid'
    from members m join membership_plans p on m.tenant_id=p.tenant_id where m.tenant_id='{gym}' and m.member_no='1';""")
    rejected(lead(op="list"),"42501")
    assert schedule()=="0"
    runtime("select reminder_preference(true);")
    with ThreadPoolExecutor(2) as pool:
        assert sorted(pool.map(lambda _:schedule(),range(2)))==["0","1"]
    runtime("select reminder_preference(false);")
    assert state()=="cancelled"
    reset()
    runtime("select reminder_preference(true);")
    assert schedule()=="1"
    job=mail("claim_renewal()")
    # Hold the same member lock as qualification, then commit renewal while the worker waits.
    def renew():
        admin(f"""select id from members where tenant_id='{gym}' and member_no='1' for update;
        insert into memberships(tenant_id,branch_id,member_id,plan_id,terms_snapshot,zone,anchor,start_date,end_exclusive,state)
        select tenant_id,branch_id,member_id,plan_id,terms_snapshot,zone,anchor,end_exclusive,end_exclusive+30,'paid'
        from memberships where tenant_id='{gym}';
        select pg_sleep(1.5);""")
    with ThreadPoolExecutor(2) as pool:
        renewal=pool.submit(renew)
        for _ in range(15):
            if not admin(f"select id from members where tenant_id='{gym}' and member_no='1' for update skip locked;"):
                break
            time.sleep(0.03)
        else:
            raise AssertionError("Renewal lock not observed")
        assert not mail(f"prepare_renewal('{job}')") and state()=="cancelled"
        renewal.result()
    assert schedule()=="0"
    admin(f"delete from memberships where tenant_id='{gym}' and start_date>current_date;")
    reset()
    assert schedule()=="1"
    mail("claim_renewal()")
    admin(f"update notification_jobs set lease_until=now() where tenant_id='{gym}';")
    assert schedule()=="0" and state()=="uncertain"
    reset()
    assert schedule()=="1"
    subprocess.run(["node","scripts/check_renewals.mjs"],input=json.dumps([settings()["DB_URL"],gym,suffix+"@example.invalid"]),text=True,check=True)
    assert state()=="bounced"
    admin(f"update memberships set end_exclusive=(now() at time zone 'Asia/Kolkata')::date+1 where tenant_id='{gym}';")
    assert schedule()=="0"
    rejected("reminder_preference(true)","P0422")
    reset()
    assert schedule()=="1"
    assert admin(f"select days_before from notification_jobs where tenant_id='{gym}';")=="1"
    job=mail("claim_renewal()")
    runtime("select reminder_preference(false);")
    assert not mail(f"prepare_renewal('{job}')") and state()=="cancelled"
    runtime("select reminder_preference(true);")
    reset()
    assert schedule()=="1"
    job=mail("claim_renewal()")
    admin(f"update memberships set end_exclusive=end_exclusive+2 where tenant_id='{gym}';")
    assert not mail(f"prepare_renewal('{job}')") and state()=="cancelled"

    reset()
    admin(f"update memberships set end_exclusive=(now() at time zone 'Asia/Kolkata')::date+1 where tenant_id='{gym}';")
    assert schedule()=="1"
    job=mail("claim_renewal()")
    admin(f"update memberships set state='cancelled',cancelled_on=(now() at time zone zone)::date where tenant_id='{gym}';")
    assert not mail(f"prepare_renewal('{job}')") and state()=="cancelled"
    print("Lead scope, transitions, consent, dedup, renewal, lease, retry, Mailpit and bounce passed")
finally:
    if globals().get("allocated"):
        admin("update mail_budget set daily_cap=0,monthly_cap=0,reviewed_at=null,expires_at=null;")
    cleanup()
