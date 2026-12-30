#!/usr/bin/env bash
# Puts restic in ~/.local/bin, for the copies off this machine. No root needed. It downloads one fixed version from restic's
# own releases and takes it only if it is byte for byte the one that was checked (2026-12-27: the list of sums was signed with
# restic's key, CF8F 18F2 8445 7597 3F79  D4E1 91A6 868B D3F7 A907). BIN=folder puts it elsewhere.
set -euo pipefail
VERSION=0.20.0
SUM=0ccd9fa7885074a24603b051e01bf9bd8b5e45d6a1791e9d9887e9e9372107f7
BIN=${BIN:-$HOME/.local/bin}
[ "$(uname -m)" = x86_64 ] || { echo "This fetches the x86_64 program only." >&2; exit 1; }

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
curl -sSfL -o "$tmp/restic.bz2" "https://github.com/restic/restic/releases/download/v$VERSION/restic_${VERSION}_linux_amd64.bz2"
echo "$SUM  $tmp/restic.bz2" | sha256sum --check --quiet
bunzip2 "$tmp/restic.bz2"
mkdir -p "$BIN"
install -m 755 "$tmp/restic" "$BIN/restic"
"$BIN/restic" version
