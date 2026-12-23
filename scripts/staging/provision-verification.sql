-- One-time provisioning. Run immediately after verify-billing.sql.
do $$
declare pass text:=encode(extensions.gen_random_bytes(32),'hex');
begin
 if current_setting('gymos.enable_test_verification',true) is distinct from 'rvgwcajtzkzjhgdzggum'
 or exists(select from vault.secrets where name='gymos_verify_password')
 then raise exception 'Refusing verification credential change'; end if;
 perform vault.create_secret(pass,'gymos_verify_password');
 execute format('alter role gymos_verify_worker password %L',pass);
end $$;
