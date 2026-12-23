"""Disposable local owner, expired recovery, worker isolation and replay."""
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import subprocess
import time
from desk_fixture import setup, cleanup, runtime, rejected, admin, gym, branch, second, suffix

def owner(op, **kwargs):
    return json.loads(runtime(f"""select subscription_command('{branch}','{json.dumps(dict(op=op,**kwargs))}');"""))

def post(op, **kwargs):
    data = json.dumps(dict(op=op, **kwargs))
    return runtime(f"set local role gymos_billing; select billing_post('{suffix}','{data}');") == 't'

setup()
try:
    rejected(f"""subscription_command('{second}','{{"op":"read"}}')""","42501")
    rejected(f"billing_work('{suffix}')","42501")
    admin(f"""update saas_subscriptions set status='expired' where tenant_id='{gym}';""")
    assert owner('read')['status']=='restricted'
    assert len(owner('export'))==99
    item=owner('checkout',plan='growth',cycle='annual',account=suffix,providerPlan='plan_test')
    assert item['amount']==799900
    key=item['id']
    work=json.loads(runtime(f"set local role gymos_billing; select billing_work('{suffix}');"))
    assert work['intents'][0]['id']==key and work['events']==[]
    assert post('claim',id=key) and not post('claim',id=key)
    ref="sub_"+suffix
    assert post('attach',id=key,ref=ref,url='https://rzp.io/test')
    payload=json.dumps(dict(kind="subscription.activated",ref=ref))
    assert runtime(f"select billing_receive('{suffix}','replay','evidence','{payload}');")=='t'
    for _ in range(8):
        assert not post("retry",event="replay")
    def replay(digest):
        return subprocess.check_output(["docker","exec","-i","supabase_db_gymos","psql",
            "-U","supabase_admin","-d","postgres","-XqAt","-v","account="+suffix,
            "-v","receipt=replay","-v","digest="+digest],text=True,
            input=Path("scripts/assurance/replay.sql").read_text()).strip()
    assert replay("wrong")=="0" and replay("evidence")=="1" and replay("evidence")=="0"
    assert post("sync",id=key,ref=ref,status="active",event="replay")
    assert owner('read')['cap']==0
    receive=f"select billing_receive('{suffix}','evt','digest','{{}}');"
    assert runtime(receive+receive)=='t\nt'
    assert runtime(receive.replace('digest','changed'))=='f'
    assert runtime(receive.replace('evt','outage'))=='t'
    assert not post('retry',event='outage')
    assert admin(f"select attempts=1 and retry_at>now() from webhook_events where account='{suffix}' and event_id='outage';")=='t'
    now=int(time.time())
    fields=dict(id=key,ref=ref,payment='pay_'+suffix,invoice='inv_'+suffix,amount=799900,start=now-10,end=now+31535990)
    assert not post('paid',**{**fields,'amount':1})
    for invalid in [None, now+86400, now+400*86400]:
        assert not post('paid', **dict(fields, end=invalid))
    assert owner('read')['cap']==0
    assert admin(f"select count(*) from saas_invoices where tenant_id='{gym}';")=='0'
    with ThreadPoolExecutor(2) as pool:
        assert all(pool.map(lambda event:post('paid',event=event,**fields),['evt','evt']))
    assert post('paid',**fields)
    assert admin(f"select count(*) from saas_payments where tenant_id='{gym}';")=='1'
    assert owner('read')['cap']==300
    assert post('paid',**{**fields,'payment':'pay_old'+suffix,'invoice':'inv_old'+suffix,'start':now-31536010,'end':now-10})
    assert owner('read')['cap']==300
    # Simulate elapsed service time on the disposable fixture.
    for invoice in ['inv_old'+suffix, 'inv_'+suffix]:
        admin(f"""update saas_invoices set starts=starts-interval '365 days', ends=ends-interval '365 days'
            where id='{invoice}';""")
    admin(f"update saas_subscriptions set paid_until=to_timestamp({now}-10) where tenant_id='{gym}';")
    assert post('sync',id=key,ref=ref,status='halted')
    assert owner('read')['status']=='restricted' and len(owner('export'))==99
    renewed=dict(fields, payment='pay_next'+suffix, invoice='inv_next'+suffix)
    assert post('paid', **renewed)
    assert post('paid', **renewed)
    assert owner('read')['status']=='active' and owner('read')['cap']==300
    assert admin(f"""select count(*)=3 and sum(p.amount)=2399700 and bool_and(f.amount=p.amount)
        from saas_invoices f join saas_payments p on p.invoice=f.id where f.tenant_id='{gym}';""")=='t'
    assert owner('cancel',id=key,reason='Change plan')['requested']
    assert post('cancelled',id=key,ref=ref)
    assert post('sync',id=key,ref=ref,status='pending')
    assert owner('read')['status']=='past_due'
    assert post('sync',id=key,ref=ref,status='cancelled')
    assert owner('read')['cap']==300
    rejected(f'''subscription_command('{branch}','{{"op":"checkout","plan":"starter","cycle":"monthly"}}')''')
    admin(f"""update saas_subscriptions set paid_until=to_timestamp({now}-1) where tenant_id='{gym}';
      update saas_invoices set ends=to_timestamp({now}-1) where id='inv_next{suffix}';
      insert into members(tenant_id,branch_id,member_no,name,normalized_phone)
      select '{gym}','{branch}',i::text,'Example','+919000000001' from generate_series(100,101) i;""")
    assert owner('read')['cap']==0
    new=owner('checkout',plan='starter',cycle='monthly',account=suffix,providerPlan='plan_test')['id']
    assert post('claim',id=new)
    assert post('attach',id=new,ref=ref+'b',url='https://rzp.io/test')
    base=dict(id=new,ref=ref+'b',payment='pay_b'+suffix,invoice='inv_b'+suffix,amount=49900,start=now,end=now+2592000)
    advance=dict(base, payment='pay_nextb'+suffix,invoice='inv_nextb'+suffix,start=base['end'],end=base['end']+2678400)
    assert not post('paid',**advance)
    assert owner('read')['cap']==0
    assert post('paid',**base)
    assert post('sync',id=new,ref=ref+'b',status='pending')
    assert not post('paid',**dict(advance,start=advance['start']+1))
    assert not post('paid',**dict(advance,start=advance['start']-1))
    assert owner('read')['status']=='past_due'
    assert post('paid',**advance)
    assert post('paid',**advance)
    assert owner('read')['status']=='active'
    assert admin(f"""select paid_until=to_timestamp({advance['end']}) and
      (select count(*) from saas_invoices where intent='{new}')=2
      from saas_subscriptions where tenant_id='{gym}';""")=='t'
    assert owner('read')['cap']==100 and owner('read')['used']==101
    attempted=json.loads(runtime(f"""select directory_change('{branch}','create',
      '[{{"member_no":"X","name":"New User","phone":"+919000000012","status":"active"}}]',true);"""))
    assert attempted['issues'][0]['message']=='Member limit exceeded'
    for _ in range(2):
        assert post('refund',payment='pay_b'+suffix,reversal='rfnd_'+suffix,amount=49900)
    assert not post('refund',payment='pay_b'+suffix,reversal='rfnd_'+suffix,amount=1)
    assert not post('refund',payment='pay_b'+suffix,reversal='rfnd_zero'+suffix,amount=0)
    assert owner('read')['status']=='review' and owner('read')['cap']==0
    assert admin(f"select count(*) from saas_reversals where tenant_id='{gym}';")=='1'
    def drain(_):
        return int(runtime(f"set local role gymos_billing; select billing_completed('{suffix}');"))
    size=int(admin(f"select count(*) from billing_outbox where tenant_id='{gym}';"))
    with ThreadPoolExecutor(2) as pool:
        assert sum(pool.map(drain,range(2)))==size>0 and drain(0)==0
    assert admin(f"select bool_and(disposition='matched') from billing_outbox where tenant_id='{gym}';")=='t'
    report=admin(f"""select jsonb_agg(jsonb_build_object('id',id,'paise',amount,'currency','INR')) from (
        select id,amount from saas_payments where tenant_id='{gym}' union all
        select id,-amount from saas_reversals where tenant_id='{gym}') entries;""")
    def reconcile(data):
        return runtime(f"set local role gymos_billing; select reconcile_settlement('{suffix}',(now() at time zone 'Asia/Kolkata')::date,'{data}');")
    assert int(reconcile("[]"))>0 and reconcile(report)=="0"
    print("Billing isolation, recovery, replay, ordering, downgrade and reversal passed")
finally:
    admin(f"delete from webhook_events where account='{suffix}';"+''.join(
        f"delete from {table} where tenant_id='{gym}';" for table in
        ['billing_outbox','saas_reversals','saas_payments','saas_invoices','billing_intents']))
    cleanup()
