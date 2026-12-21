#!/usr/bin/env bash
# Build the browser version of the simulator (WebAssembly) into build-web/web/.
#   tools/web_build.sh            install emsdk if needed (under ~/emsdk, no sudo), then build
#   tools/web_build.sh --check    only report whether the toolchain is ready; exit non-zero and say what is missing
# EMSDK_DIR overrides the install location. Nothing is served here: see tools/web_serve.sh.
set -euo pipefail
cd "$(dirname "$0")/.."

EMSDK_VERSION=7.0.5                       # pinned: both the emsdk release tag and the SDK it installs
EMSDK_DIR=${EMSDK_DIR:-$HOME/emsdk}
# emsdk ships its own Node, which the build uses (the system's Node is not involved).

# Prints one line per missing piece; empty output means ready.
missing() {
    if [ ! -x "$EMSDK_DIR/emsdk" ]; then
        echo "no emsdk checkout at $EMSDK_DIR (git clone --branch $EMSDK_VERSION https://github.com/emscripten-core/emsdk.git $EMSDK_DIR)"
        return
    fi
    local ver_file="$EMSDK_DIR/upstream/emscripten/emscripten-version.txt"
    if [ ! -f "$ver_file" ] || ! grep -q "$EMSDK_VERSION" "$ver_file"; then
        echo "emsdk at $EMSDK_DIR has no Emscripten $EMSDK_VERSION installed (run: cd $EMSDK_DIR && ./emsdk install $EMSDK_VERSION && ./emsdk activate $EMSDK_VERSION)"
    fi
}

if [ "${1:-}" = "--check" ]; then
    m=$(missing)
    if [ -n "$m" ]; then echo "web build not ready: $m" >&2; exit 1; fi
    echo "emsdk $EMSDK_VERSION ready at $EMSDK_DIR"
    exit 0
fi

# Install what is missing (about 330 MB download the first time).
if [ ! -x "$EMSDK_DIR/emsdk" ]; then
    git clone --depth 1 --branch "$EMSDK_VERSION" https://github.com/emscripten-core/emsdk.git "$EMSDK_DIR"
fi
if [ -n "$(missing)" ]; then
    (cd "$EMSDK_DIR" && ./emsdk install "$EMSDK_VERSION" && ./emsdk activate "$EMSDK_VERSION")
fi

# shellcheck disable=SC1091
source "$EMSDK_DIR/emsdk_env.sh" > /dev/null
emcmake cmake -S . -B build-web -DCMAKE_BUILD_TYPE=Release
cmake --build build-web -j
echo "built: $(pwd)/build-web/web/index.html"
