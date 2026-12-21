-- Invoker functions need only builtins and explicitly qualified gymos objects.
alter function gymos.actor() set search_path = pg_catalog, pg_temp;
alter function gymos.scope() set search_path = pg_catalog, pg_temp;
alter function gymos.elevated() set search_path = pg_catalog, pg_temp;
alter function gymos.allowed(uuid,text) set search_path = pg_catalog, pg_temp;
alter function gymos.term_end(date,text,integer,integer) set search_path = pg_catalog, pg_temp;
