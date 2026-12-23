import { createHash } from "node:crypto";

import files from "../../tools/fast-guards/src/legacy-mod-readmes.json" with { type: "json" };

// These exact README bytes are part of installed package identities. Check any
// edited or newly authored README normally, including the same paths on update.
const originals: Readonly<Partial<Record<string, string>>> = files;

export function isLegacyModReadme(file: {
  path: string;
  text: string;
}): boolean {
  const expected = originals[file.path];
  return (
    !!expected &&
    createHash("sha256").update(file.text).digest("hex") === expected
  );
}
