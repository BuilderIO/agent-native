#!/usr/bin/env bash
# Builds code-server from source with one set of mods and records what changed.
# usage: build.sh <variant> <comma-separated patches or "none">
set -euo pipefail
variant=$1 patches=$2
here=$(cd "$(dirname "$0")" && pwd)
out=$here/out/$variant
mkdir -p "$out"
cd code-server
started=$(date +%s)
quilt push -a
if [ "$patches" != none ]; then
  for name in ${patches//,/ }; do
    # A mod that needs changes for this version must fail here, with the exact files listed.
    if ! patch -p1 --no-backup-if-mismatch -d lib/vscode < "$here/$name.patch" > "$out/$name.apply.txt" 2>&1; then
      cat "$out/$name.apply.txt"
      exit 1
    fi
  done
fi
npm ci
npm run build
VERSION=4.151.0 npm run build:vscode
KEEP_MODULES=1 VERSION=4.151.0 npm run release
VERSION=4.151.0 npm run release:standalone
built=$(date +%s)
tar -czf "$out/code-server.tar.gz" release-standalone
(cd release-standalone && find . -type f ! -path '*/node_modules/*' -exec sha256sum {} + | sort -k2) > "$out/files.txt"
printf '{"variant":"%s","buildSeconds":%s,"bytes":%s}\n' \
  "$variant" "$((built - started))" "$(stat -c %s "$out/code-server.tar.gz")" | tee "$out/result.json"
