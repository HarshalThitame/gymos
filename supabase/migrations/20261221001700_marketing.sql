set local search_path=gymos,pg_catalog,pg_temp;

alter table sales_leads add column callback_consent_at timestamptz;
create index sales_web_contact on sales_leads(contact,created_at desc)
 where callback_consent_at is not null;

-- Public intake can only queue a qualified call. No query or update by phone.
create function request_demo(g text,city_name text,phone text,needs text,channel text)
 returns void language plpgsql security definer set search_path=gymos,pg_catalog,pg_temp as $$
begin
 if current_setting('gymos.host',true) is distinct from '@marketing'
    or channel is null or channel not in ('demo','contact')
    or coalesce(phone,'') !~ '^[+]91[6-9][0-9]{9}$'
    or coalesce(length(trim(g)),0) not between 2 and 100
    or coalesce(length(trim(city_name)),0) not between 2 and 80
    or coalesce(length(trim(needs)),0) not between 5 and 400 then
  raise insufficient_privilege;
 end if;
 perform pg_advisory_xact_lock(hashtextextended('callback:'||phone,0));
 if not exists(select from sales_leads where contact=phone and callback_consent_at is not null
   and created_at>now()-interval '24 hours' and source='web-'||channel) then
  insert into sales_leads(gym,city,contact,requirements,source,followup_at,callback_consent_at)
   values(g,city_name,phone,needs,'web-'||channel,now()+interval '1 day',now());
 end if;
end $$;
revoke all on function request_demo(text,text,text,text,text) from public,anon,authenticated;
grant execute on function request_demo(text,text,text,text,text) to gymos_runtime;
