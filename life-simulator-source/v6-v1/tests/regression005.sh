#!/usr/bin/env bash
set -eu
d="$PWD/../audit/v6-d05-01-005"
mkdir -p "$d"
node --test tests/002.test.js tests/003.test.js tests/ux.js > "$d/engine.log" 2>&1
(cd ..; for t in fix_save fix_seed fix_v3_ui;do node tests/$t.js >"$d/$t.log" 2>&1;done
cd design/V6-D04;python -B -m unittest -v test_contracts >"$d/d04.log" 2>&1)
for t in 003 002 experience browser compat home101;do
 sed -E 's@audit/v6-v1-(002|003|ux)@audit/v6-d05-01-005@g' tests/$t.py |python -u - >"$d/$t.log" 2>&1
done
