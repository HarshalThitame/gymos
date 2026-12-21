set local search_path=gymos,pg_catalog,pg_temp;
alter table memberships add unique(tenant_id,branch_id,member_id,id);

-- All issued amounts are integer INR paise. Corrections create new rows.
create table invoices(
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references tenants,
 branch_id uuid not null, member_id uuid not null, contract uuid not null,
 number bigint generated always as identity, total bigint not null check(total>0),
 currency text not null default 'INR' check(currency='INR'), due_date date not null,
 member_snapshot jsonb not null, created_at timestamptz not null default now(),
 unique(tenant_id,id),unique(tenant_id,number),unique(tenant_id,contract),
 unique(tenant_id,branch_id,member_id,id),
 foreign key(tenant_id,branch_id,member_id,contract) references memberships(tenant_id,branch_id,member_id,id)
);
create index on invoices(tenant_id,branch_id,member_id,number desc);
create index on invoices(tenant_id,due_date);
create table invoice_items(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null references tenants,
 invoice uuid not null,line_no int not null default 1 check(line_no=1),
 description text not null,quantity int not null default 1 check(quantity=1),
 unit_price bigint not null check(unit_price>0),tax bigint not null default 0 check(tax=0),
 terms jsonb not null,created_at timestamptz not null default now(),
 unique(tenant_id,id),unique(tenant_id,invoice,line_no),
 foreign key(tenant_id,invoice) references invoices(tenant_id,id)
);
create table payments(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null references tenants,
 branch_id uuid not null,member_id uuid not null,receipt_no bigint generated always as identity,
 method text not null check(method in ('cash','upi','bank')),
 reference text not null check(length(btrim(reference)) between 1 and 80),
 amount bigint not null check(amount>0),currency text not null default 'INR' check(currency='INR'),
 created_at timestamptz not null default now(),
 unique(tenant_id,id),unique(tenant_id,receipt_no),unique(tenant_id,branch_id,member_id,id),
 foreign key(tenant_id,branch_id,member_id) references members(tenant_id,branch_id,id)
);
create unique index payment_reference on payments(tenant_id,method,lower(btrim(reference)));
create index on payments(tenant_id,branch_id,created_at);
create table payment_allocations(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null references tenants,
 branch_id uuid not null,member_id uuid not null,payment uuid not null,invoice uuid not null,
 amount bigint not null check(amount>0),created_at timestamptz not null default now(),
 unique(tenant_id,id),unique(tenant_id,payment,invoice),unique(tenant_id,invoice,id),
 foreign key(tenant_id,branch_id,member_id,payment) references payments(tenant_id,branch_id,member_id,id),
 foreign key(tenant_id,branch_id,member_id,invoice) references invoices(tenant_id,branch_id,member_id,id)
);
create table refunds(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null references tenants,
 invoice uuid not null,allocation uuid not null,amount bigint not null check(amount>0),
 external_ref text not null check(length(btrim(external_ref)) between 1 and 80),
 reason text not null check(length(btrim(reason)) between 1 and 200),
 created_at timestamptz not null default now(),unique(tenant_id,id),
 foreign key(tenant_id,invoice,allocation) references payment_allocations(tenant_id,invoice,id)
);
create unique index refund_reference on refunds(tenant_id,lower(btrim(external_ref)));
create index on refunds(tenant_id,invoice,allocation);
create table financial_adjustments(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null references tenants,
 invoice uuid not null,signed_delta bigint not null check(signed_delta<>0),
 reason text not null check(length(btrim(reason)) between 1 and 200),
 created_at timestamptz not null default now(),unique(tenant_id,id),
 foreign key(tenant_id,invoice) references invoices(tenant_id,id)
);
create index on financial_adjustments(tenant_id,invoice);
create table invoice_credit(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null references tenants,
 invoice uuid not null,due_date date not null,reason text not null check(length(btrim(reason)) between 1 and 200),
 created_at timestamptz not null default now(),unique(tenant_id,id),unique(tenant_id,invoice),
 foreign key(tenant_id,invoice) references invoices(tenant_id,id)
);
create table expense_categories(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null references tenants,
 name text not null check(length(btrim(name)) between 1 and 50),created_at timestamptz not null default now(),
 unique(tenant_id,id),unique(tenant_id,name)
);
create table expenses(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null references tenants,
 branch_id uuid not null,category uuid not null,amount bigint not null check(amount>0),
 incurred_on date not null,evidence text not null check(length(btrim(evidence)) between 1 and 80),
 reason text not null check(length(btrim(reason)) between 1 and 200),
 created_at timestamptz not null default now(),unique(tenant_id,id),
 foreign key(tenant_id,branch_id) references branches(tenant_id,id),
 foreign key(tenant_id,category) references expense_categories(tenant_id,id)
);
create index on expenses(tenant_id,branch_id,incurred_on);
create index on expenses(tenant_id,category);
create table finance_commands(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null references tenants,
 branch_id uuid not null,actor_id uuid not null references profiles,operation text not null,
 request_key uuid not null,digest bytea not null,outcome jsonb not null,
 created_at timestamptz not null default now(),unique(tenant_id,id),
 unique(tenant_id,actor_id,operation,request_key),
 foreign key(tenant_id,branch_id) references branches(tenant_id,id)
);
create index on finance_commands(tenant_id,branch_id,created_at);
do $$ declare tab text;
begin
 foreach tab in array array['invoices','invoice_items','payments','payment_allocations','refunds',
  'financial_adjustments','invoice_credit','expense_categories','expenses','finance_commands'] loop
  execute format('alter table %I enable row level security',tab);
  execute format('revoke all on %I from public,anon,authenticated,gymos_runtime',tab);
 end loop;
end $$;

-- Compute balance and optimistic revision from immutable facts.
create function invoice_balance(i invoices) returns table(due bigint,net bigint,revision bigint)
 language sql stable set search_path=gymos,pg_catalog,pg_temp as $$
 with entries as (
  select -amount delta,amount paid from payment_allocations where tenant_id=i.tenant_id and invoice=i.id
  union all select amount,-amount from refunds where tenant_id=i.tenant_id and invoice=i.id
  union all select signed_delta,0 from financial_adjustments where tenant_id=i.tenant_id and invoice=i.id
  union all select 0,0 from invoice_credit where tenant_id=i.tenant_id and invoice=i.id
 )
 select (i.total+coalesce(sum(delta),0))::bigint,coalesce(sum(paid),0)::bigint,1+count(*) from entries
$$;
create function prevent_debt_archive() returns trigger language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
begin
 if new.status='archived' and exists(select from invoices i cross join lateral invoice_balance(i) s
   where i.tenant_id=new.tenant_id and i.member_id=new.id and s.due>0)
 then raise sqlstate 'P0409'; end if;
 return new;
end $$;
create trigger archive_balance before update of status on members for each row execute function prevent_debt_archive();

-- Caller holds the member and invoice locks. Never accept an allocation total from the client.
create function reconcile_contract(i invoices) returns void language plpgsql
 set search_path=gymos,pg_catalog,pg_temp as $$
declare m memberships; s record; approval invoice_credit; next_state text;
begin
 select * into strict s from invoice_balance(i);
 if s.due<0 or s.net<0 then raise sqlstate 'P0409'; end if;
 select * into strict m from memberships where tenant_id=i.tenant_id and id=i.contract for update;
 if m.state not in ('pending','credit') then return; end if;
 select * into approval from invoice_credit where tenant_id=i.tenant_id and invoice=i.id;
 if s.due=0 and s.net>0 then next_state:='paid';
 elsif approval.id is not null then next_state:='credit';
 else return; end if;
 if m.state=next_state then return; end if;
 if m.state='pending' and m.start_date<(now() at time zone m.zone)::date then raise sqlstate 'P0409'; end if;
 update memberships set state=next_state,revision=revision+1,updated_at=now()
 where id=m.id returning * into m;
 update members set revision=revision+1,updated_at=now() where tenant_id=i.tenant_id and id=i.member_id;
 perform record_contract(m,next_state,jsonb_build_object('invoice',i.id,'allocated',s.net,
   'due',approval.due_date,'reason',approval.reason));
end $$;

create function finance_view(b uuid,c jsonb) returns jsonb language plpgsql
 set search_path=gymos,pg_catalog,pg_temp as $$
declare g uuid:=scope(); who members; pending jsonb; rows_out jsonb; spending jsonb; summary jsonb;
 owner_access boolean:=allowed(b,'finance.write'); today date; outstanding numeric;
begin
 select (now() at time zone timezone)::date into strict today from branches where tenant_id=g and id=b;
 if owner_access or allowed(b,'reports.branch') then
  select jsonb_build_object(
   'collected',coalesce((select sum(amount) from payments where tenant_id=g and branch_id=b),0),
   'refunded',coalesce((select sum(r.amount) from refunds r join invoices i on i.tenant_id=r.tenant_id
      and i.id=r.invoice where i.tenant_id=g and i.branch_id=b),0),
   'spent',coalesce((select sum(amount) from expenses where tenant_id=g and branch_id=b),0)
  ) into summary;
 end if;
 if owner_access then
  select coalesce(jsonb_agg(q),'[]') into spending from (
   select e.incurred_on,e.amount,e.reason,e.evidence,k.name from expenses e join expense_categories k
    on k.tenant_id=e.tenant_id and k.id=e.category where e.tenant_id=g and e.branch_id=b
    order by e.incurred_on desc,e.created_at desc limit 25) q;
 end if;
 if c?'number' then
  select * into who from members where tenant_id=g and branch_id=b and member_no=c->>'number';
  if not found then raise sqlstate 'P0404'; end if;
  select jsonb_build_object('id',m.id,'revision',m.revision,'terms',m.terms_snapshot,'start',m.start_date)
   into pending from memberships m where m.tenant_id=g and m.member_id=who.id and m.state='pending'
   and not exists(select from invoices where tenant_id=g and contract=m.id);
  select coalesce(sum(s.due),0) into outstanding from invoices i cross join lateral invoice_balance(i) s
   where i.tenant_id=g and i.branch_id=b and i.member_id=who.id;
  select coalesce(jsonb_agg(q),'[]') into rows_out from (
   select i.id,i.number,i.total,i.created_at,i.member_snapshot,k.description,k.tax,
    coalesce(cr.due_date,i.due_date) due_date,cr.id is not null as credited,
    contract_status(m,now()) status,s.due,s.net,s.revision,
    (select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'amount',a.amount,'receipt',p.receipt_no,
       'total',p.amount,'method',p.method,'reference',p.reference,'at',p.created_at,
       'refundable',a.amount-coalesce((select sum(amount) from refunds where tenant_id=g and allocation=a.id),0))
       order by p.receipt_no desc),'[]')
     from payment_allocations a join payments p on p.tenant_id=a.tenant_id and p.id=a.payment
     where a.tenant_id=g and a.invoice=i.id) payments,
    (select coalesce(jsonb_agg(jsonb_build_object('amount',amount,'reference',external_ref,
      'reason',reason,'at',created_at,'allocation',allocation) order by created_at desc),'[]')
     from refunds where tenant_id=g and invoice=i.id) refunds,
    (select coalesce(jsonb_agg(jsonb_build_object('amount',signed_delta,'reason',reason,'at',created_at)
       order by created_at desc),'[]') from financial_adjustments where tenant_id=g and invoice=i.id) adjustments
   from invoices i join memberships m on m.tenant_id=i.tenant_id and m.id=i.contract
   join invoice_items k on k.tenant_id=i.tenant_id and k.invoice=i.id
   left join invoice_credit cr on cr.tenant_id=i.tenant_id and cr.invoice=i.id
   cross join lateral invoice_balance(i) s
   where i.tenant_id=g and i.branch_id=b and i.member_id=who.id
   and (not(c?'before') or i.number<(c->>'before')::bigint)
   order by i.number desc limit 25) q;
 end if;
 return jsonb_build_object('today',today,'owner',owner_access,'summary',summary,'expenses',spending,
  'member',who.id,'name',who.name,'archived',who.status='archived','pending',pending,
  'outstanding',outstanding,'invoices',rows_out);
end $$;

create function finance_command(b uuid,c jsonb,request_id uuid) returns jsonb language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare
 g uuid:=scope(); op text:=c->>'op'; who members; m memberships; i invoices; p payments;
 a payment_allocations; prior finance_commands; fingerprint bytea; result jsonb; target uuid;
 item jsonb; parts jsonb; s record; total bigint:=0; amount_in bigint:=(c->>'amount')::bigint;
 why text:=btrim(c->>'reason'); ref text:=btrim(c->>'reference'); cat uuid; today date;
begin
 if not directory_access(b) or not allowed(b,'payment.collect') or not allowed(b,'contract.write')
 then raise insufficient_privilege; end if;
 if op='list' then return finance_view(b,c); end if;
 if op is null or op not in ('issue','receive','refund','adjust','credit','expense') or request_id is null
 then raise invalid_parameter_value; end if;
 if (op in ('expense','adjust','refund','credit') and not allowed(b,'finance.write'))
   or (op='refund' and not allowed(b,'refunds.write'))
   or (op='credit' and not allowed(b,'override.write')) then raise insufficient_privilege; end if;

 -- One concurrent writer per actor/key, including first use before a row exists.
 perform pg_advisory_xact_lock(hashtextextended(g::text||actor()::text||op||request_id::text,0));
 fingerprint:=sha256(convert_to(b::text||c::text,'UTF8'));
 select * into prior from finance_commands where tenant_id=g and actor_id=actor()
  and operation=op and request_key=request_id;
 if found then
  if prior.digest<>fingerprint then raise sqlstate 'P0409'; end if;
  return prior.outcome;
 end if;
 select (now() at time zone timezone)::date into strict today from branches where tenant_id=g and id=b;
 if op<>'expense' then
  select * into who from members where tenant_id=g and branch_id=b and id=(c->>'member')::uuid for update;
  if not found or who.status<>'active' then raise sqlstate 'P0404'; end if;
 end if;
 if op='issue' then
  select * into m from memberships where tenant_id=g and branch_id=b and member_id=who.id
   and id=(c->>'contract')::uuid for update;
  if not found or m.state<>'pending' or m.revision is distinct from (c->>'revision')::int
    or m.start_date<(now() at time zone m.zone)::date then raise sqlstate 'P0409'; end if;
  insert into invoices(tenant_id,branch_id,member_id,contract,total,due_date,member_snapshot)
   values(g,b,who.id,m.id,(m.terms_snapshot->>'price')::bigint,m.start_date,
     jsonb_build_object('name',who.name,'number',who.member_no)) returning * into i;
  insert into invoice_items(tenant_id,invoice,description,unit_price,terms)
   values(g,i.id,(m.terms_snapshot->>'code')||' v'||(m.terms_snapshot->>'revision'),i.total,m.terms_snapshot);
  target:=i.id;
  result:=jsonb_build_object('number',i.number,'total',i.total);
 elsif op='expense' then
  if (c->>'date')::date>today then raise sqlstate 'P0409'; end if;
  insert into expense_categories(tenant_id,name) values(g,lower(btrim(c->>'category'))) on conflict do nothing;
  select id into strict cat from expense_categories where tenant_id=g and name=lower(btrim(c->>'category'));
  insert into expenses(tenant_id,branch_id,category,amount,incurred_on,evidence,reason)
   values(g,b,cat,amount_in,(c->>'date')::date,ref,why) returning id into target;
 else
  if op='receive' then
   parts:=c->'allocations';
   if (c->>'confirmed')::boolean is distinct from true or jsonb_array_length(parts) not between 1 and 10
    then raise sqlstate 'P0409'; end if;
   insert into payments(tenant_id,branch_id,member_id,method,reference,amount)
    values(g,b,who.id,c->>'method',ref,amount_in) returning * into p;
   target:=p.id;
   result:=jsonb_build_object('receipt',p.receipt_no,'amount',p.amount);
  else parts:=jsonb_build_array(c); end if;
  for item in select value from jsonb_array_elements(parts) order by value->>'invoice' loop
   select * into i from invoices where tenant_id=g and branch_id=b and member_id=who.id
    and id=(item->>'invoice')::uuid for update;
   if not found then raise sqlstate 'P0404'; end if;
   select * into strict s from invoice_balance(i);
   if s.revision is distinct from (item->>'revision')::bigint then raise sqlstate 'P0409'; end if;
   if op='receive' then
    if (item->>'amount')::bigint>s.due then raise sqlstate 'P0409'; end if;
    insert into payment_allocations(tenant_id,branch_id,member_id,payment,invoice,amount)
     values(g,b,who.id,p.id,i.id,(item->>'amount')::bigint);
    total:=total+(item->>'amount')::bigint;
   elsif op='refund' then
    select * into a from payment_allocations where tenant_id=g and invoice=i.id and id=(c->>'allocation')::uuid for update;
    if not found or amount_in+coalesce((select sum(amount) from refunds where tenant_id=g and invoice=i.id
      and allocation=a.id),0)>a.amount then raise sqlstate 'P0409'; end if;
    insert into refunds(tenant_id,invoice,allocation,amount,external_ref,reason)
     values(g,i.id,a.id,amount_in,ref,why) returning id into target;
   elsif op='adjust' then
    insert into financial_adjustments(tenant_id,invoice,signed_delta,reason)
     values(g,i.id,amount_in,why) returning id into target;
   else
    if s.due<=0 or (c->>'due')::date<today or not exists(select from memberships
      where tenant_id=g and id=i.contract and state='pending') then raise sqlstate 'P0409'; end if;
    insert into invoice_credit(tenant_id,invoice,due_date,reason)
     values(g,i.id,(c->>'due')::date,why) returning id into target;
   end if;
   perform reconcile_contract(i);
  end loop;
  if op='receive' and total<>amount_in then raise sqlstate 'P0409'; end if;
 end if;
 result:=coalesce(result,'{}'::jsonb)||jsonb_build_object('id',target);
 insert into audit_logs(tenant_id,actor,action,target) values(g,actor(),'finance.'||op,target);
 insert into finance_commands(tenant_id,branch_id,actor_id,operation,request_key,digest,outcome)
  values(g,b,actor(),op,request_id,fingerprint,result);
 return result;
exception when unique_violation or check_violation then raise sqlstate 'P0409';
end $$;
revoke all on function invoice_balance,prevent_debt_archive,reconcile_contract,finance_view,finance_command
 from public,anon,authenticated,gymos_runtime;
grant execute on function finance_command to gymos_runtime;
