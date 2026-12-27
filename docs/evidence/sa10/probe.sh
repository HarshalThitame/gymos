set -euo pipefail
tmp=$(mktemp -d)
mkdir -p "$tmp"/{scripts,tests/db,supabase}
cp -r scripts/assurance "$tmp/scripts"
cp -r supabase/migrations "$tmp/supabase"
cp docs/evidence/sa10/trial-contract.sql "$tmp/tests/db/"
cd "$tmp"
bash scripts/assurance/run.sh restore 2>&1 | tee result.txt
grep -q 'PASS expired trial denied' result.txt
grep -q 'PASS suspended gym denied' result.txt
grep -q 'Restore and verification elapsed' result.txt
