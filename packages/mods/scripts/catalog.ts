import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { apps } from "../../docs/app/components/store-site/store-content";
import { mods } from "../../docs/app/components/store-site/store-mods-data";
import {
  modName,
  modSummary,
} from "../../docs/app/components/store-site/store-mods-text";

const [desktop, commit] = process.argv.slice(2);
if (!desktop || !/^[a-f0-9]{40}$/.test(commit))
  throw Error("Usage: pnpm catalog <Desktop export directory> <commit>");
const read = (path: string) =>
  readFileSync(join(desktop, "agent-native/mods", path), "utf8");
const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const slugs: Partial<Record<string, string>> = {
  "agent-inbox": "inbox",
  "figcraft-classic": "figcraft-classic-tools",
  "photocraft-history": "photocraft-history-wipe",
  "pdfcraft-ocr": "pdfcraft-compare-ocr",
  "hyperframes-narration": "hyperframes-linked-narration",
  "squoosh-batch": "squoosh-batch-compression",
  "excalidraw-code": "excalidraw-code-window",
};
// Record only comparisons made with the complete source recipe at these pins.
const comparisons: Record<
  string,
  { stock: string; payload: string; recipe: string }
> = {
  "2a696b17c934e47bf6422aa2d670e0a5ba6cc07b1ff25f6f983545aff6522823": {
    recipe: "desktop",
    stock: "0ba393614836934528b473a2da57bf610c54d2ab",
    payload: "d254aaccb31f05828bd6d0a3796a001d262528e6",
  },
  "3f4c8e719b70d42407d9166ccffeaebd22114e6d43221c9edda4a8932624e04f": {
    recipe: "upstream",
    stock: "d3311e5625898710e0479761bcff509a2e4e6ee9",
    payload: "4ca1fbfa364310c7456db18db5711ba8958f17df",
  },
};
const packages = new Map();
const targets = new Map<string, string>();
for (const path of Object.keys(JSON.parse(read("source-lock.json")))) {
  const manifest = read(path + "/mod.json"),
    patch = read(path + "/changes.patch");
  const { app, id, base, version, kind } = JSON.parse(manifest);
  const slug = slugs[id] ?? id;
  if (
    kind !== "source" ||
    path !== app + "/" + id ||
    !mods.some((m) => m.id === slug && m.app === app) ||
    packages.has(slug)
  )
    throw Error("Unmatched package " + path);
  if (targets.has(app) && targets.get(app) !== base)
    throw Error("Mixed pins for " + app);
  targets.set(app, base);
  packages.set(slug, {
    id,
    version,
    base,
    manifest: hash(manifest),
    patch: hash(patch),
    proof: comparisons[hash(patch)],
    identity: hash((app === "t3" ? base : "") + patch),
  });
}
const index = {
  schemaVersion: 1,
  desktop: commit,
  apps: apps.flatMap(({ id, name, source }) => {
    const repo = /^https:\/\/github.com\/([\w.-]+\/[\w.-]+)/.exec(source)?.[1];
    if (!repo) return [];
    const base = targets.get(id);
    const recipe = base
      ? readdirSync(join(desktop, "agent-native/mods", id))
          .filter((f) => /^\d+.*\.patch$/.test(f))
          .sort()
          .map((file) => ({ file, digest: hash(read(id + "/" + file)) }))
      : undefined;
    return [{ id, name, repo, base, recipe }];
  }),
  mods: mods.map(({ id, app }) => ({
    id,
    app,
    title: modName(id),
    summary: modSummary(id),
    url: "https://www.agent-native.com/apps/mods/" + id + "/",
    status: packages.has(id) ? "source" : "desktop",
    source: packages.get(id),
  })),
};
for (const id of targets.keys())
  if (!index.apps.some((a) => a.id === id)) throw Error("Missing target " + id);
const json = JSON.stringify(index, null, 2) + "\n";
writeFileSync("../docs/public/mods/index.json", json);
console.log(
  index.mods.length,
  "listings,",
  packages.size,
  "source packages,",
  targets.size,
  "pinned apps",
);
