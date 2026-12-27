set -eu
root=$PWD
tmp=$(mktemp -d)
cp -r scripts "$tmp/"
ln -s "$root"/{node_modules,package.json,supabase} "$tmp/"
cd "$tmp"
status=0
for i in "$@"; do
 mkdir -p "$root/design/sa10/$i"
 [[ "$i" == auth ]] || sed -i -E "s@(docs/evidence|design)/sa[4-9]/@$root/design/sa10/$i/@g" scripts/check_$i.mjs
 if GYMOS_SHELL_SHOTS="$root/design/sa10/$i" python3 -u scripts/test_$i.py 3430 >"$root/docs/evidence/sa10/$i.txt" 2>&1; then echo "$i pass"; else status=1; echo "$i fail"; fi
done
exit "$status"
