-- Keep the existing dispatcher, privilege checks and conversion logic intact.
do $migration$
declare
 src text := pg_get_functiondef('gymos.operations(jsonb)'::regprocedure);
 needle text := $old$perform 1 from saas_subscriptions where id=(c->>'subscription')::uuid for update;$old$;
begin
 if array_length(string_to_array(src,needle),1) is distinct from 2 then
   raise exception 'Unexpected linkTrial dispatcher';
 end if;
 execute replace(src,needle,$new$perform 1 from saas_subscriptions s
    join tenants candidate_gym on candidate_gym.id=s.tenant_id
    where s.id=(c->>'subscription')::uuid and candidate_gym.active and s.status='trialing'
    for update of s,candidate_gym;
  if not found then raise sqlstate 'P0409'; end if;
  perform 1 from sales_leads where id=key_id for update;
  -- A trial can expire while waiting for any of the three row locks.
  perform 1 from saas_subscriptions s where s.id=(c->>'subscription')::uuid
    and s.trial_end>clock_timestamp();$new$);
end $migration$;
