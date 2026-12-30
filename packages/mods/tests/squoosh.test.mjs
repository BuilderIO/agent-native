import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

// Runs the size rule that Crop freely ships in its patch, without fetching Squoosh.
test("Crop freely keeps a circle round while Resize is on", async (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "squoosh-crop-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const file = readFileSync(
    "../../mods/squoosh/squoosh-crop-freely/changes.patch",
    "utf8",
  )
    .split(/^diff --git /m)
    .find((part) => part.startsWith("a/src/client/lazy-app/Compress/crop.ts "));
  assert.ok(file, "Missing crop.ts");
  const source = file
    .split("\n")
    .filter((line) => line.startsWith("+") && !line.startsWith("+++"))
    .map((line) => line.slice(1))
    .join("\n");
  writeFileSync(join(cwd, "package.json"), '{"type":"module"}');
  writeFileSync(join(cwd, "crop.ts"), source);
  const { resizeForCrop } = await import(
    pathToFileURL(join(cwd, "crop.ts")).href
  );

  const photo = { width: 900, height: 600 };
  const crop = { width: 300, height: 420 };
  const half = { enabled: true, width: 450, height: 300 };

  // A 200 px circle in the photo, cropped and resized, must stay round.
  const size = resizeForCrop(half, photo, crop);
  assert.deepEqual(size, { width: 450, height: 630 });
  assert.equal(
    Math.round((200 * size.width) / crop.width),
    Math.round((200 * size.height) / crop.height),
  );
  // Resetting the crop brings back the size from before.
  assert.deepEqual(resizeForCrop({ ...half, ...size }, crop, photo), {
    width: 450,
    height: 300,
  });
  // A size stretched on purpose stays as it is.
  const stretched = { enabled: true, width: 450, height: 450 };
  assert.deepEqual(resizeForCrop(stretched, photo, crop), {
    width: 450,
    height: 450,
  });
  // With Resize off, the size follows the crop.
  assert.deepEqual(
    resizeForCrop({ ...photo, enabled: false }, photo, crop),
    crop,
  );
});
