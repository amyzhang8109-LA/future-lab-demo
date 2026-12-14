#!/bin/bash
set -uo pipefail
d=../audit/v6-d05-01-009/regression
mkdir -p "$d"
: >$d/results.txt
tmp=$(mktemp -d ./retest.XXXXXXXX)
trap 'rm -rf "$tmp"' EXIT
for n in 004 005 007;do
sed "s@audit/v6-d05-01-00[57]@audit/v6-d05-01-009/regression@g" tests/$n.js >$tmp/$n.js
D05_RETEST=1 node --test $tmp/$n.js >$d/$n.log 2>&1; echo "$n $?" >>$d/results.txt
done
for n in browser004 browser005 browser006 legacy006 browser007 picker007 browser008 tabs008 select008;do
sed -E 's@audit/v6-d05-01(-00[5-8])?@audit/v6-d05-01-009/regression@g' tests/$n.py | python -u - >$d/$n.log 2>&1; echo "$n $?" >>$d/results.txt
done
for spec in "008.js 110" "project008.js T031 T041 T053 T062 T082 L003 L004 L010" drill008.js mentor008.js lesson008.js special008.js evidence008.js;do
 node tests/$spec >$d/${spec%% *}.log 2>&1;echo "$spec $?" >>$d/results.txt
done
