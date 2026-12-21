-- Only the loopback review gyms. Never replace a user-edited site.
set local search_path=gymos,pg_catalog;
set local gymos.aal='aal2';
do $$
declare x record; fields jsonb;
begin
 for x in select t.slug,w.branch_id,u.profile_id,w.revision from gym_websites w
  join tenants t on t.id=w.tenant_id join tenant_users u on u.tenant_id=t.id
  join roles r on r.id=u.role_id join demo_gyms d on d.owner_id=u.profile_id and d.slug=t.slug
  where r.code='owner' and t.slug in ('demo-forge','demo-peak') and w.revision=1 loop
  perform set_config('gymos.host',x.slug||'.localhost',true);
  perform set_config('gymos.actor',x.profile_id::text,true);
  fields:=jsonb_build_object('theme',case when x.slug='demo-forge' then 'Performance' else 'Luxury' end,
   'description','Local demo only. Explore coaching, open gym hours and small group training.',
   'phone','9000000000','trainers','Sample coach · Strength and mobility',
   'hours','Monday to Saturday · 6 am to 10 pm','plans',case when x.slug='demo-forge' then '30 days · ₹1,299' else '30 days · ₹1,599' end);
  perform website_command(x.branch_id,jsonb_build_object('op','save','revision',1,'fields',fields));
  perform website_command(x.branch_id,'{"op":"publish","revision":2}');
  perform website_enquire(x.slug||'.localhost',3,'+919000000001','Sample enquiry about monthly plans');
  perform website_enquire(x.slug||'.localhost',3,'+919000000002','Sample enquiry about a morning visit');
 end loop;
end $$;
