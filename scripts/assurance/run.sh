#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ "${GITHUB_ACTIONS:-}" == true ]]; then
  image=postgres:17-bookworm
else
  image=$(docker inspect -f "{{.Image}}" supabase_db_gymos)
fi
seconds=${1:-900}
[[ "$seconds" == mail || "$seconds" == restore || "$seconds" == pilot || "$seconds" == fixed || "$seconds" =~ ^[1-9][0-9]{0,2}$ ]]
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
if [[ "$1" == mail ]]; then
 sql -f scripts/assurance/email-concurrency.sql
 pgbench -n -U gymos_mail -c 16 -j 4 -t 12 -f scripts/assurance/email-claim.sql postgres
 test "$(sql -c "select count(distinct lease) from gymos.email_outbox where attempt=1")" = 160
 test "$(sql -c "select count(*) from gymos.email_attempts")" = 160
 test "$(sql -c "select count(*) from gymos.mail_reservations")" = 160
 test "$(sql -f scripts/assurance/email-deferred.sql)" = 32
 echo "Verified 160 unique claims and 32 deferred jobs at capacity"
 exit
fi
if [[ "$1" == restore ]]; then
 source scripts/assurance/recover.sh
 exit
fi
for task in read visit; do cat scripts/assurance/{bench,$task}.sql > "$task.sql"; done
workers=4
duration=(-T "$1")
if [[ "$1" == fixed ]]; then workers=1; duration=(-t 45); fi
pgbench -n -U gymos_runtime -c 100 -j "$workers" "${duration[@]}" -P 60 -R 50 -l -f read.sql@4 -f visit.sql@1 postgres | tee summary.txt
cat pgbench_log.* | awk -f scripts/assurance/stats.awk
if [[ "$1" == fixed ]]; then
 grep -E "^ - [0-9]+ transactions " summary.txt | cut -d" " -f3 > reported
 cmp reported logged
 test "$(wc -l < reported)" = 2
 test "$(cat pgbench_log.* | wc -l)" = 4500
 echo "All 4500 transactions matched per-script counters"
fi
sql -f scripts/assurance/verify.sql
test "$(cat expected-visits)" = "$(sql -c "select count(*) from gymos.attendance_logs")"
echo "Visit count and ledger verified"
' bash "$seconds"
