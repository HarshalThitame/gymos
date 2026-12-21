-- Run only inside the disposable pilot transaction after its totals have been verified.
-- Synthetic 25% chosen solely for exact integer arithmetic.
update tenant_settings set inclusive_tax_bps=2500,tax_policy_ref='fixture-v1'
 where tenant_id=(select id from tenants where slug='pilot-growth');
set local role gymos_runtime;
set local gymos.host='pilot-growth.localhost';
select set_config('gymos.actor',md5('pilot2')::uuid::text,true);
do $$
declare b uuid; plan_key uuid; roster jsonb;
begin
 select id into strict b from branches;
 select (contract_command(b,'{"op":"list","number":"M2"}')) into roster;
 select (contract_command(b,'{"op":"plan","code":"TAXTEST","revision":0,"unit":"months","duration":1,"price":100003}')->>'id')::uuid into plan_key;
 perform contract_command(b,jsonb_build_object('op','start','member',roster->>'member',
  'plan',plan_key,'revision',roster->'revision'));
end $$;
reset role;
update tenant_settings set inclusive_tax_bps=0,tax_policy_ref='fixture-v2'
 where tenant_id=(select id from tenants where slug='pilot-growth');
set local role gymos_runtime;
do $$
declare b uuid; ledger jsonb;
begin
 select id into strict b from branches;
 ledger:=finance_command(b,'{"op":"list","number":"M2"}',null);
 assert ledger#>>'{pending,terms,inclusiveTax,policy}'='fixture-v1';
 perform finance_command(b,jsonb_build_object('op','issue','member',ledger->>'member',
  'contract',ledger#>>'{pending,id}','revision',1),gen_random_uuid());
 ledger:=finance_command(b,'{"op":"list","number":"M2"}',null);
 assert ledger#>>'{invoices,0,total}'='100003';
 assert ledger#>>'{invoices,0,due}'='100003';
 assert ledger#>>'{invoices,0,tax}'='20001';
end $$;
reset role;
