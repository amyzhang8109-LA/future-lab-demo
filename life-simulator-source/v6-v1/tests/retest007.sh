#!/usr/bin/env bash
# Run in v6-v1 with the local server on port 3000.
set -euo pipefail
d=../audit/v6-d05-01-007
mkdir -p "$d"
python tests/map007.py >"$d/mapping.log"
node --test tests/007.js >"$d/engine007.log" 2>&1
python tests/map007.py >"$d/mapping.log"
python -u tests/browser007.py >"$d/ui007.log" 2>&1
sed 's/v6-d05-01-006/v6-d05-01-007/g' tests/retest006.sh | bash
mv "$d/talents.csv" "$d/legacy005-talents.csv"
sed 's/v6-d05-01-006/v6-d05-01-007/g;s/else .006./else "007"/' tests/browser006.py | python -u - >"$d/embedded.log" 2>&1
sed 's/v6-d05-01-006/v6-d05-01-007/g;s/version=006/version=007/g' tests/legacy006.py | python -u - >"$d/legacy.log" 2>&1
sed 's/v6-d05-01-005/v6-d05-01-007/g' tests/regression005.sh | bash
