import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

function editor(t, { connected = true, startError } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), "photo-fill-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const file = "apps/photocraft-web/agent-native.js";
  for (const patch of [
    "001-native.patch",
    "002-ai-fill.patch",
    "005-save-as-name.patch",
  ]) {
    execFileSync(
      "git",
      [
        "apply",
        "--no-index",
        "--include=" + file,
        resolve(import.meta.dirname, "../../../mods/photocraft", patch),
      ],
      { cwd },
    );
  }
  const parent = {};
  const messages = [];
  const port = Object.assign(new EventTarget(), {
    postMessage: (data) => messages.push(data),
  });
  const listeners = {};
  const window = {
    addEventListener(type, callback) {
      listeners[type] = callback;
    },
    dispatchEvent() {},
  };
  const downloads = [];
  const revoked = [];
  const timers = new Set();
  runInNewContext(readFileSync(join(cwd, file), "utf8"), {
    window,
    parent,
    location: { protocol: "https:" },
    document: {
      visibilityState: "visible",
      body: { append() {} },
      createElement: () => ({
        click() {
          if (startError) throw startError;
          downloads.push(this.href);
        },
        remove() {},
      }),
    },
    crypto: { randomUUID },
    Blob,
    URL: {
      createObjectURL: () => "blob:" + randomUUID(),
      revokeObjectURL: (url) => revoked.push(url),
    },
    performance,
    ArrayBuffer,
    Event,
    setTimeout(fn, delay) {
      fn.delay = delay;
      timers.add(fn);
      return fn;
    },
    clearTimeout(fn) {
      timers.delete(fn);
    },
  });
  if (connected)
    listeners.message({
      source: parent,
      origin: "https://app",
      data: { channel: "agent-native:editor" },
      ports: [port],
    });
  const receive = (data) => port.onmessage({ data });
  return {
    api: window.agentNative,
    close: () => port.dispatchEvent(new Event("close")),
    status: (enabled, ready) =>
      receive({ type: "imageEditStatus", enabled, ready, provider: "chatgpt" }),
    fill: () =>
      window.agentNative.startFill(Uint8Array.of(1), Uint8Array.of(2), ""),
    edits: () => messages.filter((m) => m.action === "edit"),
    reply: (id, data) => receive({ type: "imageEditResult", id, ...data }),
    expire: (ms = 245000) => {
      for (const fn of [...timers]) if (fn.delay <= ms) fn();
    },
    messages,
    downloads,
    revoked,
    downloaded: (url, name) =>
      listeners["agentNative.download"]({
        detail: { url, state: "completed", ...(name && { name }) },
      }),
  };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

test("a document save waits for a download only when a host can report it", (t) => {
  const standalone = editor(t, { connected: false });
  assert.equal(standalone.api.saveDocument("a.psd", Uint8Array.of(1)), false);
  assert.equal(standalone.downloads.length, 0);
  assert.notEqual(standalone.api.saveResult(), "");
  const hosted = editor(t);
  assert.equal(hosted.api.saveDocument("a.psd", Uint8Array.of(1)), true);
  assert.equal(hosted.api.saveResult(), "");
  hosted.downloaded(hosted.downloads[0]);
  assert.equal(hosted.api.saveResult(), "completed");
});

test("a save reports the name chosen in the save dialog, and only for that save", (t) => {
  const e = editor(t);
  for (const [chosen, reported] of [
    ["renamed.psd", "renamed.psd"],
    [undefined, ""],
    ["../renamed.psd", ""],
  ]) {
    e.api.saveDocument("a.psd", Uint8Array.of(1));
    e.downloaded(e.downloads.at(-1), chosen);
    assert.equal(e.api.saveResult(), "completed");
    assert.equal(e.api.savedName(), reported);
  }
});

test("a second save fails while one is pending, without replacing it", (t) => {
  const e = editor(t);
  e.api.saveDocument("a.psd", Uint8Array.of(1));
  assert.throws(
    () => e.api.saveDocument("b.psd", Uint8Array.of(2)),
    /Could not start another save/,
  );
  assert.equal(e.downloads.length, 1);
  assert.equal(e.revoked.length, 0);
  e.downloaded(e.downloads[0]);
  assert.equal(e.api.saveResult(), "completed");
});

test("a hosted download that cannot start throws and leaves nothing pending", (t) => {
  const startError = new Error("download blocked");
  const e = editor(t, { startError });
  for (const attempt of [1, 2]) {
    assert.throws(
      () => e.api.saveDocument("a.psd", Uint8Array.of(1)),
      (error) => error === startError,
    );
    assert.equal(e.revoked.length, attempt);
  }
  assert.equal(e.api.saveResult(), "interrupted");
});

test("AI Fill enabled with access routes the selection directly to the granted provider", (t) => {
  const e = editor(t);
  e.status(true, true);
  assert.equal(e.api.fillProvider(), "chatgpt");
  e.fill();
  assert.equal(e.edits().length, 1);
  assert.equal(e.edits()[0].provider, "chatgpt");
  assert.ok(!e.messages.some((m) => m.action === "configure"));
});

test("disabled or ungranted AI Fill keeps the local route and sends no pixels", async (t) => {
  const e = editor(t);
  for (const [enabled, ready] of [
    [false, true],
    [true, false],
  ]) {
    e.status(enabled, ready);
    assert.equal(e.api.fillProvider(), enabled ? "local" : "");
    e.fill();
    await settle();
    assert.equal(e.edits().length, 0);
  }
});

test("both deadlines leave the image untouched and allow retry, ignoring late replies", async (t) => {
  const e = editor(t);
  e.status(true, true);
  for (const deadline of ["guest", "host"]) {
    e.fill();
    const { id } = e.edits().at(-1);
    if (deadline === "guest") e.expire();
    else e.reply(id, { error: "timeout" });
    await settle();
    assert.equal(e.api.fillResult(), "timeout");
    assert.equal(e.api.takeFill(), undefined);
    e.fill();
    const retry = e.edits().at(-1);
    assert.notEqual(retry.id, id);
    e.reply(id, { imagePng: Uint8Array.of(7).buffer });
    e.reply(retry.id, { imagePng: Uint8Array.of(9).buffer });
    await settle();
    assert.equal(e.api.fillResult(), "done");
    assert.deepEqual([...e.api.takeFill()], [9]);
  }
});

test("cancel clears the edit without a timeout and setup has no edit deadline", async (t) => {
  const e = editor(t);
  e.status(true, true);
  e.fill();
  e.api.cancelFill();
  assert.equal(e.messages.at(-1).action, "cancel");
  e.expire();
  await settle();
  assert.equal(e.api.fillResult(), "");
  const setup = e.api.imageEdit.configure();
  const { id } = e.messages.at(-1);
  e.expire();
  assert.equal(e.messages.at(-1).action, "configure");
  e.reply(id, { ok: true });
  assert.equal(await setup, true);
});

test("status alone settles setup and a missing answer allows retry", async (t) => {
  const e = editor(t);
  e.status(true, false);
  const declined = e.api.imageEdit.configure();
  e.status(true, false);
  assert.equal(await declined, false);
  e.api.setupFill();
  e.expire(300000);
  await settle();
  assert.equal(e.api.fillResult(), "setup_timeout");
  e.api.takeFill();
  const connected = e.api.imageEdit.configure();
  const { id } = e.messages.at(-1);
  e.status(true, true);
  assert.equal(await connected, true);
  e.fill();
  e.reply(id, { ok: true });
  assert.equal(e.edits().length, 1);
  e.reply(e.edits()[0].id, { imagePng: Uint8Array.of(9).buffer });
  await settle();
  assert.equal(e.api.fillResult(), "done");
});

test("disconnect settles both an active fill and a cutout request", async (t) => {
  const e = editor(t);
  e.status(true, true);
  const fill = e.api.imageEdit.edit({
    id: randomUUID(),
    imagePng: Uint8Array.of(1).buffer,
    maskPng: Uint8Array.of(2).buffer,
    prompt: "",
  });
  const pending = e.api.cutout.status();
  assert.equal(e.edits().length, 1);
  e.close();
  await assert.rejects(fill, (reason) => reason === "not_connected");
  assert.equal((await pending).error, "unavailable");
});

test("disconnect clears the fill provider and ignores a late image", async (t) => {
  const e = editor(t);
  e.status(true, true);
  e.fill();
  const { id } = e.edits()[0];
  e.close();
  e.reply(id, { imagePng: Uint8Array.of(9).buffer });
  await settle();
  assert.equal(e.api.fillProvider(), "");
  assert.equal(e.api.fillResult(), "");
  assert.equal(e.api.takeFill(), undefined);
});
