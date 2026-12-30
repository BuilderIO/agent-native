#!/bin/bash
set -eu
root=$(mktemp -d)
trap 'rm -rf -- "$root"' EXIT
node -e 'require("fs").writeFileSync(process.argv[1],("Z".repeat(127)+"\n").repeat(81920))' "$root/AtlasTask.txt"
case "$1" in
Zed) app="$PWD/Zed-aarch64.dmg.vol/Zed.app"; opts=(--user-data-dir "$root/profile");;
VS) app="/Applications/Visual Studio Code.app"; opts=(--user-data-dir="$root/profile" --extensions-dir="$root/extensions" --disable-extensions --skip-welcome --skip-release-notes --disable-workspace-trust --disable-telemetry --disable-updates);;
CodeEdit) app="$PWD/CodeEdit.dmg.vol/CodeEdit.app"; opts=();;
esac
echo -n "$1 "
./window "$app" "$root" "$root/AtlasTask.txt" "${opts[@]}"
