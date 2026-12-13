// Regenerates manifest.json from the reviewed mod files in this directory.
// Run from anywhere: node community-mods/t3/build-manifest.ts
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const directory = dirname(fileURLToPath(import.meta.url));
const files: { path: string; size: number; sha: string }[] = [];

for (const base of readdirSync(directory, { withFileTypes: true })) {
  if (!base.isDirectory() || !/^[0-9a-f]{40}$/.test(base.name)) continue;
  for (const name of readdirSync(join(directory, base.name)).sort()) {
    if (!name.endsWith(".t3mod.json")) continue;
    const bytes = readFileSync(join(directory, base.name, name));
    // The app compares this with the git blob id of the file it downloads.
    const sha = createHash("sha1")
      .update(`blob ${bytes.length}\0`)
      .update(bytes)
      .digest("hex");
    files.push({ path: `${base.name}/${name}`, size: bytes.length, sha });
  }
}

files.sort((a, b) => a.path.localeCompare(b.path));
writeFileSync(
  join(directory, "manifest.json"),
  JSON.stringify({ version: 1, files }, null, 2) + "\n",
);
console.log(
  `manifest.json lists ${files.length} mod${files.length === 1 ? "" : "s"}`,
);
