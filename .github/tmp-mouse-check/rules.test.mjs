import assert from "node:assert/strict";
import test from "node:test";

import { gestures, Programs, recording, Unsafe } from "./rules.mjs";

/** A made-up window that does what a press asks for, unless `answers` or `change` say otherwise. */
function screen({ answers = [], deaf = false, change } = {}) {
  let state = { id: 5, x: 60, y: 150, width: 1440, height: 900, downs: 0, ups: 0, drags: 0, held: 0, strips: 0 };
  const presses = [];
  const lines = {};
  return {
    presses,
    lines,
    wait: async () => {},
    log: (name, ok, fields) => (lines[name] = { ok, ...fields }),
    facts: () => {
      if (!state) throw new Unsafe("NO_FACTS");
      return { ...state };
    },
    press: async (_, args) => {
      presses.push(args);
      const code = answers[presses.length - 1] ?? "OK";
      const [, y, dx = 0, dy = 0] = args;
      if (code === "OK" && !deaf) {
        if (y < 40) state = { ...state, strips: state.strips + 1, x: state.x + dx, y: state.y + dy };
        else {
          const drags = dx ? 12 : 0;
          state = { ...state, downs: state.downs + 1, ups: state.ups + 1, drags: state.drags + drags, held: state.held + drags };
        }
      }
      if (change) state = change(state, presses.length);
      return { code };
    },
  };
}
const stops = (s, code) => assert.rejects(gestures(s), (error) => error instanceof Unsafe && error.code === code);

test("all four gestures", async () => {
  const s = screen();
  await gestures(s);
  assert.equal(s.presses.length, 4);
  assert.ok(Object.values(s.lines).every((line) => line.ok));
});
test("a press without effect is reported and is no safety stop, but nothing is dragged back", async () => {
  const s = screen({ deaf: true });
  await gestures(s);
  assert.deepEqual(s.presses, [[700, 450], [400, 20, 40, 30], [500, 400, 120, 60, 1]]);
  assert.ok(Object.values(s.lines).every((line) => !line.ok && !line.stopped));
});
for (const code of ["NOT_ALLOWED", "SYSTEM_PROMPT", "WRONG_WINDOW", "NOT_RELEASED", "TIMEOUT", "NO_ANSWER"])
  test(`${code} ends all input`, async () => {
    const s = screen({ answers: [code] });
    await stops(s, code);
    assert.equal(s.presses.length, 1);
  });
test("lost during the outbound drag: nothing is dragged back", async () => {
  const s = screen({ answers: ["OK", "LOST_DURING_DRAG"] });
  await stops(s, "LOST_DURING_DRAG");
  assert.equal(s.presses.length, 2);
});
test("only half of the way: nothing follows", async () => {
  const s = screen({ change: (state, n) => (n === 2 ? { ...state, x: 80 } : state) });
  await stops(s, "WINDOW_NOT_IN_PLACE");
  assert.equal(s.presses.length, 2);
});
test("the window is gone after the first press", async () => {
  const s = screen({ change: () => undefined });
  await stops(s, "NO_FACTS");
  assert.equal(s.presses.length, 1);
});

function camera({ prompts = [0, 0], result, clip = { width: 1280, height: 800, video: 1, audio: 0, seconds: 7 } }) {
  const c = { records: 0, lines: {} };
  return Object.assign(c, {
    log: (name, ok, fields) => (c.lines[name] = { ok, ...fields }),
    prompts: async () => prompts.shift(),
    record: async () => (c.records++, result),
    inspect: async () => clip,
  });
}
test("a good clip", async () => {
  const c = camera({ result: { status: 0, out: '{"code":"OK","number":168}' } });
  await recording(c);
  assert.ok(c.lines.clip.ok && c.lines.clip_facts.ok);
});
test("a failed, a stopped and a silent recorder are reported, and nothing is inspected", async () => {
  for (const [result, code] of [
    [{ status: 3, out: '{"code":"NOT_ALLOWED","number":0}' }, "NOT_ALLOWED"],
    [null, "TIMEOUT"],
    [{ status: null, out: "" }, "NO_ANSWER"],
  ]) {
    const c = camera({ result });
    await recording(c);
    assert.deepEqual([c.lines.clip.ok, c.lines.clip.helper, c.lines.clip_facts], [false, code, undefined]);
  }
});
test("a system prompt stops before or after the recording", async () => {
  const before = camera({ prompts: [1] });
  await assert.rejects(recording(before), { code: "SYSTEM_PROMPT" });
  assert.equal(before.records, 0);
  await assert.rejects(recording(camera({ prompts: [0, 1], result: { status: 3, out: "" } })), { code: "SYSTEM_PROMPT" });
});

const node = (code) => [process.execPath, ["-e", code]];
const gone = (pid) => assert.throws(() => process.kill(pid, 0), { code: "ESRCH" });
test("programs: already ended, missing, stubborn and too slow", async () => {
  const p = new Programs();
  const quick = p.start(...node("console.log(1)"));
  assert.equal((await quick.ended).out, "1\n");
  const missing = p.start("/nonexistent/program", []);
  assert.equal((await missing.ended).signal, "NOT_STARTED");
  const stubborn = p.start(...node("process.on('SIGTERM',()=>{});setInterval(()=>{},9);console.log(1)"));
  await new Promise((resolve) => stubborn.child.stdout.once("data", resolve));
  assert.equal(await p.run(...node("setInterval(()=>{},9)"), 300), null);
  assert.equal(await p.close(), true);
  gone(stubborn.child.pid);
});
test("programs: one that can't be stopped is never called clean", async () => {
  const p = new Programs();
  const entry = p.start(...node("setInterval(()=>{},9)"));
  const kill = entry.child.kill;
  entry.child.kill = () => false;
  const stop = p.stop.bind(p);
  p.stop = (e) => stop(e, 50);
  assert.equal(await p.close(), false);
  kill.call(entry.child, "SIGKILL");
  await entry.ended;
});
