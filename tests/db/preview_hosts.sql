-- Local synthetic fixture. No records survive the transaction.
begin;
set local search_path=gymos,pg_catalog;
set local plpgsql.check_asserts=on;
insert into preview_hosts(hostname) values ('gymos-test-1.vercel.app');
insert into auth.users(id,email,email_confirmed_at) values
 ('c0e39630-7ee4-45d6-aec4-1f65447a00ff','preview-fixture@example.invalid',now()),
 ('e4cc7834-c9c3-49d5-b15f-f7fe411edf3c','preview-fixture2@example.invalid',now());
select id as starter from saas_plans where code='starter' and available \gset
set local role gymos_runtime;
set local gymos.host='@accounts';
set local gymos.actor='c0e39630-7ee4-45d6-aec4-1f65447a00ff';
set local gymos.aal='aal2';
select owner_setup('details','{"revision":0,"slug":"stage-one","name":"First Gym","branch":"Main","address":"Test location"}','preview.gymos.invalid')->>'step';
select owner_setup('activate',jsonb_build_object('plan',:'starter','revision',1),'preview.gymos.invalid')->>'step';
do $$begin
 assert preview_gym_host()='gymos-test-1.vercel.app';
 assert preview_gym_host()='gymos-test-1.vercel.app';
 assert resolve_host('gymos-test-1.vercel.app') is not null;
 assert not has_table_privilege(current_user,'gymos.preview_hosts','update');
end$$;
set local gymos.aal='aal1';
do $$begin
 perform preview_gym_host(); assert false;
exception when insufficient_privilege then null; end$$;
set local gymos.aal='aal2';
set local gymos.actor='e4cc7834-c9c3-49d5-b15f-f7fe411edf3c';
select owner_setup('details','{"revision":0,"slug":"stage-two","name":"Second Gym","branch":"Main","address":"Test location"}','preview.gymos.invalid')->>'step';
select owner_setup('activate',jsonb_build_object('plan',:'starter','revision',1),'preview.gymos.invalid')->>'step';
do $$begin
 perform preview_gym_host(); assert false;
exception when sqlstate 'P0411' then null; end$$;
set local gymos.host='gymos-test-1.vercel.app';
do $$begin
 perform preview_gym_host(); assert false;
exception when insufficient_privilege then null; end$$;
rollback;
