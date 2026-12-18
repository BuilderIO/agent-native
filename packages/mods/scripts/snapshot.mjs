import { chmodSync, copyFileSync } from "node:fs";
copyFileSync("../docs/public/mods/index.json", "dist/catalog.json");
chmodSync("dist/cli.js", 0o755);
