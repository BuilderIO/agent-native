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

// Only the build scripts' current outputs go to public/. Keep the reusable
// bytes outside that tree and verify them before skipping the encoder.
export function imageCache(
  kind: "pictures" | "cards",
  generator: URL,
  extraInputs?: () => string,
  root = process.env.GITHUB_ACTIONS
    ? fileURLToPath(new URL("../.generated/image-cache/", import.meta.url))
    : undefined,
) {
  const directory = root && join(root, kind);
  const keys = new Set<string>();
  let hits = 0;
  let version: string | undefined;
  if (directory) {
    try {
      mkdirSync(directory, { recursive: true });
      version = digest(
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
    } catch {
      // A read-only workspace or missing generator just disables caching.
    }
  }
  return {
    async get(input: string, render: () => Promise<Buffer>) {
      if (!directory || !version) return render();
      const key = digest(version + input);
      const file = join(directory, key);
      const checksum = (bytes: Buffer) =>
        createHash("sha256").update(key).update(bytes).digest("hex");
      keys.add(key);
      try {
        const entry = readFileSync(file);
        const bytes = entry.subarray(64);
        if (
          bytes.length &&
          entry.toString("ascii", 0, 64) === checksum(bytes)
        ) {
          hits++;
          return bytes;
        }
      } catch {
        // Missing or inaccessible entry. Render errors still fail the build.
      }
      const bytes = await render();
      try {
        writeFileSync(
          file,
          Buffer.concat([Buffer.from(checksum(bytes)), bytes]),
        );
      } catch {
        // The rendered image is still usable.
      }
      return bytes;
    },
    finish() {
      if (!directory || !version) return;
      try {
        for (const file of readdirSync(directory)) {
          if (!keys.has(file) && file !== "manifest")
            unlinkSync(join(directory, file));
        }
        writeFileSync(join(directory, "manifest"), [...keys].sort().join("\n"));
        console.log("Reused " + hits + " " + kind + " from the image cache");
      } catch {
        // Cache maintenance is optional.
      }
    },
  };
}
