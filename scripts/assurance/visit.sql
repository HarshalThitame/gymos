select gymos.attendance_command(md5('branchgym'||:tenant)::uuid,jsonb_build_object('op','checkout','visit',
 gymos.attendance_command(md5('branchgym'||:tenant)::uuid,jsonb_build_object('op','manual','number',:member::text),'local',gen_random_uuid())->>'visit'),'local',null);
commit;
