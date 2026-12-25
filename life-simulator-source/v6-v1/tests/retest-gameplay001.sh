#!/bin/bash
set -euo pipefail
out=../audit/gameplay-001
mkdir -p "$out"
runner=$(mktemp ./gameplay-runner.XXXXXX.py)
trap 'rm -f "$runner"' EXIT
sed -e 's@../audit/v6-d05-01-010/phase2@../audit/gameplay-001@' -e 's@-00\[5-9\]@-00[5-9]|-010/phase2@' -e '/path.write_text/s/,text))/,text.replace("localhost:3000","localhost:3025")))/' tests/reg010.py > "$runner"
python "$runner" | tee "$out/history.log"
python "$runner" A009.js learn009.js people009.js trade009.js D009.js audit009.py tabs009.py legacy009.py ordinary009.py browser009.py select009.py | tee "$out/current.log"
python "$runner" browser010.py quota010.py legend010.py | tee "$out/supplemental.log"
if grep -Ev ' 0$' "$out/history.log" "$out/current.log" "$out/supplemental.log"; then exit 1; fi
