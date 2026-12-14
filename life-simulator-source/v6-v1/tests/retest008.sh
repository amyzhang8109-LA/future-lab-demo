#!/bin/bash
set -euo pipefail
d=../audit/v6-d05-01-008/regression
mkdir -p "$d"
tmp=$(mktemp -d ./retest.XXXXXXXX)
trap 'rm -rf "$tmp"' EXIT
for n in 004 005 007;do
sed "s@audit/v6-d05-01-00[57]@audit/v6-d05-01-008/regression@g" tests/$n.js >$tmp/$n.js
D05_RETEST=1 node --test $tmp/$n.js >$d/$n.log 2>&1
done
for n in browser004 browser005 browser006 legacy006 browser007 picker007;do
sed -E 's@audit/v6-d05-01(-00[5-7])?@audit/v6-d05-01-008/regression@g' tests/$n.py | python -u - >$d/$n.log 2>&1
done
