import { createHash } from "node:crypto";
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

export function digest(input: string | Buffer) {
  return createHash("sha256").update(input).digest("hex");
}

function tryCache<T>(entry: string, operation: () => T) {
  try {
    return operation();
  } catch (error) {
    const code =
      error instanceof Error && "code" in error ? error.code : undefined;
    if (code !== "ENOENT") {
      console.warn(
        "Docs image cache: " +
          entry +
          " unavailable (" +
          (typeof code === "string" ? code : "unexpected error") +
          ")",
      );
    }
    return undefined;
  }
}

export function imageCache(
  kind: "pictures" | "cards",
  generator: URL,
  extraInputs?: () => string,
  // guard:allow-env-credential — GitHub sets this flag on its runners; it isn’t a credential.
  root = process.env.GITHUB_ACTIONS
    ? fileURLToPath(new URL("../.generated/image-cache/", import.meta.url))
    : undefined,
) {
  const directory = root && join(root, kind);
  const keys = new Set<string>();
  let hits = 0;
  const version =
    directory &&
    tryCache(kind, () => {
      mkdirSync(directory, { recursive: true });
      return digest(
        JSON.stringify([
          process.platform,
          process.arch,
          process.version,
          sharp.versions,
          extraInputs?.(),
          digest(readFileSync(generator)),
          digest(readFileSync(new URL(import.meta.url))),
        ]),
      );
    });
  return {
    async get(input: string, render: () => Promise<Buffer>) {
      if (!directory || !version) return render();
      const key = digest(version + input);
      const file = join(directory, key);
      const checksum = (bytes: Buffer) =>
        createHash("sha256").update(key).update(bytes).digest("hex");
      keys.add(key);
      const entry = tryCache(key, () => readFileSync(file));
      if (entry) {
        const bytes = entry.subarray(64);
        if (
          bytes.length &&
          entry.toString("ascii", 0, 64) === checksum(bytes)
        ) {
          hits++;
          return bytes;
        }
        console.warn(
          "Docs image cache: " + key + " failed integrity check, rebuilding",
        );
      }
      const bytes = await render();
      tryCache(key, () => {
        writeFileSync(
          file,
          Buffer.concat([Buffer.from(checksum(bytes)), bytes]),
        );
      });
      return bytes;
    },
    finish() {
      if (!directory || !version) return;
      tryCache(kind, () => {
        for (const file of readdirSync(directory)) {
          if (!keys.has(file) && file !== "manifest")
            unlinkSync(join(directory, file));
        }
        writeFileSync(join(directory, "manifest"), [...keys].sort().join("\n"));
        console.log("Reused " + hits + " " + kind + " from the image cache");
      });
    },
  };
}
