#!/bin/bash
set -eu
cd "$(dirname "$0")"
server="$1"
if curl -s --max-time 2 http://127.0.0.1:19583/healthz >/dev/null; then echo "Port 19583 already in use" >&2;exit 1;fi
root=$(mktemp -d)
mkdir -p "$root/data/User" "$root/extensions/editor-timing" "$root/files" "$root/home"
cp test.cjs "$root/extensions/editor-timing/"
node -e 'const p=require("./package.json");p.activationEvents=["*"];p.extensionKind=["workspace"];console.log(JSON.stringify(p));' >"$root/extensions/editor-timing/package.json"
sed -i '' 's/exports.run/exports.activate/' "$root/extensions/editor-timing/test.cjs"
echo '{"workbench.startupEditor":"none","telemetry.telemetryLevel":"off","update.mode":"none","files.hotExit":"off","extensions.autoUpdate":false,"workbench.editor.enablePreview":false}' > "$root/data/User/settings.json"
node - "$root/files" <<'JS'
const fs=require('fs');
for(const MiB of [1,10,50]){
 const txt='0123456789abcdef'.repeat(7)+'abcdefghijklmnO\n';
 if(txt.length!==128)throw Error('invalid length');
 for(let trial=0;trial<6;trial++)fs.writeFileSync(process.argv[2]+'/sample-'+MiB+'-'+trial+'.txt',txt.repeat(8192*MiB));
}
JS
HOME="$root/home" XDG_CONFIG_HOME="$root/home" "$server" --bind-addr 127.0.0.1:19583 --auth none --user-data-dir "$root/data" --extensions-dir "$root/extensions" --disable-workspace-trust --disable-telemetry --disable-update-check "$root/files" >"$root/log" 2>&1 &
pid=$!
echo "$root"
trap 'kill "$pid" || true; wait "$pid" || true; rm -rf -- "$root"' EXIT
for i in {1..30}; do if curl -s http://127.0.0.1:19583/healthz >/dev/null;then break;fi;sleep 0.25;done
kill -0 "$pid"
node browser.cjs "$root"
