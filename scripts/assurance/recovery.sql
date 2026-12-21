set search_path=gymos,pg_catalog;
set plpgsql.check_asserts=on;
do $$ begin
 assert (select count(*) from members)=2099;
 assert not exists(select from invoices i left join payment_allocations a on a.invoice=i.id
   where i.total is distinct from a.amount or a.tenant_id<>i.tenant_id);
 assert not exists(select from payments p left join payment_allocations a on a.payment=p.id
   where p.amount is distinct from a.amount or a.tenant_id<>p.tenant_id);
 assert not exists(select from session_hosts);
end $$;
begin;
set local role gymos_runtime;
set local gymos.aal='aal2';
do $$ declare n integer;
begin
 for n in 1..5 loop
  perform set_config('gymos.host','gym'||n||'.localhost',true);
  perform set_config('gymos.actor',md5('actor'||n)::uuid::text,true);
  if n in (2,3,4) then
   assert not exists(select from members);
   assert not exists(select from grants_for_actor());
  else
   assert (select count(*) from members where member_no='0' and name='gym'||n)=1;
   assert not exists(select from members where name<>'gym'||n);
  end if;
 end loop;
end $$;
rollback;
