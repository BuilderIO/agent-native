#!/bin/bash
set -eu
cd "$(dirname "$0")"
here="$PWD"
root=$(mktemp -d)
trap 'rm -rf -- "$root"' EXIT
mkdir -p "$root/data/User" "$root/extensions" "$root/files"
echo '{"workbench.startupEditor":"none","telemetry.telemetryLevel":"off","update.mode":"none","files.hotExit":"off","extensions.autoUpdate":false,"workbench.editor.enablePreview":false}' > "$root/data/User/settings.json"
node - "$root/files" <<'JS'
const fs=require('fs');
for(const MiB of [1,10,50]){
 const txt='0123456789abcdef'.repeat(7)+'abcdefghijklmnO\n';
 if(txt.length!==128)throw Error('invalid length');
 for(let trial=0;trial<6;trial++)fs.writeFileSync(process.argv[2]+'/sample-'+MiB+'-'+trial+'.txt',txt.repeat(8192*MiB));
}
JS
echo "Isolated root: $root"
env -u ELECTRON_RUN_AS_NODE -u NODE_OPTIONS open -g -n -j -W -a "/Applications/Visual Studio Code.app" --args --user-data-dir="$root/data" --extensions-dir="$root/extensions" --disable-extensions --disable-workspace-trust --disable-updates --disable-telemetry --skip-welcome --skip-release-notes --extensionDevelopmentPath="$here" --extensionTestsPath="$here/test.cjs" "$root/files"
cp "$root/files/report.json" "$here/local-results.json"
node -e 'const r=require("./local-results.json");console.log(r.medians);if(r.error) throw Error(r.error)'
