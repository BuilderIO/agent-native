// @effect-diagnostics nodeBuiltinImport:off -- Catalog files require exclusive creation and bounded, no-follow reads.

import * as NodeCrypto from "node:crypto";
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";

import { directory } from "./ModDirectory.ts";
import { readModPackage } from "./modPackage.ts";
import type { SourceModPackage } from "./SourceModPackage.ts";
const maxBytes = 4 * 1024 * 1024;
const suffix = ".t3mod.json";
export async function readJson(
  file: string,
  limit = maxBytes,
): Promise<unknown> {
  const info = await NodeFSP.lstat(file);
  if (!info.isFile() || info.nlink !== 1 || info.size > limit)
    throw new Error("Invalid mod file");
  const { O_RDONLY, O_NOFOLLOW, O_NONBLOCK } = NodeFSP.constants;
  await using handle = await NodeFSP.open(
    file,
    O_RDONLY | O_NOFOLLOW | O_NONBLOCK,
  );
  const opened = await handle.stat();
  if (
    !opened.isFile() ||
    opened.ino !== info.ino ||
    opened.dev !== info.dev ||
    opened.size !== info.size
  )
    throw new Error("Mod file changed");
  const data = Buffer.alloc(info.size + 1);
  const { bytesRead } = await handle.read(data);
  if (bytesRead !== info.size) throw new Error("Mod file changed");
  try {
    return JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(
        data.subarray(0, bytesRead),
      ),
    );
  } catch (cause) {
    throw new Error("Expected a UTF-8 JSON mod file.", { cause });
  }
}

// Folder submissions remain untrusted and go through the same app-specific
// validation and review as the older single-file exports.
export async function readSourceModFile(file: string) {
  const root = await directory(NodePath.dirname(file));
  const value = await readJson(file);
  if (
    NodePath.basename(file) !== "mod.json" ||
    !value ||
    typeof value !== "object" ||
    !("schemaVersion" in value)
  )
    return value;
  const { manifest, patch, readme } = readModPackage(root);
  if (manifest.kind !== "source" || manifest.defaultOn)
    throw new Error("Expected a source mod");
  return {
    version: 1,
    app: manifest.app,
    base: manifest.base,
    name: manifest.title,
    instructions: manifest.metadata?.intent ?? manifest.description,
    context: readme,
    author: manifest.author,
    patch,
  };
}

export function filename(prefix: string, nameInput: string) {
  const name = nameInput.trim().toLowerCase();
  const slug = name.replace(/[^a-z0-9]+/g, "-").slice(0, 48);
  return `${prefix}-${slug}-${NodeCrypto.createHash("sha256").update(name).digest("hex").slice(0, 12)}${suffix}`;
}

export async function writeNew(path: string, mod: SourceModPackage) {
  await directory(NodePath.dirname(path));
  try {
    await NodeFSP.writeFile(path, JSON.stringify(mod), {
      flag: "wx",
      mode: 0o600,
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST")
      throw new Error(
        "A file with that name already exists. Choose a different name.",
        {
          cause: error,
        },
      );
    throw error;
  }
}
