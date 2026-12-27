import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { meetilyModelStat } from "../desktop/MeetilySupport.ts";

async function workspace(t) {
  const root = await mkdtemp(join(tmpdir(), "meetily-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

test("a missing Meetily download needs no cleanup", async (t) => {
  const path = join(await workspace(t), "missing.part");
  assert.equal(await meetilyModelStat(path), null);
});

test("Meetily propagates a download path error other than ENOENT", async (t) => {
  const file = join(await workspace(t), "model");
  await writeFile(file, "existing");
  assert.equal((await meetilyModelStat(file)).isFile(), true);
  await assert.rejects(meetilyModelStat(join(file, "download.part")), {
    code: "ENOTDIR",
  });
});
