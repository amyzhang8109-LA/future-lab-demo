#!/usr/bin/env bash
set -euo pipefail
d=../audit/v6-d05-01-006
mkdir -p "$d"
tmp=$(mktemp -d ./retest.XXXXXXXX)
trap 'rm -rf "$tmp"' EXIT
for n in 004 005; do sed 's/v6-d05-01-005/v6-d05-01-006/g' tests/$n.js >"$tmp/$n.js";done
D05_RETEST=1 node "$tmp/004.js" >"$d/contracts.log" 2>&1
node --test "$tmp/005.js" >"$d/bugs.log" 2>&1
for n in 004 005;do sed -E 's@audit/v6-d05-01(-005)?@audit/v6-d05-01-006@g' tests/browser$n.py |python -u - >"$d/ui$n.log" 2>&1;done
