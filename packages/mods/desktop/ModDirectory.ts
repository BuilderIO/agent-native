// @effect-diagnostics nodeBuiltinImport:off -- Check each directory component on the local filesystem.
import * as NodeFSP from "node:fs/promises";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

export async function directory(path: string) {
  if (!NodePath.isAbsolute(path) || path.includes("\0"))
    throw new Error("Invalid mod folder");
  // macOS exposes its system temporary directories through these aliases.
  const folder =
    NodeOS.platform() === "darwin"
      ? path.replace(/^\/(tmp|var)(?=\/|$)/, "/private/$1")
      : path;
  let current = NodePath.parse(folder).root;
  for (const part of folder.slice(current.length).split(NodePath.sep)) {
    if (part === "..") throw new Error("Invalid mod folder");
    current = NodePath.join(current, part);
    if (!(await NodeFSP.lstat(current)).isDirectory())
      throw new Error("Expected a folder without links");
  }
  return current;
}
