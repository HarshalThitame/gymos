-- Only for the network-isolated restore fixture. Reuse the synthetic WebP.
begin;
set local search_path=gymos,pg_catalog;
insert into gym_websites(tenant_id,branch_id,revision,draft)
select tenant_id,id,3,jsonb_build_object('logo',uri,'cover',uri,'gallery',uri,'name','draft')
from branches join (
 select tenant_id,'data:image/webp;base64,'||replace(encode(logo_webp,'base64'),chr(10),'') uri
 from tenant_settings where tenant_id=md5('gym1')::uuid and octet_length(logo_webp)>0
) assets using(tenant_id)
on conflict (tenant_id) do update set revision=excluded.revision,draft=excluded.draft;
insert into website_versions(tenant_id,revision,content)
select tenant_id,n,draft||jsonb_build_object('name','published-'||n)
from gym_websites cross join generate_series(1,2) n where tenant_id=md5('gym1')::uuid;
update gym_websites set published=2 where tenant_id=md5('gym1')::uuid;
select 1 / count(*) from gym_websites where published=2 and tenant_id=md5('gym1')::uuid;
commit;
