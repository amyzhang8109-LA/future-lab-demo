#!/bin/sh
# Prepare the identifier-only demo for an explicitly authorized tunnel.
set -eu
if [ -f backend/rules.private.json ]; then
  echo 'Shared demo refuses to start with the private rule catalog.' >&2
  exit 1
fi
: "${NEXTSTEP_DEMO_ACCESS_CODE:?Set a random demo access code before starting}"
if [ "${#NEXTSTEP_DEMO_ACCESS_CODE}" -lt 16 ]; then
  echo 'Demo access code must be at least 16 characters.' >&2
  exit 1
fi
mkdir -p .cache
chmod 700 .cache
export NEXTSTEP_DEMO_RULES=1
export NEXTSTEP_DB="$PWD/.cache/shared-demo.sqlite3"
exec .venv/bin/python -m uvicorn --app-dir backend server:app --host 127.0.0.1 --port 3000
