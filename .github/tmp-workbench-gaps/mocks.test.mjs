// Tries the decisions with stand-ins: no app, no window and no real picture.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { armButton, barButtons, layout, panelButton } from "./layout.mjs";
import { published } from "./media.mjs";
import { disarmPress, pressEvents } from "./page.mjs";
import { clickButton, clickButtons } from "./press.mjs";
import { read } from "./report.mjs";
import { Programs } from "./rules.mjs";
import { runCases } from "./runner.mjs";
import { Session } from "./session.mjs";
import { stage } from "./stage.mjs";
import { compareFailures, contrastRules, hasCase, heights, judge, panelCases, panelTest, sameLayout } from "./verdict.mjs";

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
  ["a bar that isn't at the top", { bar: [0, 4, 1440, 35] }, {}, "bar_at_top"],
  ["a part under the bar", { parts: { a: [0, 0, 300, 900], b: [300, 35, 9, 9] } }, {}, "nothing_under_bar"],
  ["no parts", { parts: {} }, {}, "nothing_under_bar"],
  ["a part outside the window", { parts: { a: [0, 35, 300, 900], b: [300, 35, 9, 9] } }, {}, "all_in_window"],
  ["a button that is cut off", { buttons: [button("a"), button("b", { whole: false })] }, {}, "buttons_whole"],
  ["a covered button", { buttons: [button("a"), button("b", { reached: false })] }, {}, "buttons_reached"],
  ["no buttons", { buttons: [] }, {}, "buttons_whole"],
  ["only disabled buttons", { buttons: [button("a", { usable: false, reached: false })] }, {}, "buttons_reached"],
  ["no panel button", { panel: { count: 0 } }, {}, "panel_button"],
  ["two panel buttons", { panel: { ...good().panel, count: 2 } }, {}, "panel_button"],
  ["a covered panel button", { panel: { ...good().panel, reached: false } }, {}, "panel_button"],
  ["a covered Run button", { run: { ...good().run, reached: false } }, {}, "run_button"],
  ["no Run button", { run: { count: 0 } }, { run: "none" }, "run_button"],
  ["Run at the look's place", {}, { run: "right" }, "run_button"],
])
  test("not passed with " + name, () => assert.ok(broken({ ...good(), ...now }, other).includes(rule)));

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
async function twoCases({ helper, ms = 5000, events, closeApp = async () => true, programs = () => new Programs() }) {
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
    events: async () => (events?.(seen.presses) ?? ["mousedown", "mouseup", "click"]).map((type) => ({ type, inside: true })),
    press,
  };
  seen.ok = await runCases(["dark", "light"], {
    log,
    async run(name) {
      seen.opened.push(name);
      session.begin();
      try {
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
  ["a denial", { helper: says("NOT_ALLOWED") }],
  ["a system prompt", { helper: says("SYSTEM_PROMPT") }],
  ["a prompt during the click", { helper: says("LOST_DURING_DRAG") }],
  ["a button that wasn't released", { helper: says("NOT_RELEASED") }],
  ["an answer that isn't one", { helper: "console.log('{}')" }],
  ["a helper that hangs", { helper: "setInterval(() => {}, 1000)", ms: 400 }],
  ["a helper that has to be killed", { helper: "process.on('SIGTERM', () => {}); setInterval(() => {}, 1000)", ms: 400 }],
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
