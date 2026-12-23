# pgbench logs microseconds in column 3 and the script index in column 4.
$3 !~ /^[0-9]+$/ || $4 !~ /^[01]$/ { bad++; next }
{ count[$4]++; bucket[$4,int($3/1000)]++ }
END {
  if (bad || !count[0] || !count[1]) exit 1
  for (i=0; i<2; i++) {
    print count[i] > "logged"
    total=0
    for (ms=0; ms<60000; ms++) {
      total+=bucket[i,ms]
      if (total>=count[i]*0.95) break
    }
    print "script", i, "count", count[i], "p95 below", ms+1, "ms"
    if (ms >= (i ? 1000 : 500)) exit 1
  }
  print count[1] > "expected-visits"
}
