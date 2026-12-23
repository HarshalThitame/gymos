\set ON_ERROR_STOP on
begin;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
insert into auth.users(id,email,email_confirmed_at)
 select md5('desk'||i)::uuid,'desk'||i||'@example.invalid',now() from generate_series(1,4)i;
insert into profiles(id) values(md5('desk3')::uuid),(md5('desk4')::uuid);
set local role gymos_runtime;
set local gymos.aal='aal2';
do $$
declare
 b uuid; other uuid; plan_id uuid; result jsonb; grant_id uuid; pending_id uuid;
begin
 for i in 1..2 loop
  perform set_config('gymos.actor',md5('desk'||i)::uuid::text,true);
  perform set_config('gymos.host','@accounts',true);
  result:=owner_setup('details',jsonb_build_object('revision',0,'slug','desk-test-'||i,
   'name','Desk Test','branch','Main','address','Synthetic gym '||i),'localhost');
  select (item->>'id')::uuid into strict plan_id from jsonb_array_elements(result->'plans') item where item->>'code'='starter';
  perform owner_setup('activate',jsonb_build_object('plan',plan_id,'revision',1),'localhost');
  perform set_config('gymos.host','desk-test-'||i||'.localhost',true);
  select id into strict b from branches;
  if i=1 then other:=b; end if;
 end loop;
 begin perform desk_admin(other,'{"op":"staff"}'); assert false;
 exception when insufficient_privilege then null; end;
 perform set_config('gymos.aal','aal1',true);
 begin perform desk_admin(b,'{"op":"settings"}'); assert false;
 exception when insufficient_privilege then null; end;
 perform set_config('gymos.aal','aal2',true);
 result:=desk_admin(b,'{"op":"save","revision":0,"name":"Desk Gym","address":"New address"}');
 assert result->>'revision'='1' and result->>'name'='Desk Gym';
 begin perform desk_admin(b,'{"op":"save","revision":0,"name":"Old Gym","address":"Old address"}'); assert false;
 exception when sqlstate 'P0409' then null; end;
 perform issue_invite(b,'desk4@example.invalid','reception',repeat('a',64));
 pending_id:=(desk_admin(b,'{"op":"staff"}')->'pending'->0->>'id')::uuid;
 result:=desk_admin(b,jsonb_build_object('op','cancel','id',pending_id));
 assert jsonb_array_length(result->'pending')=0;
 perform issue_invite(b,'desk3@example.invalid','manager',repeat('b',64));
 perform set_config('gymos.actor',md5('desk3')::uuid::text,true);
 perform accept_invite(repeat('b',64));
 result:=desk_admin(b,'{"op":"staff"}');
 assert result->>'manage'='false' and jsonb_array_length(result->'people')=2;
 select (item->>'id')::uuid into strict grant_id from jsonb_array_elements(result->'people') item where item->>'role'='manager';
 begin perform desk_admin(b,jsonb_build_object('op','remove','id',grant_id)); assert false;
 exception when insufficient_privilege then null; end;
 begin perform desk_admin(b,'{"op":"settings"}'); assert false;
 exception when insufficient_privilege then null; end;
 perform set_config('gymos.actor',md5('desk2')::uuid::text,true);
 select (item->>'id')::uuid into strict pending_id from jsonb_array_elements(result->'people') item where item->>'role'='owner';
 begin perform desk_admin(b,jsonb_build_object('op','remove','id',pending_id)); assert false;
 exception when sqlstate 'P0409' then null; end;
 perform issue_invite(b,'desk3@example.invalid','manager',repeat('c',64));
 result:=desk_admin(b,jsonb_build_object('op','remove','id',grant_id));
 assert jsonb_array_length(result->'people')=1;
 perform set_config('gymos.actor',md5('desk3')::uuid::text,true);
 begin perform accept_invite(repeat('c',64)); assert false;
 exception when no_data_found then null; end;
 begin perform desk_admin(b,'{"op":"staff"}'); assert false;
 exception when insufficient_privilege then null; end;
end $$;
rollback;
