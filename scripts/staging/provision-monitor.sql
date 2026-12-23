-- One-time provisioning. Run immediately after ops-monitor.sql.
do $$
declare pass text:=encode(extensions.gen_random_bytes(32),'hex');
begin
 if current_setting('gymos.enable_staging_monitor',true) is distinct from 'rvgwcajtzkzjhgdzggum'
 or exists(select from vault.secrets where name='gymos_watch_password')
 then raise exception 'Refusing monitor credential change'; end if;
 perform vault.create_secret(pass,'gymos_watch_password');
 execute format('alter role gymos_watch_worker password %L',pass);
end $$;
