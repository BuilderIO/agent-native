import {
  chmodSync,
  copyFileSync,
  cpSync,
  mkdirSync,
  readFileSync,
  rmSync,
} from "node:fs";

import { bundledCatalog } from "../src/catalog.ts";
import { hash } from "../src/runtime.ts";
import { skillNames } from "../src/skills.ts";

copyFileSync("../docs/public/mods/index.json", "dist/catalog.json");
chmodSync("dist/cli.js", 0o755);
for (const name of skillNames)
  cpSync("../../skills/" + name, "skills/" + name, { recursive: true });

const data = bundledCatalog();
rmSync("dist/objects", { recursive: true, force: true });
mkdirSync("dist/objects");
function bundle(path: string, digest: string) {
  const file = "../../mods/" + path;
  if (hash(readFileSync(file)) !== digest)
    throw Error("Run pnpm catalog to refresh " + path);
  copyFileSync(file, "dist/objects/" + digest);
}
for (const { app, source } of data.mods)
  if (source) {
    const path = app + "/" + source.id;
    bundle(path + "/mod.json", source.manifest);
    bundle(path + "/changes.patch", source.patch);
  }
for (const app of data.apps)
  for (const entry of app.recipe ?? [])
    bundle(app.id + "/" + entry.file, entry.digest);
