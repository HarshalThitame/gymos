#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ "${GITHUB_ACTIONS:-}" == true ]]; then
  image=postgres:17-bookworm
else
  image=$(docker inspect -f "{{.Image}}" supabase_db_gymos)
fi
seconds=${1:-900}
[[ "$seconds" == restore || "$seconds" == pilot || "$seconds" =~ ^[1-9][0-9]{0,2}$ ]]
tar cf - supabase/migrations scripts/assurance tests/db | docker run --rm -i --network none --user postgres --tmpfs /work:rw,size=480m,mode=1777 --workdir /work --entrypoint bash "$image" -ec '
set -o pipefail
tar xf -
export PGHOST=/work PGDATABASE=postgres
initdb -D data -A trust --no-sync --locale=C -E UTF8 >/dev/null
pg_ctl -D data -l server.log -o "-k /work -h localhost -c max_connections=125 -c shared_buffers=32MB" -w start
sql(){ psql -XqAt -v ON_ERROR_STOP=1 "$@"; }
sql -f scripts/assurance/bootstrap.sql
for f in supabase/migrations/*.sql; do
 if [[ "$1" != pilot && "$f" == *01800* ]]; then sql -1 -f scripts/assurance/seed.sql; fi
 sql -1 -f "$f"
done
if [[ "$1" == pilot ]]; then
 sql -f scripts/assurance/health.sql
 sql -f tests/db/grants.sql
 sql -f tests/db/desk.sql
 sql -f scripts/assurance/pilot.sql
 exit
fi
echo "Seeded $(sql -c "select count(*) from gymos.tenants") tenants"
if [[ "$1" == restore ]]; then
 source scripts/assurance/recover.sh
 exit
fi
for task in read visit; do cat scripts/assurance/{bench,$task}.sql > "$task.sql"; done
pgbench -n -U gymos_runtime -c 100 -j 4 -T "$1" -P 60 -R 50 -l -f read.sql@4 -f visit.sql@1 postgres
cat pgbench_log.* | awk -f scripts/assurance/stats.awk
sql -f scripts/assurance/verify.sql
test "$(cat expected-visits)" = "$(sql -c "select count(*) from gymos.attendance_logs")"
echo "Visit count and ledger verified"
' bash "$seconds"
