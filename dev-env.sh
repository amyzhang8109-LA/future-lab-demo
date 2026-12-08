# Run from the nextstep_rebuild directory with: source ./dev-env.sh
nextstep_node_bin="$PWD/../.nextstep-dev/node/node-v22.23.4-darwin-arm64/bin"
if [ -x "$nextstep_node_bin/node" ]; then
  export PATH="$nextstep_node_bin:$PATH"
fi
unset nextstep_node_bin
export TMPDIR="$PWD/tmp"
export XDG_CACHE_HOME="$PWD/.cache"
export EXPO_HOME="$PWD/.cache/expo"
export EXPO_NO_TELEMETRY=1
export npm_config_cache="$PWD/../.nextstep-dev/npm-cache"
export UV_CACHE_DIR="$PWD/../.nextstep-dev/uv-cache"
export UV_PYTHON_INSTALL_DIR="$PWD/../.nextstep-dev/python"
mkdir -p "$TMPDIR" "$EXPO_HOME"
