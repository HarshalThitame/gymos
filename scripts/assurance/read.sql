select 1 / (count(*)=1 and bool_and(name='gym'||:tenant))::int from gymos.members where member_no=:member::text;
commit;
