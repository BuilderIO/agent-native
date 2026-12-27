import assert from "node:assert/strict";
import {
  mkdir,
  mkdtemp,
  rm,
  writeFile,
  readFile,
  readdir,
  symlink,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import {
  meetilyModelStat,
  prepareMeetilyModels,
} from "../desktop/MeetilySupport.ts";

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

test("a cancelled transfer clears its partial and preserves the original model", async (t) => {
  const profile = join(await workspace(t), "profile");
  await mkdir(profile);
  const controller = new AbortController();
  const first = await prepareMeetilyModels(profile);
  assert.equal(first.requiredBytes, 3411557594);
  const dir = join(
    profile,
    "Library/Application Support/com.meetily.ai/models/parakeet/parakeet-tdt-0.6b-v3-int8",
  );
  const file = join(dir, "encoder-model.int8.onnx");
  await writeFile(file, "prior model");
  const stale = ".download-12345678-abcd-4321-beef-123456789012";
  await writeFile(join(dir, stale), "partial", { mode: 0o600 });
  await writeFile(join(dir, ".download-user"), "unrelated");
  await symlink(file, join(dir, stale.replace("1234", "abcd")));
  const plan = await prepareMeetilyModels(profile, controller.signal);
  assert.equal((await readdir(dir)).includes(stale), false);
  await assert.rejects(
    plan.provision(async (_url, { signal }) => {
      return new Response(
        new ReadableStream({
          start(stream) {
            stream.enqueue(new Uint8Array(64));
            signal.addEventListener(
              "abort",
              () => stream.error(signal.reason),
              { once: true },
            );
            setImmediate(() => controller.abort());
          },
        }),
      );
    }),
    { name: "AbortError" },
  );
  assert.equal(await readFile(file, "utf8"), "prior model");
  assert.deepEqual(
    (await readdir(dir)).sort(),
    [
      ".download-user",
      stale.replace("1234", "abcd"),
      "encoder-model.int8.onnx",
    ].sort(),
  );
});
