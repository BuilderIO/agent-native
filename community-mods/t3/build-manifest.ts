// Regenerates manifest.json from the reviewed mod files in this directory.
// Run from anywhere: node community-mods/t3/build-manifest.ts
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const directory = dirname(fileURLToPath(import.meta.url));
const files: { path: string; size: number; sha: string }[] = [];

function collect(folder: string, allowCapability: boolean) {
  for (const entry of readdirSync(join(directory, folder), {
    withFileTypes: true,
  })) {
    const path = `${folder}/${entry.name}`;
    // Old readers ignore nested paths even when they share the same app revision.
    if (
      allowCapability &&
      entry.isDirectory() &&
      entry.name === "guest-preview-picker-v1"
    ) {
      collect(path, false);
      continue;
    }
    if (!entry.isFile() || !entry.name.endsWith(".t3mod.json")) continue;
    const bytes = readFileSync(join(directory, path));
    // The app compares this with the git blob id of the file it downloads.
    const sha = createHash("sha1")
      .update(`blob ${bytes.length}\0`)
      .update(bytes)
      .digest("hex");
    files.push({ path, size: bytes.length, sha });
  }
}

for (const base of readdirSync(directory, { withFileTypes: true })) {
  if (base.isDirectory() && /^[0-9a-f]{40}$/.test(base.name))
    collect(base.name, true);
}

files.sort((a, b) => a.path.localeCompare(b.path));
writeFileSync(
  join(directory, "manifest.json"),
  JSON.stringify({ version: 1, files }, null, 2) + "\n",
);
console.log(
  `manifest.json lists ${files.length} mod${files.length === 1 ? "" : "s"}`,
);
