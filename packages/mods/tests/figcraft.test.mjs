import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

// Exercise the actual new file in the patch, without a second copy of the adapter.
const patch = readFileSync(
  new URL("../../../mods/figcraft/001-native.patch", import.meta.url),
  "utf8",
);
const script = patch
  .split("+++ b/apps/figcraft-web/agent-native.js\n")[1]
  .split("\ndiff --git ")[0]
  .split("\n")
  .slice(1)
  .map((line) => line.slice(1))
  .join("\n");

function guest() {
  const parent = {};
  const listeners = {};
  const events = [];
  const window = {
    dispatchEvent() {},
    addEventListener(key, listener) {
      listeners[key] = listener;
    },
  };
  runInNewContext(script, {
    window,
    parent,
    location: { protocol: "https:" },
    document: { visibilityState: "visible" },
    crypto: { randomUUID },
    Event,
    setTimeout,
    clearTimeout,
  });
  const port = { postMessage: (event) => events.push(event) };
  listeners.message({
    source: parent,
    origin: "https://app",
    data: { channel: "agent-native:editor" },
    ports: [port],
  });
  return {
    api: window.agentNative,
    send: (data) => port.onmessage({ data }),
    events,
    window,
  };
}

test("a pinned read returns only opaque solid colours on the original page", async () => {
  const { api, send, events, window } = guest();
  api.takeContent("board:rev:3:42");
  const target = events.findLast((e) => e.type === "canvas").target;
  const solid = { type: "solid", color: "#abCD01" };
  const children = [
    { fills: [solid] },
    { fills: [solid, { ...solid, visible: false, color: "#222222" }] },
    { fills: [{ ...solid, opacity: 0.2 }] },
    { opacity: 0.2, fills: [solid] },
    { visible: false, fills: [solid] },
    { opacity: 0.4, children: [{ fills: [solid] }] },
    { type: "LINE", fills: [solid] },
    { fills: [{ type: "image", url: "private" }] },
    { fills: [{ type: "gradient", color: "#123456" }] },
    { fills: [{ type: "solid", color: "not-a-color" }] },
  ];
  let requests = 0;
  window.figcraft = {
    async request(command, options) {
      requests++;
      assert.equal(command, "document.inspect");
      assert.equal(options.fields.includes("fills"), !options.allPages);
      return { pages: [{ id: 42, children }, { id: 69, children: [{ name: "elsewhere" }] }] };
    },
  };
  async function read(pinned, address = target) {
    send({ type: "readElements", id: 1, target: address, expires: Date.now() + 10000, pinned });
    await new Promise((resolve) => setImmediate(resolve));
    return events.at(-1);
  }
  const pinned = await read(true);
  assert.equal(pinned.ok, true);
  assert.deepEqual(Array.from(pinned.data.elements, (n) => n.fill ?? null), [
    "#ABCD01",
    "#ABCD01",
    ...Array(9).fill(null),
  ]);
  assert.doesNotMatch(JSON.stringify(pinned), /private|elsewhere/);
  assert.ok((await read(false)).data.elements.every((n) => !("fill" in n)));
  assert.equal((await read(true, "stale")).ok, false);
  assert.equal(requests, 2);
});

test("a follow-up needs a local tag on this pin and Stop drops late answers", async () => {
  const { api, send, events, window } = guest();
  const mentions = () => events.filter((e) => e.type === "mention");
  const write = (name, owner = "me", doc = "1", page = "2") =>
    api.comment(name, doc, "3", "Make it green", page, 1, 2, owner, 0);
  const answer = () => JSON.parse(api.response("1", "3", "2", "me"));
  send({ type: "assistants", assistants: [{ handle: "local", name: "Local" }] });
  write("");
  assert.equal(mentions().length, 0);
  write("Local");
  const first = mentions()[0];
  send({ type: "result", id: first.id, ok: true });
  await Promise.resolve();
  assert.equal(answer()[0].working, true);
  const id = first.mention.deliveryId;
  api.stopMention(id);
  api.stopMention(id);
  assert.equal(events.filter((e) => e.type === "stopMention").length, 1);
  send({ type: "reply", deliveryId: id, text: "Late" });
  assert.equal(answer()[0].text, "Stopped");
  write("", "other");
  write("", "me", "4");
  write("", "me", "1", "5");
  assert.equal(mentions().length, 1);
  write("");
  const second = mentions()[1];
  assert.notEqual(second.mention.deliveryId, id);
  assert.equal(second.mention.handle, "local");
  send({ type: "result", id: second.id, ok: true });
  window.figcraft = {
    request: async () => ({ comments: [{ id: 3, text: "Make it green", replies: [] }] }),
  };
  await send({ type: "reply", deliveryId: second.mention.deliveryId, edited: true, text: "Changed" });
  assert.equal(answer()[1].text, "Changed");
  assert.equal(answer()[1].working, false);
  assert.deepEqual(JSON.parse(api.response("1", "3", "2", "other")), []);
});
