import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

test("a late mask from a cancelled cutout cannot fail the next request", async (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "cutout-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const file = "apps/photocraft-web/agent-native.js";
  execFileSync(
    "git",
    [
      "apply",
      "--no-index",
      "--include=" + file,
      resolve("../../mods/photocraft/001-native.patch"),
    ],
    { cwd },
  );
  const parent = {};
  const window = {
    addEventListener(type, listener) {
      if (type === "message") window.receive = listener;
    },
    dispatchEvent() {},
  };
  const port = { addEventListener() {}, postMessage() {} };
  runInNewContext(readFileSync(join(cwd, file), "utf8"), {
    parent,
    window,
    location: { protocol: "https:" },
    document: { visibilityState: "visible" },
    crypto: { randomUUID },
    ArrayBuffer,
    Event,
    setTimeout,
    clearTimeout,
  });
  window.receive({
    origin: "https://app",
    source: parent,
    data: { channel: "agent-native:editor" },
    ports: [port],
  });
  const { cutout } = window.agentNative;
  const run = (id) =>
    cutout.run({ id, width: 2, height: 1, rgba: new ArrayBuffer(8) });
  const reply = (id, bytes) =>
    port.onmessage({
      data: { type: "cutoutResult", id, mask: Uint8Array.from(bytes).buffer },
    });
  const first = run("old");
  cutout.cancel("old");
  assert.equal((await first).error, "cancelled");
  const second = run("new");
  reply("old", [0, 255]);
  reply("new", [255, 0]);
  const result = await second;
  assert.equal(result.error, undefined);
  assert.deepEqual([...new Uint8Array(result.mask)], [255, 0]);
});
