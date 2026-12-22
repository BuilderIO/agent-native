#!/bin/bash
set -eu
unset ELECTRON_RUN_AS_NODE NODE_OPTIONS
root=$(mktemp -d)
trap 'rm -rf -- "$root"' EXIT
node -e 'require("fs").writeFileSync(process.argv[1],("0123456789abcdef".repeat(7)+"abcdefghijklmnO"+"\n").repeat(Number(process.argv[2])*8192))' "$root/AtlasTask.txt" "${2:-10}"
cp "$root/AtlasTask.txt" "$root/Control.txt"
touch -a -t 200101010000 "$root/"*.txt
case "$1" in
Lapce) app="$PWD/Lapce-macos.dmg.vol/Lapce.app"; opts=(--wait --new);;
Zed) app="$PWD/Zed-aarch64.dmg.vol/Zed.app"; opts=(--user-data-dir "$root/profile");;
CodeEdit) app="$PWD/CodeEdit.dmg.vol/CodeEdit.app"; opts=();;
esac
./key "$app" "$root" "$root/AtlasTask.txt" "${opts[@]}"
