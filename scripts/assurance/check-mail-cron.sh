#!/usr/bin/env bash
# Separate scratch database with real extension SQL, dummy Vault and no network access.
set -euo pipefail
cd "$(dirname "$0")/../.."
image=$(docker inspect -f "{{.Image}}" supabase_db_gymos)
tar cf - supabase/migrations scripts/staging scripts/assurance/bootstrap.sql scripts/assurance/mail-cron.sql |
docker run --rm -i --network none --user postgres --tmpfs /work:rw,size=240m,mode=1777 -w /work --entrypoint bash "$image" -ec '
tar xf -
export PGHOST=/work PGDATABASE=postgres
initdb -D data -A trust --no-sync --locale=C -E UTF8 >/dev/null
pg_ctl -D data -l server.log -o "-k /work -c shared_preload_libraries=pg_cron,pg_net -c cron.use_background_workers=on" -w start
sql(){ psql -XqAt -v ON_ERROR_STOP=1 "$@"; }
sql -f scripts/assurance/bootstrap.sql
for f in supabase/migrations/*.sql; do sql -1 -f "$f"; done
sql -f scripts/assurance/mail-cron.sql
'
