#!/usr/bin/env bash
# Build Skyline (the Telegram Web A fork) on a disposable worker without signing or publishing permissions.
# Vite inlines these variables into public JavaScript. Build only the unconfigured client.
set -euo pipefail
set +x
rev=37a8b9bbb9e62ca712076eb5a40799ebfd5405e9
here=$(cd "$(dirname "$0")" && pwd)
out=${1:?usage: build.sh <output directory> [absolute path of a zip to write]}
zip=${2:-}
if [[ -n "$zip" && "$zip" != /* ]]; then
  echo "The zip path must be absolute." >&2
  exit 2
fi
if [[ -n "${TELEGRAM_API_ID:-}" || -n "${TELEGRAM_API_HASH:-}" ]]; then
  echo "Do not pass Telegram credentials to the Skyline build." >&2
  exit 3
fi
node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 24 ? 0 : 1)' || {
  echo "Skyline needs Node 24 or newer." >&2
  exit 3
}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
git init -q "$work/src"
git -C "$work/src" fetch -q --depth=1 https://github.com/Ajaxy/telegram-tt "$rev"
git -C "$work/src" checkout -q --detach "$rev"
git -C "$work/src" apply "$here/"*.patch
cd "$work/src"
cp -R "$here/brand/public/." public/
cp -R "$here/brand/src/." src/
rm -rf public/get public/share public/unsupported.png public/*-dev*
npm ci --ignore-scripts --no-audit --no-fund --loglevel=error
APP_ENV=test APP_NAME=Skyline APP_TITLE=Skyline npx vite build --sourcemap false --outDir "$work/dist" --emptyOutDir >/dev/null
test -s "$work/dist/index.html"
grep -rqF "agent-native:telegram" "$work/dist/assets"
if grep -rqF "M23.775 58.77" "$work/dist"; then
  echo "A Telegram logo is still in the build." >&2
  exit 4
fi
rm -rf "$out"
mkdir -p "$out"
cp -R "$work/dist/." "$out/"
cp LICENSE "$out/LICENSE"
cp "$here/SOURCE.md" "$out/SOURCE.md"
mkdir -p "$out/source-patches"
cp "$here/"*.patch "$out/source-patches/"
# This archive is for offline verification until runtime authentication is available.
if [[ -n "$zip" ]]; then
  rm -f "$zip"
  (cd "$out" && zip -qr -X "$zip" .)
  shasum -a 256 "$zip"
fi
