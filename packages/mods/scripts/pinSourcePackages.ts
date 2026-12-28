// @effect-diagnostics nodeBuiltinImport:off -- Local review tool reads the checked-in mod folders.
import * as NodeChildProcess from "node:child_process";
import * as NodeCrypto from "node:crypto";
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import { readModPackage } from "../desktop/modPackage.ts";

// Only source mods use this index. The native adapters pin their own binaries and packages.
// Never run this during a build. Review the generated diff alongside the package.
const root = NodePath.join(import.meta.dirname, "../../../mods");
// Desktop can only update an installed mod while its exact patch still ships.
function requireShippedPatch(folder: string) {
  const shipped = NodeChildProcess.spawnSync(
    "git",
    ["show", `origin/main:mods/${folder}/changes.patch`],
    { cwd: root, maxBuffer: 64 * 1024 * 1024 },
  );
  if (shipped.status !== 0) return;
  const current = NodeFS.readFileSync(
    NodePath.join(root, folder, "changes.patch"),
  );
  if (current.equals(shipped.stdout)) return;
  const digest = NodeCrypto.hash("sha256", shipped.stdout);
  const kept = NodePath.join(folder, "previous", digest + ".patch");
  if (!NodeFS.existsSync(NodePath.join(root, kept)))
    throw new Error(
      `Keep the version people already installed: save origin/main's mods/${folder}/changes.patch as mods/${kept} and add its ID to previousPatchIds.`,
    );
}
const pins: Record<string, string> = {};
const ids = new Set<string>();
for (const file of NodeFS.globSync("*/*/mod.json", { cwd: root }).sort()) {
  const { manifest, digest } = readModPackage(
    NodePath.join(root, NodePath.dirname(file)),
  );
  if (ids.has(manifest.id)) throw new Error("Duplicate mod ID " + manifest.id);
  ids.add(manifest.id);
  if (manifest.kind === "source") requireShippedPatch(NodePath.dirname(file));
  if (manifest.kind === "source")
    pins[manifest.app + "/" + manifest.id] = digest;
}
NodeFS.writeFileSync(
  NodePath.join(root, "source-lock.json"),
  JSON.stringify(pins, null, 2) + "\n",
);
