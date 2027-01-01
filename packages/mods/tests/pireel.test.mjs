import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";

const root = resolve(import.meta.dirname, "../../..");

test("Pireel local patch matches the public catalog digest and keeps secondary-only media drafts restorable", () => {
  const patchPath = resolve(root, "mods/pireel/001-local.patch");
  const patch = readFileSync(patchPath, "utf8");
  const digest = createHash("sha256").update(patch).digest("hex");

  const index = JSON.parse(
    readFileSync(resolve(root, "packages/docs/public/mods/index.json"), "utf8"),
  );
  const pireel = index.apps.find((app) => app.id === "pireel");
  assert.ok(pireel, "Expected pireel app entry in mods/index.json");
  assert.deepEqual(pireel.recipe, [{ file: "001-local.patch", digest }]);

  const persistSection = patch
    .split(/^diff --git /m)
    .find((section) =>
      section.startsWith("a/packages/studio-ui/src/use-draft-persist.ts "),
    );
  assert.ok(
    persistSection,
    "Expected use-draft-persist.ts hunk in Pireel patch",
  );
  assert.match(persistSection, /projectDocumentHasTimelineContent/);
  assert.match(persistSection, /export function hasDraftTimelineContent/);
  assert.doesNotMatch(
    persistSection,
    /^\+\s*if \(!d \|\| \(!hasTimelineContent\(d\.comp\) && !d\.context\?\.outputs\?\.inactive\.length\)\) return null;/m,
  );

  const workbenchSection = patch
    .split(/^diff --git /m)
    .find((section) =>
      section.startsWith("a/packages/studio-ui/src/hyperframes-workbench.tsx "),
    );
  assert.ok(
    workbenchSection,
    "Expected hyperframes-workbench.tsx hunk in Pireel patch",
  );
  assert.match(workbenchSection, /projectDocumentHasTimelineContent/);

  const baseFiles = new Set(
    [...patch.matchAll(/^diff --git a\/(\S+) b\/\S+$/gm)].map((m) => m[1]),
  );
  for (const modId of ["pireel-correct-all", "pireel-import-captions"]) {
    const modPatch = readFileSync(
      resolve(root, `mods/pireel/${modId}/changes.patch`),
      "utf8",
    );
    const modFiles = [
      ...modPatch.matchAll(/^diff --git a\/(\S+) b\/\S+$/gm),
    ].map((m) => m[1]);
    for (const file of modFiles) {
      assert.equal(
        baseFiles.has(file),
        false,
        `${modId} overlaps with 001-local.patch on ${file}`,
      );
    }
  }
});
