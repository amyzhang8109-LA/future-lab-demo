#!/bin/sh
# Build the separate browser-only demo for this repository's GitHub Pages path.
set -eu
project_root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
output_dir="$project_root/.cache/pages-nextstep"
(
  cd "$project_root/app"
  EXPO_PUBLIC_STATIC_DEMO=1 EXPO_OFFLINE=1 EXPO_NO_TELEMETRY=1 \
    ./node_modules/.bin/expo export --platform web --output-dir "$output_dir" --max-workers 2
)
python3 - "$output_dir/index.html" <<'PY'
from pathlib import Path
import sys

index = Path(sys.argv[1])
source = index.read_text()
if source.count('src="/_expo/') != 1:
    raise SystemExit('Unexpected Expo web entry path; Pages build not patched')
index.write_text(source.replace('src="/_expo/', 'src="./_expo/'))
PY
