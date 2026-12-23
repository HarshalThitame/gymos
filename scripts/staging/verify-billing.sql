-- Staging infrastructure only. Install once after Vault provisioning.
begin;
do $$ begin
 if current_setting('gymos.enable_test_verification',true) is distinct from 'rvgwcajtzkzjhgdzggum'
 or not exists(select from vault.decrypted_secrets where name='gymos_verify_tick'
 and decrypted_secret ~ '^[a-f0-9]{64}$') then raise exception 'Missing staging prerequisites'; end if;
end $$;
create schema gymos_verify;
revoke all on schema gymos_verify from public,anon,authenticated;
create role gymos_verify_worker login noinherit nobypassrls;
grant usage on schema gymos_verify to gymos_verify_worker;
create table gymos_verify.runs(
 nonce uuid primary key, task text not null check(task in ('billing','settlement')),
 issued timestamptz not null default clock_timestamp(), request_id bigint,
 started timestamptz, receipt uuid, completed timestamptz, issues integer,
 outcome text check(outcome in ('verified','mismatch','unavailable'))
);
alter table gymos_verify.runs enable row level security;
create index verify_recent on gymos_verify.runs(issued);
create function gymos_verify.wake(kind text) returns bigint language plpgsql security definer
 set search_path=pg_catalog,pg_temp as $$
declare n uuid:=gen_random_uuid(); secret text; request bigint;
begin
 perform pg_advisory_xact_lock(290033);
 delete from gymos_verify.runs where issued<now()-interval '31 days';
 if exists(select from gymos_verify.runs where task=kind and issued>now()-interval '90 seconds') then return null; end if;
 select decrypted_secret into strict secret from vault.decrypted_secrets where name='gymos_verify_tick';
 insert into gymos_verify.runs(nonce,task) values(n,kind);
 request:=net.http_post(url:='https://rvgwcajtzkzjhgdzggum.supabase.co/functions/v1/verify-billing',
 headers:=jsonb_build_object('Content-Type','application/json','x-gymos-nonce',n::text,
 'x-gymos-scheduler',encode(extensions.hmac('gymos:verify-tick:'||n::text,secret,'sha256'),'hex')),
 body:='{}'::jsonb,timeout_milliseconds:=55000);
 update gymos_verify.runs set request_id=request where nonce=n;
 return request;
end $$;

create function gymos_verify.take(n uuid,acct text) returns jsonb language plpgsql security definer
 set search_path=pg_catalog,pg_temp as $$
declare ticket gymos_verify.runs; records jsonb; months jsonb;
begin
 update gymos_verify.runs set receipt=gen_random_uuid(),started=clock_timestamp()
 where nonce=n and started is null and issued>clock_timestamp()-interval '60 seconds'
 returning * into ticket;
 if not found then return null; end if;
 if not exists(select from gymos.billing_intents where account=acct)
 or exists(select from gymos.billing_intents where account<>acct) then raise exception 'Account mismatch'; end if;
 select jsonb_agg(jsonb_build_object('intent',b.id,'ref',b.provider_ref,'plan',b.provider_plan,
  'state',b.state,'amount',b.amount,'invoice',i.id,'payment',p.id,
  'start',extract(epoch from i.starts),'end',extract(epoch from i.ends),
  'consistent',coalesce(i.amount=b.amount and p.amount=b.amount and not exists(
   select from gymos.saas_reversals r where r.tenant_id=p.tenant_id and r.payment=p.id),false)))
 into records from gymos.billing_intents b
 left join gymos.saas_invoices i on i.intent=b.id and i.tenant_id=b.tenant_id
 left join gymos.saas_payments p on p.invoice=i.id and p.tenant_id=i.tenant_id
 where b.account=acct;
 select jsonb_agg(to_char(m,'YYYY-MM') order by m) into months from generate_series(
  (select date_trunc('month',min(created_at) at time zone 'Asia/Kolkata') from gymos.billing_intents where account=acct),
  date_trunc('month',now() at time zone 'Asia/Kolkata'),interval '1 month') m;
 return jsonb_build_object('task',ticket.task,'receipt',ticket.receipt,'records',records,'months',months);
end $$;

create function gymos_verify.finish(n uuid,proof uuid,problems integer) returns boolean
 language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare kind text;
begin
 if problems<0 then raise exception 'Invalid count'; end if;
 update gymos_verify.runs set completed=clock_timestamp(),receipt=null,issues=problems,
 outcome=case when problems is null then 'unavailable' when problems=0 then 'verified' else 'mismatch' end
 where nonce=n and receipt=proof and completed is null and started>clock_timestamp()-interval '55 seconds'
 returning task into kind;
 if not found then return false; end if;
 insert into gymos.automation_status(task,issues) values(kind,coalesce(problems,1))
 on conflict(task) do update set completed=excluded.completed,issues=excluded.issues;
 return true;
end $$;
revoke all on all functions in schema gymos_verify from public,anon,authenticated;
grant execute on function gymos_verify.take(uuid,text),gymos_verify.finish(uuid,uuid,integer) to gymos_verify_worker;
commit;
