// Tries the decisions with stand-ins: no app, no window and no real picture.
import assert from "node:assert/strict";
import { existsSync, linkSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { crc32, deflateSync } from "node:zlib";

import { judge, painted, pixels, ratio } from "./contrast.mjs";
import standIn from "../tmp-chat-standin/standin.cjs";
import { published } from "./media.mjs";
import { isTheOne, standInFile, unansweredQuestions } from "./questions.mjs";
import { read } from "./report.mjs";
import { Stop, awaitAnswer, compare, reasonOf, runCases } from "./runner.mjs";
import { stage } from "./stage.mjs";
import { buttonChanges, caught, exactly, noWeaker, onlyThese, settingsRight } from "./verdict.mjs";

/** A PNG like the browser's. Each row says its filter, and the pixels are filtered with it as an encoder does. */
function png(width, rows, { alpha = false, depth = 8, interlaced = 0 } = {}) {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
    const [length, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
    length.writeUInt32BE(data.length);
    sum.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, sum]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(rows.length, 4);
  head.set([depth, alpha ? 6 : 2, 0, 0, interlaced], 8);
  const n = alpha ? 4 : 3;
  const flat = rows.map(({ colors }) => colors.flatMap((color) => [...color, ...(alpha ? [255] : [])]));
  const lines = rows.map(({ filter }, y) => [
    filter,
    ...flat[y].map((value, x) => {
      const left = x >= n ? flat[y][x - n] : 0;
      const up = y ? flat[y - 1][x] : 0;
      const corner = y && x >= n ? flat[y - 1][x - n] : 0;
      const guess = left + up - corner;
      const near = [left, up, corner].reduce((best, one) => (Math.abs(guess - one) < Math.abs(guess - best) ? one : best));
      return (value - [0, left, up, (left + up) >> 1, near][filter]) & 255;
    }),
  ]);
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", head),
    chunk("IDAT", deflateSync(Buffer.from(lines.flat()))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
const white = [255, 255, 255];
const black = [0, 0, 0];
const gray = [119, 119, 119];
const row = (filter, ...colors) => ({ filter, colors });

test("the ratio of two colors", () => {
  assert.equal(ratio(white, black), 21);
  assert.equal(ratio(black, white), 21);
  assert.equal(ratio(gray, gray), 1);
  assert.equal(Math.round(ratio(gray, white) * 100) / 100, 4.48); // The well-known gray that is just too light.
});
for (const alpha of [false, true])
  test("every filter of a picture gives its pixels back" + (alpha ? ", with transparency" : ""), () => {
    const line = [white, gray, [1, 2, 3], [250, 9, 77]];
    const rows = [0, 1, 2, 3, 4, 4, 3, 2, 1].map((filter, i) => row(filter, ...line.slice(i % 4), ...line.slice(0, i % 4)));
    const colors = pixels(png(4, rows, { alpha }));
    assert.deepEqual([...colors.values()], [9, 9, 9, 9]);
    assert.deepEqual([...colors.keys()].sort((a, b) => a - b), line.map(([r, g, b]) => (r << 16) | (g << 8) | b).sort((a, b) => a - b));
  });
test("another kind of picture isn't read wrongly but refused", () => {
  for (const broken of [Buffer.from("x".repeat(60)), png(1, [row(0, white)], { depth: 16 }), png(1, [row(0, white)], { interlaced: 1 }), png(2, [row(0, white)])])
    assert.throws(() => pixels(broken));
});
test("the most common color is the ground and the strongest other one the ink", () => {
  const { ground, ink } = painted(png(4, [row(0, white, white, white, black), row(0, white, gray, white, white)]));
  assert.deepEqual([ground, ink], [white, 21]);
});

const one = (text, ground) => ({ colors: [{ text, ground }] });
test("a text that can be read, and one that can't", () => {
  assert.deepEqual(judge(one(black, white), { ground: white, ink: 20 }), { measured: true, readable: true, ratio: 21, ink: 20 });
  const light = judge(one([225, 225, 225], white), { ground: white, ink: 1.3 });
  assert.deepEqual([light.measured, light.readable], [true, false]);
  assert.equal(judge(one(gray, white), { ground: white, ink: 4.4 }).readable, false); // 4.48 is under the limit.
});
test("the weakest color of a text counts", () => {
  const two = { colors: [...one(black, white).colors, ...one([200, 200, 200], white).colors] };
  assert.equal(judge(two, { ground: white, ink: 20 }).readable, false);
});
for (const [name, found, picture] of [
  ["isn't there", { colors: [] }, { ground: white, ink: 20 }],
  ["wasn't looked at", undefined, { ground: white, ink: 20 }],
  ["has no picture", one(black, white), undefined],
  ["has an unknown color", { colors: [{}] }, { ground: white, ink: 20 }],
  ["is on another ground than the app's styles say", one(black, white), { ground: [30, 30, 30], ink: 20 }],
])
  test("nothing is said about a text that " + name, () => {
    const verdict = judge(found, picture);
    assert.deepEqual([verdict.measured, verdict.readable], [false, false]);
  });
test("with a picture behind a text, the ground comes from the screen", () => {
  const ink = (alpha) => ({ colors: [{ ink: [0, 0, 0, alpha] }] });
  assert.deepEqual(judge(ink(1), { ground: white, ink: 20 }), { measured: true, readable: true, ratio: 21, ink: 20 });
  assert.equal(judge(ink(0.3), { ground: white, ink: 3.5 }).readable, false);
});
test("a text that the app hides on screen can't be read, whatever its color", () =>
  assert.equal(judge(one(black, white), { ground: white, ink: 1 }).readable, false));

const window = () => ({
  theme: "hc-black",
  look: false,
  page: [1440, 900],
  bar: [0, 0, 1440, 35],
  parts: { "workbench.parts.sidebar": [0, 35, 300, 865] },
  buttons: [{ number: 1, name: "codicon-a", point: [9, 9] }],
  run: { count: 0 },
  panel: { count: 1 },
});
test("high contrast has to be like plain VS Code to the pixel", () => {
  assert.equal(exactly(window(), window()).same, true);
  for (const [key, value] of Object.entries({
    theme: "vs",
    look: true,
    page: [1440, 899],
    bar: [0, 0, 1440, 34],
    parts: { "workbench.parts.sidebar": [0, 35, 299, 865] },
    buttons: [],
    run: { count: 1 },
    panel: { count: 0 },
  })) {
    const verdict = exactly({ ...window(), [key]: value }, window());
    assert.deepEqual([verdict.same, verdict.different], [false, [key]]);
  }
  assert.deepEqual(exactly({ ...window(), parts: {} }, window()).parts, ["sidebar"]);
});
test("a side that is missing is never the same", () => {
  assert.equal(exactly(undefined, window()).same, false);
  assert.equal(exactly(window(), undefined).same, false);
  assert.equal(exactly({}, {}).same, false);
});

const text = (ratio, measured = true) => ({ ratio, measured });
test("the old patch is caught only by a text that was measured and can't be read", () => {
  assert.equal(caught({ a: text(1.2), b: text(14) }), true);
  assert.equal(caught({ a: text(9), b: text(14) }), false);
  assert.equal(caught({ a: text(1.2), b: text(0, false) }), true);
  assert.equal(caught({ a: text(9), b: text(0, false) }), false);
  assert.equal(caught({}), false);
});
test("a theme with weak colors of its own only has to be as strong as in plain VS Code", () => {
  assert.equal(noWeaker(text(3.7), text(3.71)), true);
  assert.equal(noWeaker(text(3.2), text(3.71)), false);
  for (const pair of [[text(3.7), undefined], [undefined, text(3.7)], [text(3.7), text(0, false)], [text(3.7, false), text(3.7)]])
    assert.equal(noWeaker(...pair), false);
});
test("the log says which button differs and in what", () => {
  const [a, b] = ["codicon-a", "codicon-b"].map((name, i) => ({ name, usable: true, whole: true, reached: true, point: [i, 9] }));
  assert.deepEqual(buttonChanges([a, b], [a, b]), []);
  assert.deepEqual(buttonChanges([a, b], [a, { ...b, usable: false }]), [{ number: 2, before: "codicon-b", now: "codicon-b", fields: ["usable"] }]);
  const [gone] = buttonChanges([a, b], [a]);
  assert.deepEqual([gone.number, gone.before, gone.now], [2, "codicon-b", "none"]);
  assert.deepEqual(buttonChanges([a, b], [b, a]).map((one) => one.fields), [["name", "point"], ["name", "point"]]);
});
test("with the old rule exactly the new tests fail", () => {
  const failed = (...titles) => titles.map((title) => ({ title }));
  assert.equal(onlyThese(failed("b", "a"), ["a", "b"]), true);
  for (const list of [["a"], [], ["a", "b", "c"], ["a", "a"], ["a", "c"]]) assert.equal(onlyThese(failed(...list), ["a", "b"]), false);
});
test("the Settings page has our setting and not the internal one", () => {
  const others = Array.from({ length: 40 }, (_, i) => "workbench.x" + i);
  assert.equal(settingsRight([...others, "workbench.agentWorkbench"]), true);
  assert.equal(settingsRight(others), false);
  assert.equal(settingsRight([...others, "workbench.agentWorkbench", "workbench.skin"]), false);
  assert.equal(settingsRight(["workbench.agentWorkbench"]), false); // The page was hardly read.
});
test("a test report counts only when it is complete and has something in it", () => {
  const line = (kind, value) => JSON.stringify([kind, value]);
  assert.throws(() => read(""), /REPORT_NOT_FINISHED/);
  assert.throws(() => read(line("end", { passes: 0, failures: 0 })), /NOTHING_PASSED/);
  assert.throws(() => read([line("pass", {}), line("end", { passes: 2, failures: 0 })].join("\n")), /COUNT_DIFFERS/);
});

const el = (name, place) => [name, place, "c", "b", "r", "f", "1", "secret words"].join(" | ");
function comparing(first, second, most = 2) {
  const lines = [];
  const failed = [];
  const right = compare("a", "b", ["v"], {
    most,
    known: () => new Set(["known"]),
    log: (code, fields) => lines.push({ code, ...fields }),
    fail: (view, counts) => failed.push({ view, ...counts }),
    read: (name) => {
      const elements = name === "a-v" ? first : second;
      if (!elements) throw Error("ENOENT");
      return { elements, picture: Buffer.from("x") };
    },
  });
  return { right, failed, lines, codes: lines.map((one) => one.code) };
}
test("two versions with the same elements", () => {
  const same = comparing([el("a", 1), el("a", 1)], [el("a", 1), el("a", 1)]);
  assert.deepEqual([same.right, same.failed, same.codes], [true, [], ["COMPARE"]]);
});
test("a few other elements are named, more are too many, and no text gets into the log", () => {
  const few = comparing([el("div.known.private-name", 1)], [el("div.known.private-name", 2)]);
  assert.equal(few.right, true);
  assert.deepEqual(few.lines[1].elements, [{ side: "both", name: ["known"], parts: ["place"] }]);
  const many = comparing([1, 2, 3].map((n) => el("div.known", n)), [el("div.known", 9)]);
  assert.deepEqual([many.right, many.failed], [false, [{ view: "v", elements: 3, onlyA: 3, onlyB: 1 }]]);
  assert.equal(comparing([el("a", 1)], [1, 2, 3, 4].map((n) => el("b", n))).right, false);
  assert(!/secret|private/.test(JSON.stringify([few.lines, many.lines])));
});
test("a missing or empty view is never right", () => {
  for (const pair of [[undefined, [el("a", 1)]], [[el("a", 1)], undefined], [[], []]]) {
    const { right, codes } = comparing(...pair);
    assert.deepEqual([right, codes], [false, ["COMPARE_MISSING"]]);
  }
});

async function running(names, { stops = [], open = [], missed } = {}) {
  const seen = [];
  let current;
  const ok = await runCases(names, {
    run: async (name) => {
      current = name;
      seen.push(name);
      if (stops.includes(name)) throw Error("a private message");
    },
    onlyMissed: missed,
    close: async () => !open.includes(current),
    clean: () => seen.push("clean"),
    log: (code, fields) => seen.push(code + (/private/.test(JSON.stringify(fields)) ? " LEAK" : "")),
  });
  return { ok, seen };
}
test("cases run one after another, and each one's folder goes", async () => {
  assert.deepEqual(await running(["a", "b"]), { ok: true, seen: ["a", "CASE_DONE", "clean", "b", "CASE_DONE", "clean"] });
});
test("nothing is opened or pressed after a case that stopped", async () => {
  assert.deepEqual(await running(["a", "b"], { stops: ["a"] }), { ok: false, seen: ["a", "CASE_FAILED", "clean", "CASES_SKIPPED"] });
});
test("after a case that only missed something the next one starts, and the part still fails", async () => {
  assert.deepEqual(await running(["a", "b"], { stops: ["a"], missed: async () => true }), {
    ok: false,
    seen: ["a", "CASE_FAILED", "clean", "b", "CASE_DONE", "clean"],
  });
});
test("nothing starts when it isn't sure that something was only missed, or the app may still be open", async () => {
  const stopped = { ok: false, seen: ["a", "CASE_FAILED", "clean", "CASES_SKIPPED"] };
  for (const missed of [async () => false, async () => undefined, async () => Promise.reject(Error("a private message"))])
    assert.deepEqual(await running(["a", "b"], { stops: ["a"], missed }), stopped);
  assert.deepEqual(await running(["a", "b"], { stops: ["a"], open: ["a"], missed: async () => true }), {
    ok: false,
    seen: ["a", "CASE_FAILED", "APP_STILL_OPEN"],
  });
});
test("with an app that may still be open nothing is deleted and nothing else starts", async () => {
  assert.deepEqual(await running(["a", "b"], { open: ["a"] }), { ok: false, seen: ["a", "CASE_DONE", "APP_STILL_OPEN"] });
});

test("the stand-in for Codex is the file that passed, and there is no second one", () => {
  assert.equal(isTheOne(), true);
  assert.equal(existsSync(join(import.meta.dirname, "standin.cjs")), false);
});
test("the stand-in for Claude has an account, one model and no answer to a message", async () => {
  const sdk = await import("./claude-sdk.mjs");
  const { accountInfo, supportedModels, close } = sdk.query();
  assert.deepEqual([(await accountInfo()).tokenSource, (await supportedModels()).map((one) => one.displayName), close()], ["stand-in", ["Cove"], undefined]);
  assert.deepEqual([await sdk.listSessions(), await sdk.getSessionInfo("made-up")], [[], undefined]);
  for (const name of ["startup", "forkSession", "deleteSession", "createSdkMcpServer", "tool"]) assert.throws(sdk[name]);
});
const ask = (file) => unansweredQuestions(file, standIn.prompts.first, standIn.answer("first"));
test("the stand-in answers everything that VS Code asks around a first message", async () => assert.deepEqual(await ask(standInFile), []));
for (const [method, reply] of [
  ["hooks/list", "{}"],
  ["model/list", "{data:[]}"],
  ["turn/start", "{}"],
])
  test(`a stand-in without an answer to ${method} is noticed`, async () => {
    const root = mkdtempSync(join(tmpdir(), "old-"));
    const own = readFileSync(standInFile, "utf8");
    const broken = own.replace(`case '${method}':`, `case '${method}':return reply(${reply});case 'none-${method}':`);
    assert.notEqual(broken, own);
    writeFileSync(join(root, "standin.cjs"), broken);
    try {
      assert((await ask(join(root, "standin.cjs"))).includes(method));
    } finally {
      rmSync(root, { recursive: true });
    }
  });
const waiting = (page) => awaitAnswer({ shown: () => true, loading: () => 0, dialog: () => 0, ...page }, { answer: 40, end: 40, pause: 5 });
const throws = () => {
  throw Error("a private message");
};
for (const [name, page, reason] of [
  ["an answer that is there", {}, undefined],
  ["no answer", { shown: () => false }, "NO_ANSWER"],
  ["an answer that never ends loading", { loading: () => 1 }, "STILL_LOADING"],
  ["a dialog without an answer", { shown: () => false, dialog: () => 1 }, "DIALOG_BEFORE_ANSWER"],
  ["a dialog over an answer", { dialog: () => 1 }, "DIALOG_BEFORE_ANSWER"],
  ["a dialog while it loads", { loading: () => 1, dialog: ((n) => () => n++)(0) }, "DIALOG_WHILE_LOADING"],
  ["a place that can't be read", { shown: throws }, "ERROR_BEFORE_ANSWER"],
  ["loading that can't be read", { loading: throws }, "ERROR_WHILE_LOADING"],
])
  test(`waiting for an answer: ${name}`, async () => {
    const result = await waiting(page);
    assert.equal(result.reason, reason);
    assert(!JSON.stringify(result).includes("private"));
  });
test("the log says why a case stopped, never in an error's own words", () => {
  assert.equal(reasonOf(new Stop("NO_ANSWER")), "NO_ANSWER");
  assert.equal(reasonOf(Error("timeout")), "TIMEOUT");
  assert.equal(reasonOf(new assert.AssertionError({ message: "a private message" })), "ASSERTION");
  assert.equal(reasonOf(Error("a private message")), "ERROR");
  assert.equal(reasonOf(undefined), "ERROR");
});

const picture = () => {
  const data = Buffer.alloc(60);
  data.set(Buffer.from("89504e470d0a1a0a0000000d49484452", "hex"));
  data.writeUInt32BE(1440, 16);
  data.writeUInt32BE(900, 20);
  data.write("IEND", 52);
  return data;
};
function staging(change = () => {}, phase = "old") {
  const root = mkdtempSync(join(tmpdir(), "stage-"));
  const target = join(root, "publish");
  try {
    for (const name of published[phase]) writeFileSync(join(root, name), picture());
    writeFileSync(join(root, phase + "-patch.json"), JSON.stringify({ phase, patch: "a".repeat(64) }));
    writeFileSync(join(root, phase + ".ok"), phase);
    writeFileSync(join(root, "private.json"), "{}");
    change(root);
    let thrown = false;
    try {
      stage(phase, root, target);
    } catch {
      thrown = true;
    }
    return { thrown, files: existsSync(target) ? readdirSync(target).sort() : [] };
  } finally {
    rmSync(root, { recursive: true });
  }
}
test("only the named pictures of a part that passed are picked, with the patch they show", () => {
  for (const phase of Object.keys(published).filter((name) => published[name].length))
    assert.deepEqual(staging(undefined, phase), { thrown: false, files: [...published[phase], phase + "-patch.json"].sort() });
});
const first = published.old[0];
for (const [name, change] of [
  ["the part didn't pass", (root) => rmSync(join(root, "old.ok"))],
  ["the mark is another part's", (root) => writeFileSync(join(root, "old.ok"), "chat")],
  ["a picture is missing", (root) => rmSync(join(root, first))],
  ["a picture is cut off", (root) => writeFileSync(join(root, first), picture().subarray(0, 50))],
  ["a picture isn't one", (root) => writeFileSync(join(root, first), "words")],
  ["a picture is a link", (root) => (rmSync(join(root, first)), symlinkSync(join(root, published.old[1]), join(root, first)))],
  ["a picture has a second name", (root) => linkSync(join(root, first), join(root, "again"))],
  ["the patch isn't named", (root) => writeFileSync(join(root, "old-patch.json"), "{}")],
])
  test("nothing is picked when " + name, () => assert.deepEqual(staging(change), { thrown: true, files: [] }));

test("every picture that look.mjs takes for publishing is on a list", () => {
  const source = readFileSync(join(import.meta.dirname, "look.mjs"), "utf8");
  const all = Object.values(published).flat();
  assert.equal(new Set(all).size, all.length);
  const names = [...source.matchAll(/ shot\(.*, "([a-z-]+)"(, false)?\);/g)].map((match) => match[1]);
  assert.equal(names.length, 10);
  for (const name of names) assert(all.includes(name + ".png"), name);
});
