\set ON_ERROR_STOP on
begin;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
insert into auth.users(id,email,email_confirmed_at) values(md5('sa9')::uuid,'sa9@example.invalid',now());
insert into profiles(id) values(md5('sa9')::uuid);
insert into platform_admins(profile_id) values(md5('sa9')::uuid);
insert into tenants(id,slug) values(md5('sa9')::uuid,'sa9-pune');
insert into tenant_users(id,tenant_id,profile_id,role_id)
 select md5('sa9')::uuid,md5('sa9')::uuid,md5('sa9')::uuid,id from roles where code='owner';
insert into support_tickets(tenant_id,opened_by,subject,closed)
 select md5('sa9')::uuid,md5('sa9')::uuid,'SA9 example '||i,i<=24 from generate_series(1,50)i;
insert into platform_audit(actor,target,action,reason,created_at)
 select md5('sa9')::uuid,md5('sa9')::uuid,'tenants.restore','SA9 audit',d::timestamptz
 from unnest(array['2025-01-01 18:29:59+00','2025-01-01 18:30:00+00','2025-01-02 18:29:59+00','2025-01-02 18:30:00+00'])d;
insert into platform_audit(actor,target,action,reason)
 select md5('sa9')::uuid,md5('sa9')::uuid,'tenants.suspend','SA9 tie' from generate_series(1,23);
set local role gymos_runtime;
set local gymos.host='@platform';
set local gymos.aal='aal1';
do $$
declare k uuid:=md5('sa9')::uuid;
 c jsonb:='{"op":"ticketSearch","tab":"records","search":"SA9-PUNE","status":"closed","page":0}';
 h jsonb:=jsonb_build_object('op','history','tab','records','kind','gym','id',k);
 a jsonb:='{"op":"auditSearch","tab":"records","page":0,"action":"RESTORE","search":"audit","from":"2025-01-02","to":"2025-01-02"}';
 x jsonb;y jsonb;
begin
 perform set_config('gymos.actor',k::text,true);
 begin perform platform_records(c);assert false;exception when insufficient_privilege then null;end;
 perform set_config('gymos.aal','aal2',true);
 perform set_config('gymos.host','sa9-pune.localhost',true);
 begin perform platform_records(h);assert false;exception when insufficient_privilege then null;end;
 perform set_config('gymos.host','@platform',true);
 x:=platform_records(c);
 assert x->>'matched'='24' and jsonb_array_length(x->'rows')=21;
 y:=platform_records(c||'{"page":1}');
 assert jsonb_array_length(y->'rows')=4 and x#>>'{rows,20,id}'=y#>>'{rows,0,id}';
 assert platform_records(c||'{"status":"open","search":"sa9 example"}')->>'matched'='26';
 assert platform_records(c||'{"search":"SA9%"}')->>'matched'='0';
 assert platform_records(a||jsonb_build_object('operator',k))->>'matched'='2';
 assert platform_records(a||jsonb_build_object('operator',gen_random_uuid()))->>'matched'='0';
 x:=platform_records(h);
 y:=platform_records(h||jsonb_build_object('before',x#>'{rows,19}'));
 assert x#>>'{rows,20,id}'=y#>>'{rows,0,id}' and jsonb_array_length(y->'rows')=7;
 assert platform_records(h||jsonb_build_object('id',gen_random_uuid()))->'rows'='[]'::jsonb;
end $$;
reset role;
delete from platform_admins where profile_id=md5('sa9')::uuid;
set local role gymos_runtime;
do $$ begin
 perform platform_records('{"op":"ticketSearch","tab":"records","search":"","status":"all","page":0}');
 assert false;
exception when insufficient_privilege then raise notice 'SA9 host, MFA, revocation, tied timestamps, IST boundaries, literal search, isolation and paging passed'; end $$;
rollback;
