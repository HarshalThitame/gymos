set local search_path=gymos,pg_catalog,pg_temp;
-- A missing plan is not a grant. Only the initial provisioning transaction
-- creates the first branch before the subscription row exists.
create or replace function gate_trial_invite() returns trigger language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
begin
 if trial_limit(new.tenant_id,'branches')=0 then raise exception 'inactive trial'; end if;
 return new;
end $$;

create function gate_branch_capacity() returns trigger language plpgsql security definer
 set search_path=gymos,pg_catalog,pg_temp as $$
declare used_count int;
begin
 if not new.active then return new; end if;
 perform 1 from tenants where id=new.tenant_id for update;
 select count(*) into used_count from branches
 where tenant_id=new.tenant_id and active and id<>new.id;
 if exists(select from saas_subscriptions where tenant_id=new.tenant_id)
 and used_count>=trial_limit(new.tenant_id,'branches') then
  raise sqlstate 'P0422' using message='branch limit reached';
 end if;
 return new;
end $$;
revoke all on function gate_branch_capacity() from public,anon,authenticated,gymos_runtime;
create trigger branch_capacity before insert or update of active,tenant_id on branches
 for each row execute function gate_branch_capacity();
