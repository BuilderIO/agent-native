import { chmodSync, copyFileSync, cpSync } from "node:fs";

import { skillNames } from "../src/skills.ts";

copyFileSync("../docs/public/mods/index.json", "dist/catalog.json");
chmodSync("dist/cli.js", 0o755);
for (const name of skillNames)
  cpSync("../../skills/" + name, "skills/" + name, { recursive: true });
