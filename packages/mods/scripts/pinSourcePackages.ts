// @effect-diagnostics nodeBuiltinImport:off -- Local review tool reads the checked-in mod folders.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import { readModPackage } from "../desktop/modPackage.ts";

// Only source mods use this index. The native adapters pin their own binaries and packages.
// Never run this during a build. Review the generated diff alongside the package.
const root = NodePath.join(import.meta.dirname, "../../../mods");
const pins: Record<string, string> = {};
const ids = new Set<string>();
for (const file of NodeFS.globSync("*/*/mod.json", { cwd: root }).sort()) {
  const { manifest, digest } = readModPackage(
    NodePath.join(root, NodePath.dirname(file)),
  );
  if (ids.has(manifest.id)) throw new Error("Duplicate mod ID " + manifest.id);
  ids.add(manifest.id);
  if (manifest.kind === "source")
    pins[manifest.app + "/" + manifest.id] = digest;
}
NodeFS.writeFileSync(
  NodePath.join(root, "source-lock.json"),
  JSON.stringify(pins, null, 2) + "\n",
);
