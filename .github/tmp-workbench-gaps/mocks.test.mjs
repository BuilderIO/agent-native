// Tries the decisions with stand-ins: no app, no window and no real picture.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { armButton, barButtons, layout, panelButton } from "./layout.mjs";
import { published } from "./media.mjs";
import { armPress, disarmPress, dragMarks, pressEvents } from "./page.mjs";
import { clickButton, clickButtons, moveAndReturn } from "./press.mjs";
import { read } from "./report.mjs";
import { Programs } from "./rules.mjs";
import { runCases } from "./runner.mjs";
import { Session } from "./session.mjs";
import { stage } from "./stage.mjs";
import { compareFailures, contrastRules, edges, hasCase, heights, judge, likePlain, panelCases, panelTest, sameLayout } from "./verdict.mjs";

const code = panelCases.map((name) => `${name}: { ...base },\n${name}: [],`).join("\n");
const right = { placement: { lookShows: [], lookInHighContrast: ["titleBar"], docked: ["titleBar"] } };
const failure = (placement) => ({
  title: panelTest,
  fullTitle: "x " + panelTest,
  actualJSON: { placement: { ...right.placement, ...placement } },
  expectedJSON: right,
});
const results = (report, source = code, compiled = code) =>
  judge({ passed: [], failed: [], ...report }, source, compiled);

test("both rows of the panel test pass by name", () => {
  const verdict = results({ passed: [{ title: panelTest }, { title: "other" }] });
  assert.equal(verdict.ok, true);
  assert.deepEqual(verdict.cases.map((one) => one.result), ["PASSED", "PASSED"]);
});
for (const [name, args, wanted] of [
  ["the test didn't run", [{ passed: [{ title: "other" }] }], ["TEST_MISSING", "TEST_MISSING"]],
  ["the test ran twice", [{ passed: [{ title: panelTest }, { title: panelTest }] }], ["MORE_THAN_ONE", "MORE_THAN_ONE"]],
  [
    "a row is missing in the source",
    [{ passed: [{ title: panelTest }] }, code.replaceAll("lookShows", "x")],
    ["NOT_IN_TEST", "PASSED"],
  ],
  [
    "a row is missing in what ran",
    [{ passed: [{ title: panelTest }] }, code, code.replaceAll("lookInHighContrast", "x")],
    ["PASSED", "NOT_IN_TEST"],
  ],
  [
    "the button is missing in high contrast",
    [{ failed: [failure({ lookInHighContrast: [] })] }],
    ["RIGHT_BUT_TEST_FAILED", "WRONG"],
  ],
  ["another row is wrong", [{ failed: [failure({ docked: [] })] }], ["RIGHT_BUT_TEST_FAILED", "RIGHT_BUT_TEST_FAILED"]],
  ["it broke without an answer", [{ failed: [{ title: panelTest, fullTitle: "x" }] }], ["UNKNOWN", "UNKNOWN"]],
])
  test("not passed when " + name, () => {
    const verdict = results(...args);
    assert.equal(verdict.ok, false);
    assert.deepEqual(verdict.cases.map((one) => one.result), wanted);
  });
test("another failing test keeps the file red, and only its hash comes out", () => {
  const verdict = results({ passed: [{ title: panelTest }], failed: [{ title: "secret", fullTitle: "secret name" }] });
  assert.equal(verdict.ok, false);
  assert.match(verdict.failures[0], /^[0-9a-f]{10}$/);
});
test("one half of a row isn't a row", () => assert.equal(hasCase("lookShows: { a }", "lookShows"), false));
test("a report counts only when it is complete and has something in it", () => {
  const line = (kind, value) => JSON.stringify([kind, value]);
  assert.throws(() => read(""), /REPORT_NOT_FINISHED/);
  assert.throws(() => read(line("end", { passes: 0, failures: 0 })), /NOTHING_PASSED/);
  assert.throws(() => read([line("pass", {}), line("end", { passes: 2, failures: 0 })].join("\n")), /COUNT_DIFFERS/);
});

const button = (name, more) => ({ number: 1, name, point: [9, 9], usable: true, whole: true, reached: true, ...more });
const good = (window = "agents") => ({
  theme: "hc-black",
  look: false,
  page: [1440, 900],
  bar: [0, 0, 1440, heights[window].setting],
  parts: { "workbench.parts.sidebar": [0, 35, 300, 865], "workbench.parts.x": [300, 35, 1140, 865] },
  buttons: [button("codicon-a"), button("codicon-layout-panel-off")],
  run: { count: 2, inside: true, reached: true, usable: true },
  panel: { count: 1, inside: true, reached: true, usable: true },
});
const broken = (now, other = {}, window = "agents") =>
  Object.entries(contrastRules(window, "hc-black", now, { leftovers: 0, run: "center", ...other }))
    .filter(([, ok]) => ok !== true)
    .map(([name]) => name);
test("high contrast as it should be", () => {
  assert.deepEqual(broken(good()), []);
  assert.deepEqual(broken(good("editor"), { run: "none" }, "editor"), []);
});
for (const [name, now, other, rule] of [
  ["the other theme", { theme: "hc-light" }, {}, "theme"],
  ["the look still there", { look: true }, {}, "look_gone"],
  ["something of the look left over", {}, { leftovers: 1 }, "look_gone"],
  ["a bar without a row", { bar: [0, 0, 1440, 0] }, {}, "bar_height_as_known"],
  ["another height", { bar: [0, 0, 1440, 36] }, {}, "bar_height_as_known"],
  ["a bar that isn't at the top", { bar: [0, 4, 1440, 35] }, {}, "bar_in_place"],
  ["two pixels around the bar", { bar: [2, 2, 1436, 35] }, {}, "bar_in_place"],
  ["a border only at the top", { bar: [0, 1, 1440, 35] }, {}, "bar_in_place"],
  ["a bar that is too narrow", { bar: [1, 1, 1437, 35] }, {}, "bar_in_place"],
  ["a part one pixel under a lower bar", { bar: [1, 1, 1438, 35], parts: { a: [1, 34, 300, 9], b: [300, 36, 9, 9] } }, {}, "nothing_under_bar"],
  ["a part under the bar", { parts: { a: [0, 0, 300, 900], b: [300, 35, 9, 9] } }, {}, "nothing_under_bar"],
  ["no parts", { parts: {} }, {}, "nothing_under_bar"],
  ["a part outside the window", { parts: { a: [0, 35, 300, 900], b: [300, 35, 9, 9] } }, {}, "all_in_window"],
  ["a covered button", { buttons: [button("a"), button("b", { reached: false })] }, {}, "buttons_reached"],
  ["no buttons", { buttons: [] }, {}, "buttons_there"],
  ["only disabled buttons", { buttons: [button("a", { usable: false, reached: false })] }, {}, "buttons_reached"],
  ["no panel button", { panel: { count: 0 } }, {}, "panel_button"],
  ["two panel buttons", { panel: { ...good().panel, count: 2 } }, {}, "panel_button"],
  ["a covered panel button", { panel: { ...good().panel, reached: false } }, {}, "panel_button"],
  ["a covered Run button", { run: { ...good().run, reached: false } }, {}, "run_button"],
  ["no Run button", { run: { count: 0 } }, { run: "none" }, "run_button"],
  ["Run at the look's place", {}, { run: "right" }, "run_button"],
])
  test("not passed with " + name, () => assert.ok(broken({ ...good(), ...now }, other).includes(rule)));

const bordered = () => ({ ...good(), bar: [1, 1, 1438, 35], parts: { a: [1, 36, 300, 863], b: [301, 36, 1138, 863] } });
const cut = (...names) => ({ ...good(), buttons: [button("a"), ...names.map((name) => button(name, { whole: false }))] });
test("a border of one pixel only counts when plain VS Code has the same one", () => {
  assert.deepEqual(broken(bordered()), []);
  assert.deepEqual([edges(bordered()), edges(good())], [[1, 1, 1], [0, 0, 0]]);
  assert.equal(likePlain(bordered(), bordered()).bar_edges, true);
  assert.equal(likePlain(good(), good()).bar_edges, true);
  assert.equal(likePlain(bordered(), good()).bar_edges, false);
  assert.equal(likePlain(good(), bordered()).bar_edges, false);
});
test("a button may only be cut off where plain VS Code cuts off the same one", () => {
  assert.equal(likePlain(cut("x"), cut("x")).cut_off, true);
  assert.equal(likePlain(cut(), cut("x")).cut_off, true);
  assert.equal(likePlain(cut("x"), cut()).cut_off, false);
  assert.equal(likePlain(cut("x"), cut("y")).cut_off, false);
  assert.equal(likePlain(cut("x", "x"), cut("x")).cut_off, false);
  assert.equal(likePlain({ ...good(), buttons: [] }, cut()).cut_off, false);
});
test("nothing is like plain VS Code when a side is missing", () => {
  for (const pair of [[undefined, good()], [good(), undefined]]) assert.deepEqual(likePlain(...pair), { bar_edges: false, cut_off: false });
});

test("two layouts", () => {
  assert.equal(sameLayout(good(), good()).same, true);
  assert.equal(sameLayout(good(), undefined).same, false);
  assert.equal(sameLayout(undefined, good()).same, false);
  const wider = good();
  wider.parts["workbench.parts.sidebar"] = [0, 35, 260, 865];
  const result = sameLayout(wider, good());
  assert.deepEqual([result.same, result.sideways], [true, 40]);
  const lower = good();
  lower.parts["workbench.parts.sidebar"] = [0, 44, 300, 856];
  assert.equal(sameLayout(lower, good()).same, false);
  const more = good();
  more.parts["workbench.parts.panel"] = [0, 600, 1440, 300];
  assert.equal(sameLayout(more, good()).same, false);
  assert.equal(sameLayout({ ...good(), buttons: [] }, good()).same, false);
  assert.equal(sameLayout({ ...good(), buttons: [good().buttons[0], button("codicon-layout-panel-off", { usable: false })] }, good()).same, false);
  assert.equal(sameLayout({ ...good(), look: true }, good()).same, false);
});

/** A made-up title bar: Run at x 600, the panel's button at x 1300, and what a click finds at each place. */
function madeUpWindow(t, { over, clip } = {}) {
  const rect = (x, y, width, height) => ({ x, y, width, height, left: x, top: y, right: x + width, bottom: y + height });
  const element = (r, classes = [], more = {}) => ({
    getBoundingClientRect: () => rect(...r),
    checkVisibility: () => true,
    classList: Object.assign([...classes], { contains: (name) => classes.includes(name) }),
    querySelector: () => null,
    querySelectorAll: () => [],
    closest(selector) {
      return selector === barButtons || selector === ".part.titlebar" ? this : null;
    },
    contains(other) {
      return other === this;
    },
    css: { display: "block", overflowX: "visible" },
    ...more,
  });
  const run = element([600, 5, 40, 22], ["codicon-play"]);
  const panel = element([1300, 5, 22, 22], ["codicon-layout-panel-off"]);
  const side = element([0, 35, 300, 865], [], { id: "workbench.parts.sidebar", closest: () => null });
  const flat = element([0, 35, 300, 0], [], { id: "workbench.parts.banner" });
  const bar = element([0, 0, 1440, 35], [], {
    querySelectorAll: (selector) =>
      selector === panelButton ? [panel] : selector === barButtons ? [panel, run] : selector.includes("codicon-play") ? [run] : [],
  });
  run.parentElement = bar;
  panel.parentElement = element(clip ?? [1200, 0, 240, 35], [], { css: { display: "flex", overflowX: "hidden" }, parentElement: bar });
  const listeners = new Map();
  const globals = {
    innerWidth: 1440,
    innerHeight: 900,
    getComputedStyle: (el) => el.css,
    addEventListener: (type, f) => listeners.set(type, f),
    removeEventListener: (type) => listeners.delete(type),
    document: {
      querySelector: (selector) => (selector === ".part.titlebar" ? bar : element([0, 0, 1440, 900], ["hc-light"])),
      querySelectorAll: () => [bar, side, flat],
      elementFromPoint: (x) => (x < 700 ? run : over ? side : panel),
    },
  };
  const before = [...Object.keys(globals), "__press"].map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  t.after(() => {
    for (const [name, old] of before) {
      if (old) Object.defineProperty(globalThis, name, old);
      else delete globalThis[name];
    }
  });
  Object.assign(globalThis, globals);
  return { run, panel, listeners };
}
const now = () => layout([panelButton, barButtons]);
test("reads a window", (t) => {
  madeUpWindow(t);
  const seen = now();
  assert.deepEqual([seen.theme, seen.look, seen.bar], ["hc-light", false, [0, 0, 1440, 35]]);
  assert.deepEqual(seen.parts, { "workbench.parts.sidebar": [0, 35, 300, 865] });
  assert.deepEqual(
    seen.buttons.map(({ number, name, usable, whole, reached }) => [number, name, usable, whole, reached]),
    [
      [1, "codicon-play", true, true, true],
      [2, "codicon-layout-panel-off", true, true, true],
    ],
  );
  assert.deepEqual([seen.run.reached, seen.panel.count, seen.panel.reached, seen.panel.point], [true, 1, true, [1311, 16]]);
});
test("notices a covered button", (t) => {
  madeUpWindow(t, { over: true });
  assert.deepEqual([now().panel.reached, now().buttons[1].reached, now().buttons[0].reached], [false, false, true]);
});
test("notices a button that is cut off by its row", (t) => {
  madeUpWindow(t, { clip: [1200, 0, 110, 35] });
  assert.deepEqual(now().buttons.map((one) => one.whole), [true, false]);
});
test("a press on any button of the bar is noted and goes no further", (t) => {
  const { run, listeners } = madeUpWindow(t, { over: true });
  assert.equal(armButton([[1311, 16], barButtons]), false); // Something else lies there.
  assert.equal(listeners.size, 0);
  assert.equal(armButton([[620, 16], barButtons]), true);
  const whole = ["pointerdown", "mousedown", "pointerup", "mouseup", "click"];
  let stopped = 0;
  let mouse = true;
  for (const type of whole) {
    // The Pointer Events standard: after a pointerdown that was prevented, only the click still follows.
    if (!mouse && type.startsWith("mouse")) continue;
    listeners.get(type)({
      type,
      composedPath: () => [run],
      stopImmediatePropagation: () => stopped++,
      preventDefault: () => type === "pointerdown" && (mouse = false),
    });
  }
  assert.deepEqual([pressEvents(), stopped], [whole.map((type) => ({ type, inside: true })), 5]);
  disarmPress();
  assert.equal(listeners.size, 0);
});

test("the panel's click must reach its own button", async () => {
  const place = { x: 0, y: 30, width: 1440, height: 900 };
  const asked = [];
  const tools = (inside) => ({
    arm: async (point, act) => asked.push(act) > 0,
    bounds: async () => place,
    press: async () => ({ code: "OK", movedX: 0, movedY: 0 }),
    events: async () => ["mousedown", "mouseup", "click"].map((type) => ({ type, inside })),
  });
  await clickButton(tools(true), [1311, 16], { act: panelButton });
  assert.deepEqual(asked, [panelButton]);
  await assert.rejects(clickButton(tools(false), [1311, 16], { act: panelButton }), { code: "WRONG_BUTTON" });
});
test("a click on the wrong button says which event missed, and only in fixed fields", async () => {
  const place = { x: 0, y: 30, width: 1440, height: 900 };
  const event = (type, inside) => ({ type, inside, there: inside, moved: [0, 0], twin: !inside, text: "private" });
  let presses = 0;
  const tools = {
    arm: async () => true,
    bounds: async () => place,
    press: async () => (presses++, { code: "OK", movedX: 0, movedY: 0 }),
    events: async () => [event("mousedown", true), event("mouseup", false), event("click", false)],
  };
  const error = await clickButton(tools, [1311, 16], { act: panelButton }).catch((e) => e);
  assert.deepEqual([error.code, presses], ["WRONG_BUTTON", 1]);
  assert.deepEqual(error.seen[1], { type: "mouseup", inside: false, there: false, moved: [0, 0], twin: true });
  assert.deepEqual(error.seen.map((one) => Object.keys(one).join()), Array(3).fill("type,inside,there,moved,twin"));
});
test("notices when the button was replaced or moved during the press, and holds back what missed it", (t) => {
  const listeners = new Map();
  const names = ["document", "addEventListener", "removeEventListener", "__press"];
  const before = names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  t.after(() => {
    for (const [name, old] of before) {
      if (old) Object.defineProperty(globalThis, name, old);
      else delete globalThis[name];
    }
  });
  const make = (panel) => ({
    x: 1300,
    isConnected: true,
    getBoundingClientRect() { return { x: this.isConnected ? this.x : 0, y: this.isConnected ? 5 : 0 }; },
    matches: () => panel,
    closest(selector) { return selector.startsWith(".disabled") ? null : selector !== panelButton || panel ? this : null; },
  });
  const old = make(true), fresh = make(true), other = make(false);
  Object.assign(globalThis, {
    document: { elementFromPoint: () => old },
    addEventListener: (type, f) => listeners.set(type, f),
    removeEventListener: (type) => listeners.delete(type),
  });
  assert.equal(armPress({ point: [1311, 16], act: panelButton }), true);
  let held = 0;
  const send = (type, target) =>
    listeners.get(type)({ type, composedPath: () => [target], stopImmediatePropagation: () => held++, preventDefault() {} });
  send("mousedown", old);
  assert.equal(held, 0);
  old.x = 1280;
  send("mouseup", other);
  old.isConnected = false;
  send("click", fresh);
  assert.equal(held, 2);
  assert.deepEqual(pressEvents(), [
    { type: "mousedown", inside: true, there: true, moved: [0, 0], twin: false },
    { type: "mouseup", inside: false, there: true, moved: [-20, 0], twin: false },
    { type: "click", inside: false, there: false, moved: [-1300, -5], twin: true },
  ]);
  disarmPress();
  assert.equal(listeners.size, 0);
});

/** A window that follows the mouse the way `move` says. `mac` and `app` are the two places that are read afterwards. */
function madeUpDrag(answers, { area = { x: 0, y: 30, width: 1600, height: 1100 }, late } = {}) {
  let place = { x: 0, y: 30, width: 1440, height: 900 };
  const seen = { presses: 0, notes: [], waits: [] };
  let before;
  const tools = {
    bounds: async () => before ?? place,
    wait: async (ms) => void (seen.waits.push(ms), (before = undefined)),
    press: async (from, point, by) => {
      assert.deepEqual(from, place);
      const { code = "OK", mac = by, app = mac, grown = 0 } = answers[seen.presses++](by);
      if (late) before = place;
      place = { ...place, x: place.x + app[0], y: place.y + app[1], width: place.width + grown };
      return code === "OK" ? { code, movedX: mac[0], movedY: mac[1] } : { code };
    },
  };
  seen.go = (like) => moveAndReturn(tools, [290, 16], { area, like, note: (one) => seen.notes.push(one) });
  return seen;
}
const exact = () => ({});
const short = ([dx, dy]) => ({ mac: [dx - Math.sign(dx) * 4, dy - Math.sign(dy) * 3] });
test("a window that follows goes out and back, with every number written down", async () => {
  const drag = madeUpDrag([exact, exact]);
  assert.deepEqual([await drag.go(), drag.presses, drag.waits], [[60, 40], 2, [500, 800, 500, 800]]);
  assert.deepEqual(drag.notes, [
    { direction: "out", asked: [60, 40], from: [0, 30], area: [0, 30, 1600, 1100], room: true, helper: "OK", mac: [60, 40], appAtOnce: [60, 40], app: [60, 40], grown: [0, 0], agree: true },
    { direction: "back", asked: [-60, -40], from: [60, 70], area: [0, 30, 1600, 1100], room: true, helper: "OK", mac: [-60, -40], appAtOnce: [-60, -40], app: [-60, -40], grown: [0, 0], agree: true },
  ]);
});
test("ours has to move as far as VS Code's own look, and one pixel is the most it may differ", async () => {
  const standard = await madeUpDrag([short, short]).go();
  assert.deepEqual(standard, [56, 37]);
  assert.deepEqual(await madeUpDrag([short, short]).go(standard), standard);
  const pixel = () => madeUpDrag([() => ({ mac: [57, 36] }), () => ({ mac: [-57, -36] })]).go(standard);
  assert.deepEqual(await pixel(), [57, 36]);
  await assert.rejects(madeUpDrag([exact]).go(standard), { code: "WINDOW_DID_NOT_FOLLOW" });
});
test("the app may hear of the new place a moment later, and both answers are written down", async () => {
  const drag = madeUpDrag([exact, exact], { late: true });
  await drag.go();
  assert.deepEqual(drag.notes.map(({ appAtOnce, app }) => [appAtOnce, app]), [[[0, 0], [60, 40]], [[0, 0], [-60, -40]]]);
});
for (const [name, answers, code, presses, options, like] of [
  ["a window that stays", [() => ({ mac: [0, 0] })], "WINDOW_DID_NOT_FOLLOW", 1],
  ["ours staying where the standard look moved", [() => ({ mac: [0, 0] })], "WINDOW_DID_NOT_FOLLOW", 1, {}, [60, 40]],
  ["a window that moves in one direction only", [() => ({ mac: [60, 0] })], "WINDOW_DID_NOT_FOLLOW", 1],
  ["a window that goes the wrong way", [() => ({ mac: [-60, 40] })], "WINDOW_DID_NOT_FOLLOW", 1],
  ["a window that hardly moves", [() => ({ mac: [20, 12] })], "WINDOW_DID_NOT_FOLLOW", 1],
  ["two different answers", [() => ({ mac: [60, 40], app: [60, 0] })], "MAC_AND_APP_DISAGREE", 1],
  ["another size", [() => ({ grown: 8 })], "WINDOW_RESIZED", 1],
  ["a drag that was cut short", [() => ({ code: "LOST_DURING_DRAG", app: [10, 7] })], "LOST_DURING_DRAG", 1],
  ["a helper that didn't answer", [() => ({ code: "TIMEOUT", app: [0, 0] })], "TIMEOUT", 1],
  ["a way back that fails", [exact, () => ({ mac: [0, 0] })], "WINDOW_DID_NOT_FOLLOW", 2],
  ["a screen without room", [], "NO_ROOM", 0, { area: { x: 0, y: 30, width: 1440, height: 900 } }],
])
  test("no further drag after " + name, async () => {
    const drag = madeUpDrag(answers, options);
    await assert.rejects(drag.go(like), { code });
    assert.deepEqual([drag.presses, drag.notes.length], [presses, Math.max(1, presses)]);
    assert.equal(drag.notes.at(-1).room, code !== "NO_ROOM");
  });
test("says whether a point drags the window and what lies there", (t) => {
  const names = ["document", "getComputedStyle", "DOMRect"];
  const before = names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  t.after(() => {
    for (const [name, old] of before) {
      if (old) Object.defineProperty(globalThis, name, old);
      else delete globalThis[name];
    }
  });
  const el = (mark, selector, left, right) => ({
    mark,
    closest: (list) => (selector && list.split(", ").includes(selector) ? {} : null),
    getBoundingClientRect: () => ({ x: left, y: 0, left, top: 0, right, bottom: 35, width: right - left, height: 35 }),
  });
  const bar = el("drag", ".titlebar-drag-region", 0, 1440);
  const search = el("no-drag", ".command-center", 470, 1020);
  const all = [bar, search];
  Object.assign(globalThis, {
    document: {
      querySelectorAll: (list) => (list === "*" ? all : []),
      elementFromPoint: (x) => all.findLast((one) => x >= one.getBoundingClientRect().left && x < one.getBoundingClientRect().right),
    },
    DOMRect: class {},
    getComputedStyle: ({ mark }, part) => ({ content: "none", visibility: "visible", getPropertyValue: () => (part ? "none" : mark) }),
  });
  assert.deepEqual(dragMarks({ from: 180, to: 400, height: 32 }).spot, { point: [290, 16], dragArea: true, under: "drag_region" });
  assert.deepEqual(dragMarks({ at: [660, 20] }).spot, { point: [660, 20], dragArea: false, under: "command_center" });
  assert.equal(dragMarks({ from: 500, to: 900 }).spot, undefined);
});

test("nothing starts after an app that may still be open", async () => {
  const ran = [];
  const ok = await runCases(["dark", "light"], {
    log() {},
    run: async (name) => ran.push(name),
    close: async () => false,
    clean: () => assert.fail(),
  });
  assert.deepEqual([ok, ran], [false, ["dark"]]);
});

/**
 * Two cases that each click two buttons, with small programs in place of the mouse helper. `helper` is what the first press
 * runs. Every later one would answer OK, so a press after a stop is counted.
 */
async function twoCases({ helper, ms = 5000, events, inside = true, move, closeApp = async () => true, programs = () => new Programs() }) {
  const place = { x: 0, y: 30, width: 1440, height: 900 };
  const good = `console.log('{"code":"OK","movedX":0,"movedY":0}')`;
  const seen = { presses: 0, opened: [], appCloses: 0, cleaned: 0, logs: [], late: [] };
  const log = (code, fields) => seen.logs.push([code, fields]);
  const session = new Session({ log, programs, closeApp: () => (seen.appCloses++, closeApp()) });
  const press = async () => {
    const result = await session.press(process.execPath, ["-e", seen.presses++ ? good : helper], ms);
    return result ? JSON.parse(result.out) : { code: "TIMEOUT" };
  };
  const tools = {
    wait: async () => {},
    bounds: async () => place,
    arm: async () => true,
    disarm: async () => {},
    events: async () => (events?.(seen.presses) ?? ["mousedown", "mouseup", "click"]).map((type) => ({ type, inside })),
    press,
  };
  seen.ok = await runCases(["dark", "light"], {
    log,
    async run(name) {
      seen.opened.push(name);
      session.begin();
      try {
        if (move) await moveAndReturn(tools, [290, 16], { area: { x: 0, y: 30, width: 1600, height: 1100 }, note() {} });
        seen.missed = await clickButtons(tools, [{ point: [10, 16], number: 1 }, { point: [40, 16], number: 2 }]);
      } catch (error) {
        // The way byHand does it. A press that comes anyway must fail by itself.
        await session.halt();
        seen.late.push(await session.press(process.execPath, ["-e", good], ms).catch((late) => late.code));
        throw error;
      }
    },
    close: () => session.close(),
    clean: () => seen.cleaned++,
  });
  return { ...seen, ended: session.ended };
}
const says = (code) => `console.log('{"code":"${code}"}')`;
for (const [name, options] of [
  ["a drag that the window didn't follow", { helper: `console.log('{"code":"OK","movedX":0,"movedY":0}')`, move: true }],
  ["a denial", { helper: says("NOT_ALLOWED") }],
  ["a system prompt", { helper: says("SYSTEM_PROMPT") }],
  ["a prompt during the click", { helper: says("LOST_DURING_DRAG") }],
  ["a button that wasn't released", { helper: says("NOT_RELEASED") }],
  ["an answer that isn't one", { helper: "console.log('{}')" }],
  ["a helper that hangs", { helper: "setInterval(() => {}, 1000)", ms: 400 }],
  ["a helper that has to be killed", { helper: "process.on('SIGTERM', () => {}); setInterval(() => {}, 1000)", ms: 400 }],
  ["a click on the wrong button", { helper: says("OK").replace("}'", ',"movedX":0,"movedY":0}\''), inside: false }],
  ["half a click", { helper: says("OK").replace("}'", ',"movedX":0,"movedY":0}\''), events: () => ["mousedown"] }],
])
  test("no second press and no second case after " + name, async () => {
    const seen = await twoCases(options);
    assert.equal(seen.presses, 1);
    assert.deepEqual([seen.ok, seen.opened, seen.late], [false, ["dark"], ["CLOSED"]]);
    // The helper and the app are gone, so the throwaway folder may go too and the next phase may start.
    assert.deepEqual([seen.appCloses, seen.cleaned, seen.ended], [1, 1, true]);
    assert.deepEqual(seen.logs.find(([code]) => code === "CASES_SKIPPED")?.[1], { after: "dark", skipped: ["light"] });
  });
for (const [name, options, left] of [
  [
    "a helper",
    { programs: () => ({ run: async () => { throw Object.assign(Error(), { code: "HELPER_STILL_THERE" }); }, close: async () => false }) },
    { helpers: false, app: true },
  ],
  ["the app", { closeApp: async () => false }, { helpers: true, app: false }],
  ["an app that can't be asked", { closeApp: async () => { throw Error(); } }, { helpers: true, app: false }],
])
  test(`when ${name} may still be there, both were tried, nothing is deleted and the next phase stays shut`, async () => {
    const seen = await twoCases({ helper: says("NOT_ALLOWED"), ...options });
    assert.deepEqual([seen.ok, seen.opened, seen.appCloses, seen.cleaned, seen.ended], [false, ["dark"], 1, 0, false]);
    assert.deepEqual(seen.logs.find(([code]) => code === "NOT_ENDED")[1], left);
  });
test("a click that safely reached nothing is only noted, and everything goes on", async () => {
  const good = says("OK").replace("}'", ',"movedX":0,"movedY":0}\'');
  const seen = await twoCases({ helper: good, events: (n) => (n === 1 ? [] : undefined) });
  assert.deepEqual([seen.ok, seen.opened, seen.presses, seen.cleaned, seen.ended], [true, ["dark", "light"], 4, 2, true]);
});
test("failures without the mod are listed apart", () => {
  assert.deepEqual(compareFailures(["a", "b"], ["b", "c"]), { both: ["b"], onlyWithMod: ["a"], onlyWithoutMod: ["c"] });
});

test("only the nine named pictures of passed phases leave the runner", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "gaps-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const png = Buffer.alloc(60);
  Buffer.from("89504e470d0a1a0a0000000d49484452", "hex").copy(png);
  png.writeUInt32BE(1440, 16);
  png.writeUInt32BE(900, 20);
  png.write("IEND", 52);
  for (const name of [...published.contrast, "extra.png", "dark-editor.json"]) writeFileSync(join(dir, name), png);
  assert.throws(() => stage("contrast", dir, join(dir, "up")));
  writeFileSync(join(dir, "contrast.ok"), "contrast");
  assert.equal(stage("contrast", dir, join(dir, "up")), 8);
  assert.deepEqual(readdirSync(join(dir, "up")).sort(), [...published.contrast].sort());
  assert.equal(published.plain.length, 1);
  writeFileSync(join(dir, "plain.ok"), "plain");
  assert.throws(() => stage("plain", dir, join(dir, "plain")));
  assert.equal(existsSync(join(dir, "plain")), false);
});
