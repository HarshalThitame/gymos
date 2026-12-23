# Invoked only in the isolated scratch cluster created by run.sh.
set -euo pipefail
archive=/work/assurance.dump
sql -c "update gymos.tenant_users set active=false where tenant_id=md5('gym2')::uuid"
sql -c "update gymos.tenants set active=false where slug='gym3'"
# Include unpublished edits, an older version and the current published assets.
sql -f scripts/assurance/restore-media.sql
pg_dump -Fc -f "$archive" postgres
sha256sum "$archive" > backup.sha256
sha256sum -c backup.sha256
# An independent incident journal entry created after the restore point.
echo "update gymos.tenant_users set active=false where tenant_id=md5('gym4')::uuid;" > incident.sql
sql -f incident.sql
counts(){
 sql -f scripts/assurance/restore-digests.sql
}
counts > source.counts
sql -c "select encode(logo_webp,'hex') from gymos.tenant_settings order by tenant_id" > source.logo
test -s source.logo
SECONDS=0
createdb recovered
pg_restore --exit-on-error --single-transaction --dbname=recovered "$archive"
export PGDATABASE=recovered
sql -f incident.sql
counts > restore.counts
cmp source.counts restore.counts
echo "Matched row counts and content digests for $(wc -l < source.counts) tables"
sql -c "select encode(logo_webp,'hex') from gymos.tenant_settings order by tenant_id" > restore.logo
cmp source.logo restore.logo
sql -f scripts/assurance/verify.sql
sql -f scripts/assurance/health.sql
sql -f scripts/assurance/recovery.sql
for suite in tests/db/*.sql; do
 echo "Recovered database: $suite"
 sql -f "$suite" >/dev/null
done
echo "Restore and verification elapsed seconds: $SECONDS"
