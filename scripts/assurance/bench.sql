\set tenant random(1,2000)
\set hot random(1,100)
\set member 0
\if :hot <= 50
\set tenant 1
\set member :client_id
\endif
begin;
select set_config('gymos.host','gym'||:tenant||'.localhost',true),set_config('gymos.actor',md5('actor'||:tenant)::uuid::text,true),set_config('gymos.aal','aal2',true);
