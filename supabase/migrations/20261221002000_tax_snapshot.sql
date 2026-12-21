-- Internal ledger only. No tenant is opted in by this migration.
set local search_path=gymos,pg_catalog,pg_temp;
alter table tenant_settings
 add column inclusive_tax_bps integer check(inclusive_tax_bps between 0 and 10000),
 add column tax_policy_ref text check(length(trim(tax_policy_ref)) between 1 and 80),
 add constraint tax_policy_pair check((inclusive_tax_bps is null)=(tax_policy_ref is null));

create function freeze_membership_tax() returns trigger
 language plpgsql security definer set search_path=gymos,pg_catalog,pg_temp as $$
declare rate integer; policy text; gross bigint;
begin
 select inclusive_tax_bps,tax_policy_ref into rate,policy from tenant_settings where tenant_id=new.tenant_id;
 new.terms_snapshot:=new.terms_snapshot-'inclusiveTax';
 if rate is not null then
  gross:=(new.terms_snapshot->>'price')::bigint;
  if gross is null or gross not between 1 and 1000000000 then raise invalid_parameter_value; end if;
  new.terms_snapshot:=new.terms_snapshot||jsonb_build_object('inclusiveTax',
    jsonb_build_object('bps',rate,'policy',policy,'paise',round(gross::numeric*rate/(10000+rate))::bigint));
 end if;
 return new;
end $$;
revoke all on function freeze_membership_tax() from public,anon,authenticated,gymos_runtime;
create trigger freeze_membership_tax before insert on memberships
 for each row execute function freeze_membership_tax();

alter table invoice_items drop constraint invoice_items_tax_check,
 add constraint invoice_tax_snapshot check(
  tax between 0 and unit_price and
  case when terms ? 'inclusiveTax' then
   coalesce((terms#>>'{inclusiveTax,bps}')::integer between 0 and 10000
    and length(trim(terms#>>'{inclusiveTax,policy}')) between 1 and 80
    and unit_price=(terms->>'price')::bigint
    and tax=(terms#>>'{inclusiveTax,paise}')::bigint
    and tax=round(unit_price::numeric*(terms#>>'{inclusiveTax,bps}')::integer/
     (10000+(terms#>>'{inclusiveTax,bps}')::integer)),false)
  else tax=0 end
 );

create function apply_invoice_tax() returns trigger
 language plpgsql set search_path=gymos,pg_catalog,pg_temp as $$
begin
 new.tax:=coalesce((new.terms#>>'{inclusiveTax,paise}')::bigint,0);
 return new;
end $$;
revoke all on function apply_invoice_tax() from public,anon,authenticated,gymos_runtime;
create trigger apply_invoice_tax before insert on invoice_items
 for each row execute function apply_invoice_tax();
