#!/bin/bash
# Build this branch's CLI and pack it the way a release would.
set -euo pipefail
tools=$1
out=$2
mkdir -p "$out"
root=$PWD
cd "$root/packages/mods"
"$tools/node_modules/.bin/tsc6" --typeRoots "$tools/node_modules/@types"
node scripts/snapshot.ts
npm pack --ignore-scripts --silent --pack-destination "$out"
cp -R "$root/packages/an-mod" "$out/an-mod"
cd "$out/an-mod"
version=$(node -p 'require(process.argv[1]).version' "$root/packages/mods/package.json")
node -e '
  const fs = require("fs"), p = JSON.parse(fs.readFileSync("package.json"));
  p.dependencies["@agent-native/mod"] = process.argv[1];
  fs.writeFileSync("package.json", JSON.stringify(p));
' "$version"
npm pack --ignore-scripts --silent --pack-destination "$out"
cd "$out"
node -e '
  const fs = require("fs"), root = process.argv[1];
  const read = (f) => JSON.parse(fs.readFileSync(f));
  const items = [read(root + "/packages/mods/package.json"), read("an-mod/package.json")];
  for (const p of items) { delete p.devDependencies; delete p.scripts; }
  fs.writeFileSync("packages.json", JSON.stringify(items.map((manifest) => ({
    file: manifest.name.replace("@", "").replace("/", "-") + "-" + manifest.version + ".tgz", manifest,
  }))));
' "$root"
