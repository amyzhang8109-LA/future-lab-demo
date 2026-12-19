#!/bin/bash
set -euo pipefail
directory=$(mktemp -d)
trap 'rm -rf "$directory"' EXIT
git -C ../.. archive e06c18dedc849b2a28105481862d36e84d995469 life-simulator-source/v6-v1 | tar -x -C "$directory"
directory_root="$directory"
directory="$directory/life-simulator-source/v6-v1"
trap 'rm -rf "$directory_root"' EXIT
mkdir -p "$directory/tests"
cp tests/parity011.mjs "$directory/tests/"
node "$directory/tests/parity011.mjs" > "$directory/old.json"
node "$directory/tests/parity011.mjs" "$directory/old.json" > "$directory/expected.json"
node tests/parity011.mjs "$directory/old.json" > "$directory/actual.json"
test -s "$directory/actual.json"
cmp "$directory/expected.json" "$directory/actual.json"
(cd "$directory" && sha256sum expected.json actual.json)
