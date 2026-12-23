-- Compare multisets, including duplicate rows. Emit only a table digest and count.
set timezone='UTC';
select format($query$
 select %L, count(*), encode(sha256(convert_to(coalesce(string_agg(d,'' order by d collate "C"),''),'UTF8')),'hex')
 from (select encode(sha256(convert_to(to_jsonb(t)::text,'UTF8')),'hex') d from gymos.%I t) hashes
$query$,tablename,tablename)
from pg_tables where schemaname='gymos' order by tablename
\gexec
