import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

const cache = ".tmp/ci-tsup";
const manifest = path.join(cache, "manifest");

type Bundle = { dir: string; expectedOutputs: string[] };

// Exports alone don't cover split chunks, sourcemaps or the CLI binaries.
function fingerprint(bundles: Bundle[]): string | undefined {
  const digest = createHash("sha256");
  for (const { dir, expectedOutputs } of bundles) {
    if (
      !expectedOutputs.every((output) =>
        existsSync(path.join(cache, dir, output)),
      )
    )
      return;
    const dist = path.join(cache, dir, "dist");
    const names: string[] = [];
    for (const entry of readdirSync(dist, {
      recursive: true,
      withFileTypes: true,
    })) {
      if (entry.isDirectory()) continue;
      if (!entry.isFile()) return;
      names.push(path.join(entry.parentPath, entry.name));
    }
    for (const name of names.sort()) {
      const content = readFileSync(name);
      digest
        .update(JSON.stringify([path.relative(cache, name), content.length]))
        .update(content);
    }
  }
  return digest.digest("hex");
}

export function prepareBundles(
  bundles: Bundle[],
  mode: "restore" | "publish",
): boolean {
  const hit =
    mode === "restore" &&
    existsSync(manifest) &&
    fingerprint(bundles) === readFileSync(manifest, "utf8");
  for (const { dir } of bundles) {
    // The incremental cache can contain chunks from a previous build.
    const dist = path.join(dir, "dist");
    rmSync(dist, { recursive: true, force: true });
    if (hit) renameSync(path.join(cache, dist), dist);
  }
  rmSync(cache, { recursive: true, force: true });
  return hit;
}

export function stageBundles(bundles: Bundle[]) {
  for (const { dir } of bundles) {
    const dist = path.join(dir, "dist");
    cpSync(dist, path.join(cache, dist), { recursive: true });
  }
  const digest = fingerprint(bundles);
  if (!digest) throw new Error("CI bundle build is missing an exported file");
  writeFileSync(manifest, digest);
}
