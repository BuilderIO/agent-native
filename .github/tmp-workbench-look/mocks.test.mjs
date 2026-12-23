// Tries the stop rules with stand-ins: no app, no window and no real picture.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { plainGit, verifySource } from "./identity.mjs";
import { captures, fileOf, published, widths } from "./media.mjs";
import { armPress, disarmPress, pressEvents } from "./page.mjs";
import { clickButton, clickButtons, moveAndReturn } from "./press.mjs";
import { compare, differences, runCases, until } from "./runner.mjs";
import { reviewChanges } from "./project.mjs";
import { read } from "./report.mjs";
import { facts, run, shoot } from "./shoot.mjs";
import { stage } from "./stage.mjs";

const folder = (t) => {
  const dir = mkdtempSync(join(tmpdir(), "look-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};
function png(width = 1440, height = 900) {
  const data = Buffer.alloc(60);
  Buffer.from("89504e470d0a1a0a0000000d49484452", "hex").copy(data);
  data.writeUInt32BE(width, 16);
  data.writeUInt32BE(height, 20);
  data.write("IEND", 52);
  return data;
}
const ask = (dir, name, value = { id: 50, pid: 700 }) =>
  writeFileSync(join(dir, name + ".want"), JSON.stringify(value));

/** Runs shoot.mjs against stand-in helpers. Returns the reason it stopped, and what it left behind. */
async function shooting(t, { before, window = () => ({}), ...tools } = {}) {
  const dir = folder(t);
  const out = join(dir, "out");
  mkdirSync(out);
  for (const { name } of captures) ask(dir, name);
  before?.(dir, out);
  let current = 0;
  let looks = 0;
  let reason = "OK";
  let missing = [];
  await shoot({
    dir,
    out,
    program: "/code/My Code",
    wait: async () => {},
    tools: {
      prompts: () => 0,
      window(id) {
        current = readdirSync(dir).filter((name) => name.endsWith(".done")).length;
        return {
          prompts: 0,
          pid: 700,
          path: "/code/My Code",
          bundle: "com.agentnative.mycode",
          width: 1440,
          height: 900,
          windows: captures[Math.min(current, 4)].windows,
          ...window(id, ++looks),
        };
      },
      still: (id, file) => writeFileSync(file, png()),
      clip: (id, pid, file) => writeFileSync(file, "clip"),
      inspectClip: () => ({
        width: 1280,
        height: 800,
        video: 1,
        audio: 0,
        seconds: 7,
      }),
      ...tools,
    },
  }).then(
    (clips) => (missing = clips),
    (error) => (reason = error.message),
  );
  return { dir, reason, missing, files: readdirSync(out).sort() };
}

test("takes the five fixed captures", async (t) => {
  const r = await shooting(t);
  assert.equal(r.reason, "OK");
  assert.deepEqual(r.files, captures.map(fileOf).sort());
});
for (const [name, options, reason] of [
  ["another program's window", { window: () => ({ pid: 701 }) }, "WRONG_WINDOW"],
  ["another path", { window: () => ({ path: "/x" }) }, "WRONG_WINDOW"],
  ["another bundle", { window: () => ({ bundle: "x" }) }, "WRONG_WINDOW"],
  ["another size", { window: () => ({ width: 1024 }) }, "WINDOW_SIZE"],
  ["one window too many", { window: () => ({ windows: 3 }) }, "WINDOW_COUNT"],
  ["a system prompt", { window: () => ({ prompts: 1 }) }, "SYSTEM_PROMPT"],
  ["a system prompt at the start", { prompts: () => 1 }, "SYSTEM_PROMPT"],
  [
    "a window that changes during the picture",
    { window: (id, n) => (n > 1 ? { pid: 0 } : {}) },
    "WRONG_WINDOW",
  ],
  [
    "a picture of the wrong size",
    { still: (id, file) => writeFileSync(file, png(1440, 877)) },
    "PICTURE_INCOMPLETE",
  ],
  [
    "a picture that was cut off",
    { still: (id, file) => writeFileSync(file, png().subarray(0, 50)) },
    "PICTURE_INCOMPLETE",
  ],
  [
    "a file that already exists",
    { before: (dir, out) => writeFileSync(join(out, "editor.png"), "old") },
    "FILE_EXISTS",
  ],
  [
    "a request that is a link",
    {
      before(dir) {
        rmSync(join(dir, "editor.want"));
        writeFileSync(join(dir, "real"), '{"id":50,"pid":700}');
        symlinkSync(join(dir, "real"), join(dir, "editor.want"));
      },
    },
    "BAD_REQUEST",
  ],
  [
    "a request with a path",
    {
      before(dir) {
        ask(dir, "editor", { id: 50, pid: 700, name: "../../x" });
      },
    },
    "BAD_REQUEST",
  ],
  [
    "a request that never comes",
    {
      before(dir) {
        rmSync(join(dir, "editor.want"));
        writeFileSync(join(dir, "stop"), "");
      },
    },
    "STOPPED_EARLY",
  ],
])
  test("no picture for " + name, async (t) => {
    const r = await shooting(t, options);
    assert.equal(r.reason, reason);
    assert.deepEqual(r.files, name.includes("already") ? ["editor.png"] : []);
    if (name.includes("already"))
      assert.equal(readFileSync(join(r.dir, "out/editor.png"), "utf8"), "old");
  });
const stills = ["agents.png", "editor-after.png", "editor.png"];
const helper = (script) => run("RECORD", "/bin/sh", ["-c", script], 1000);
for (const [name, options, code, number, step] of [
  ["a clip with sound", { inspectClip: () => ({ width: 1280, height: 800, video: 1, audio: 1, seconds: 7 }) }, "CLIP_INCOMPLETE", 7000, "CLIP_FACTS"],
  ["a clip that is too short", { inspectClip: () => ({ width: 1280, height: 800, video: 1, audio: 0, seconds: 3 }) }, "CLIP_INCOMPLETE", 3000, "CLIP_FACTS"],
  ["a recorder without permission", { clip: () => helper(`echo '{"code":"NOT_ALLOWED","number":0}'; exit 3`) }, "NOT_ALLOWED", 0, "RECORD"],
  ["a recorder that failed", { clip: () => helper(`echo '{"code":"FAILED_CAPTURE","number":-3805}'; exit 3`) }, "FAILED_CAPTURE", -3805, "RECORD"],
])
  test("only the clips are missing after " + name, async (t) => {
    const r = await shooting(t, options);
    assert.equal(r.reason, "OK");
    assert.deepEqual(r.files, stills);
    assert.deepEqual(
      r.missing,
      ["look-1", "look-2"].map((clip) => ({ name: clip, code, step, number, goesOn: true })),
    );
    const told = JSON.parse(readFileSync(join(r.dir, "look-1.done"), "utf8"));
    assert.deepEqual(told, { code, step, number, goesOn: true });
  });
for (const [name, options, reason] of [
  ["a recorder that crashed", { clip: () => helper("kill -TRAP $$") }, "HELPER_CRASHED"],
  ["a recorder that ends without a word", { clip: () => helper("exit 3") }, "HELPER_FAILED"],
  ["a recorder with another end", { clip: () => helper(`echo '{"code":"NO_FRAMES"}'; exit 1`) }, "HELPER_FAILED"],
  [
    "a prompt that the recorder caused",
    {
      clip: () => helper(`echo '{"code":"NOT_ALLOWED"}'; exit 3`),
      window: (id, n) => (n > 3 ? { prompts: 1 } : {}),
    },
    "SYSTEM_PROMPT",
  ],
  ["a clip whose facts can't be read", { inspectClip: () => facts("CLIP_FACTS", ["x"], "/bin/echo") }, "NOT_READABLE"],
])
  test("everything stops after " + name, async (t) => {
    const r = await shooting(t, options);
    assert.equal(r.reason, reason);
    assert.deepEqual(r.files, ["editor.png"]);
  });
test("a helper must succeed, end in time and be gone", () => {
  assert.equal(run("STILL", "/bin/echo", ["x"]), "x\n");
  assert.deepEqual(facts("WINDOW", ['{"prompts":0}'], "/bin/echo"), { prompts: 0 });
  const fails = (args, code, fields = {}) =>
    assert.throws(() => run("STILL", ...args), { message: code, step: "STILL", goesOn: false, ...fields });
  fails(["/usr/bin/false", []], "HELPER_FAILED", { number: 1 });
  fails(["/bin/sh", ["-c", "echo secret words; exit 3"], 1000], "HELPER_FAILED", { number: 3 });
  fails(["/bin/sh", ["-c", "kill -TRAP $$"]], "HELPER_CRASHED");
  fails(["/bin/sleep", ["5"], 100], "HELPER_TOO_SLOW");
  fails(["/nowhere", []], "HELPER_STILL_THERE");
});

async function cases(run, close = async () => true) {
  const codes = [];
  let cleaned = 0;
  const ok = await runCases(["a", "b"], {
    run,
    close,
    clean: () => cleaned++,
    log: (code) => codes.push(code),
  });
  return { ok, cleaned, codes: codes.join() };
}
test("cases", async () => {
  const fail = async () => {
    throw Error();
  };
  assert.deepEqual(await cases(async () => {}), {
    ok: true,
    cleaned: 2,
    codes: "CASE_DONE,CASE_DONE",
  });
  assert.deepEqual(await cases(fail), {
    ok: false,
    cleaned: 2,
    codes: "CASE_FAILED,CASE_FAILED",
  });
  // An app that might still be open: the folder stays and the next case doesn't start.
  for (const close of [async () => false, fail])
    assert.deepEqual(await cases(async () => {}, close), {
      ok: false,
      cleaned: 0,
      codes: "CASE_DONE,APP_STILL_OPEN",
    });
});

test("comparison", () => {
  const all = {
    "a-x": { elements: ["1", "2", "2"], picture: png() },
    "b-x": { elements: ["1", "2", "3"], picture: png() },
    "a-y": { elements: [], picture: png() },
  };
  const codes = [];
  const log = (code, fields) => codes.push([code, fields.onlyA, fields.onlyB]);
  const read = (name) => all[name] ?? assert.fail();
  assert.equal(compare("a", "b", ["x"], { read, log }), true);
  assert.equal(compare("a", "b", ["x", "y"], { read, log }), false);
  assert.deepEqual(codes, [
    ["COMPARE", 1, 1],
    ["COMPARE_ELEMENTS", undefined, undefined],
    ["COMPARE", 1, 1],
    ["COMPARE_ELEMENTS", undefined, undefined],
    ["COMPARE_MISSING", undefined, undefined],
  ]);
});

test("only the named pictures of a passed phase are staged", (t) => {
  const make = (change) => {
    const dir = folder(t);
    for (const name of published.look) {
      const other = widths[/-(\d+)\.png$/.exec(name)?.[1]];
      writeFileSync(join(dir, name), png(other?.width, other?.height));
    }
    writeFileSync(join(dir, "on-editor.json"), "{}");
    writeFileSync(join(dir, "look.ok"), "look");
    change?.(dir);
    return [dir, join(dir, "publish")];
  };
  const [dir, target] = make();
  assert.equal(stage("look", dir, target), published.look.length);
  assert.deepEqual(readdirSync(target).sort(), [...published.look].sort());
  assert.throws(() => stage("look", dir, target)); // Never into an existing folder.
  for (const change of [
    (d) => rmSync(join(d, "look.ok")),
    (d) => rmSync(join(d, "off-menu.png")),
    (d) => writeFileSync(join(d, "on-menu.png"), png(800, 600)),
    (d) => writeFileSync(join(d, "title-first-1024.png"), png()),
    (d) => {
      rmSync(join(d, "on-menu.png"));
      symlinkSync(join(d, "off-menu.png"), join(d, "on-menu.png"));
    },
  ]) {
    const [from, to] = make(change);
    assert.throws(() => stage("look", from, to));
    assert(!existsSync(to));
  }
});

test("source identity: the Git LFS failure of the first run, and each other difference", (t) => {
  const dir = folder(t);
  const src = join(dir, "src");
  const origin = join(dir, "origin");
  const global = join(dir, "gitconfig");
  const patch = join(dir, "x.patch");
  mkdirSync(origin);
  // Stands in for Git LFS, which is switched on in the settings of GitHub's Macs.
  writeFileSync(
    global,
    '[filter "lfs"]\n\tsmudge = echo real\n\tclean = echo pointer\n\trequired = true\n',
  );
  const git = (cwd, env, ...args) =>
    execFileSync("/usr/bin/git", args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      env: { PATH: "/usr/bin:/bin", HOME: dir, ...env },
    }).trim();
  const theirs = { GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: global };
  writeFileSync(join(origin, ".gitattributes"), "*.sqlite filter=lfs -text\n");
  writeFileSync(join(origin, "base.sqlite"), "pointer\n");
  writeFileSync(join(origin, "a.txt"), "one\n");
  writeFileSync(join(origin, "product.json"), '{"name":"x"}');
  git(origin, plainGit, "init", "-q");
  git(origin, plainGit, "add", ".");
  const who = ["-c", "user.name=Demo", "-c", "user.email=demo@example.invalid"];
  git(origin, plainGit, ...who, "commit", "-qm", "x");
  const commit = git(origin, plainGit, "rev-parse", "HEAD");
  writeFileSync(
    patch,
    "--- a/a.txt\n+++ b/a.txt\n@@ -1 +1 @@\n-one\n+two\n",
  );
  const sha = createHash("sha256").update(readFileSync(patch)).digest("hex");
  const checkout = (env) => {
    rmSync(src, { recursive: true, force: true });
    mkdirSync(src);
    git(src, env, "init", "-q");
    git(src, env, "fetch", "-q", "--depth", "1", "file://" + origin, commit);
    git(src, env, "checkout", "-q", "--detach", "FETCH_HEAD");
    git(src, env, "apply", patch);
    writeFileSync(join(src, "product.json"), '{"name":"My Code"}');
  };
  const result = (change = {}) => {
    try {
      verifySource({
        src,
        commit,
        patch,
        sha,
        index: join(dir, "index"),
        product: { name: "My Code" },
        ...change,
      });
      return "OK";
    } catch (error) {
      return [error.code, ...Object.values(error.fields ?? {})].join(" ");
    }
  };

  checkout(theirs);
  // The old check used the same settings as the checkout and saw nothing.
  assert.equal(
    git(src, theirs, "status", "--porcelain=v1"),
    "M a.txt\n M product.json",
  );
  assert.equal(result(), "SOURCE_DIFFERS 1");

  checkout(plainGit);
  assert.equal(result(), "OK");
  assert.equal(result({ patch: undefined }), "SOURCE_DIFFERS 1");
  assert.equal(result({ sha: "0" }), "PATCH_DIFFERS");
  assert.equal(result({ product: {} }), "PRODUCT_DIFFERS");
  assert.equal(result({ commit: "0".repeat(40) }), "HEAD_DIFFERS");
  assert.equal(result({ index: join(dir, "no/index") }), "READ_TREE_GIT_ERROR 128");
  assert.equal(result({ src: dir }), "HEAD_GIT_ERROR 128");
  writeFileSync(join(src, "extra"), "");
  assert.equal(result(), "EXTRA_FILES 1");
});

test("a question that throws has no answer yet, and stops in time", async () => {
  let n = 0;
  const answer = () => {
    if (++n < 3) throw Error("no such file");
    return "yes";
  };
  assert.equal(await until(answer), "yes");
  await assert.rejects(until(() => assert.fail(), 50), /timeout/);
  await assert.rejects(until(async () => assert.fail(), 50), /timeout/);
});

/** A made-up window for the real mouse. `answer` changes what one press reports or does. */
function hand({ armed = true, events, answer = () => ({}), app = () => {}, wait = () => {} } = {}) {
  const place = { x: 0, y: 30, width: 1440, height: 900 };
  let presses = 0;
  let disarmed = 0;
  let waits = 0;
  const good = ["pointerdown", "mousedown", "pointerup", "mouseup", "click"];
  return {
    tools: {
      wait: async () => wait(place, ++waits),
      bounds: async () => ({ ...place }),
      arm: async () => armed,
      disarm: async () => disarmed++,
      events: async () => events?.(presses) ?? good.map((type) => ({ type, inside: true })),
      press(from, point, [dx = 0, dy = 0]) {
        assert.deepEqual(from, place);
        presses++;
        place.x += dx;
        place.y += dy;
        app(place, presses);
        return { code: "OK", movedX: dx, movedY: dy, ...answer(presses) };
      },
    },
    result: () => ({ presses, disarmed }),
  };
}
const three = [
  { point: [10, 20], number: 1, name: "sidebar" },
  { point: [40, 20], number: 4, name: "panel" },
  { point: [70, 20], number: 5, name: "chat" },
];
const all = (inside) =>
  ["mousedown", "mouseup", "click"].map((type) => ({ type, inside }));
test("real clicks and drags that go well", async () => {
  const click = hand();
  assert.deepEqual(await clickButtons(click.tools, three), []);
  assert.deepEqual(click.result(), { presses: 3, disarmed: 1 });
  const drag = hand();
  await moveAndReturn(drag.tools, [100, 20]);
  assert.equal(drag.result().presses, 2);
});
test("a button that gets no click is named, and the others are still tried", async () => {
  const h = hand({ events: (n) => (n === 2 ? [{ type: "pointerdown", inside: true }] : n === 3 ? [] : all(true)) });
  assert.deepEqual(await clickButtons(h.tools, three), [
    { number: 4, name: "panel", pointer: true },
    { number: 5, name: "chat", pointer: false },
  ]);
  assert.deepEqual(h.result(), { presses: 3, disarmed: 1 });
});
for (const half of [["pointerdown", "pointerup", "click"], ["mousedown"], ["mousedown", "mouseup"], ["pointerdown", "mouseup"]])
  test(`nothing is pressed or dragged after ${half.join(" and ")} without the rest of the click`, async () => {
    const h = hand({ events: (n) => (n === 1 ? half.map((type) => ({ type, inside: true })) : all(true)) });
    // The order of the real case: every button, then the window by its strip.
    const part = async () => {
      await clickButtons(h.tools, three);
      await moveAndReturn(h.tools, [100, 20]);
    };
    await assert.rejects(part(), { code: "CLICK_MISSING", seen: half, button: { number: 1, name: "sidebar" } });
    assert.deepEqual(h.result(), { presses: 1, disarmed: 1 });
  });
test("a click that arrives a moment later counts", async () => {
  let late = false;
  const h = hand({ events: () => all(true).slice(0, late ? 3 : 2), wait: () => (late = true) });
  assert.deepEqual(await clickButtons(h.tools, three.slice(0, 1)), []);
});
for (const [name, options, code, presses] of [
  ["no button at the point", { armed: false }, "NO_BUTTON_THERE", 0],
  ["a denied press", { answer: () => ({ code: "NOT_ALLOWED" }) }, "NOT_ALLOWED", 1],
  ["a covered window", { answer: (n) => (n === 2 ? { code: "COVERED" } : {}) }, "COVERED", 2],
  ["an answer that isn't a code", { answer: () => ({ code: "some text" }) }, "NO_ANSWER", 1],
  ["a click on another button", { events: (n) => all(n < 2) }, "WRONG_BUTTON", 2],
  ["half a click", { events: () => all(true).slice(0, 2) }, "CLICK_MISSING", 1],
  ["half a click on another button", { events: () => all(false).slice(0, 2) }, "WRONG_BUTTON", 1],
  ["two clicks", { events: () => [...all(true), ...all(true)] }, "PRESSED_TWICE", 1],
  ["a click that moves the window", { answer: () => ({ movedX: 3 }) }, "CLICK_MOVED_WINDOW", 1],
  ["a move that only the app knows of", { app: (place) => (place.y += 1) }, "CLICK_MOVED_WINDOW", 1],
])
  test("stops at " + name, async () => {
    const h = hand(options);
    const { number, name: button } = three[Math.max(0, presses - 1)];
    await assert.rejects(clickButtons(h.tools, three), { code, button: { number, name: button } });
    assert.deepEqual(h.result(), { presses, disarmed: 1 });
  });
for (const [name, options, code, presses] of [
  ["a window that stays", { answer: () => ({ movedX: 0 }) }, "WINDOW_DID_NOT_FOLLOW", 1],
  ["a lost drag", { answer: () => ({ code: "LOST_DURING_DRAG" }) }, "LOST_DURING_DRAG", 1],
  ["a failed return", { answer: (n) => (n === 2 ? { movedX: -10 } : {}) }, "WINDOW_DID_NOT_FOLLOW", 2],
  ["a return to another place", { app: (place, n) => n === 2 && (place.x += 4) }, "WINDOW_DID_NOT_FOLLOW", 2],
])
  test("stops at " + name, async () => {
    const h = hand(options);
    await assert.rejects(moveAndReturn(h.tools, [100, 20]), { code });
    assert.equal(h.result().presses, presses);
  });
test("refuses the return when the window drifts between the two drags", async () => {
  const h = hand({ wait: (place, n) => n === 1 && (place.x += 2) });
  await assert.rejects(moveAndReturn(h.tools, [100, 20]), { code: "WINDOW_NOT_IN_PLACE" });
  assert.equal(h.result().presses, 1);
});
test("notices a window that drifts after the return", async () => {
  const h = hand({ wait: (place, n) => n === 2 && (place.y += 1) });
  await assert.rejects(moveAndReturn(h.tools, [100, 20]), { code: "WINDOW_NOT_BACK" });
  assert.equal(h.result().presses, 2);
});

/** A page with a Search button at x 10 and another button at x 40. `press` sends one event the way a browser would. */
function madeUpPage(t) {
  const button = (kind) => ({
    kind,
    closest: (selector) => (selector.includes("disabled") ? null : button[kind]),
    matches: (selector) => selector === "." + kind,
  });
  for (const kind of ["search", "other"]) button[kind] = button(kind);
  const listeners = new Map();
  const names = ["document", "addEventListener", "removeEventListener", "__press"];
  const before = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
  t.after(() =>
    names.forEach((name, i) =>
      before[i] ? Object.defineProperty(globalThis, name, before[i]) : delete globalThis[name],
    ),
  );
  globalThis.document = { elementFromPoint: (x) => (x < 30 ? button.search : button.other) };
  globalThis.addEventListener = (type, f) => listeners.set(type, f);
  globalThis.removeEventListener = (type) => listeners.delete(type);
  const acted = [];
  const press = (kind) => {
    let mouse = true;
    for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
      // The Pointer Events standard: after a pointerdown that was prevented, only the click still follows.
      if (!mouse && type.startsWith("mouse")) continue;
      let through = true;
      listeners.get(type)?.({
        type,
        composedPath: () => [button[kind]],
        stopImmediatePropagation: () => (through = false),
        preventDefault: () => type === "pointerdown" && (mouse = false),
      });
      if (through) acted.push(kind + " " + type);
    }
  };
  return { press, acted, listeners };
}
test("Search may act, and nothing else", (t) => {
  const { press, acted, listeners } = madeUpPage(t);
  // Another button where Search should be: nothing is armed, so nothing is pressed.
  assert.equal(armPress({ point: [40, 20], act: ".search" }), false);
  assert.equal(listeners.size, 0);

  assert.equal(armPress({ point: [10, 20], act: ".search" }), true);
  press("other"); // A press that lands elsewhere is noted and goes nowhere.
  assert.deepEqual(acted, []);
  assert(pressEvents().every((e) => !e.inside));
  press("search");
  const whole = ["pointerdown", "mousedown", "pointerup", "mouseup", "click"];
  assert.deepEqual(acted, whole.map((type) => "search " + type));

  // Without a named button nothing gets through, not even on the right one.
  acted.length = 0;
  assert.equal(armPress({ point: [10, 20] }), true);
  press("search");
  assert.deepEqual(pressEvents(), whole.map((type) => ({ type, inside: true })));
  press("other");
  assert.deepEqual(acted, []);
  disarmPress();
  assert.equal(listeners.size, 0);
});
test("a wrong target for Search ends without a press", async () => {
  const h = hand({ armed: false });
  await assert.rejects(clickButton(h.tools, [10, 20], { act: ".search" }), { code: "NO_BUTTON_THERE" });
  assert.equal(h.result().presses, 0);
});
test("no strip, no buttons", async () => {
  const h = hand();
  await assert.rejects(moveAndReturn(h.tools, undefined), { code: "NO_STRIP" });
  await assert.rejects(clickButtons(h.tools, []), { code: "NO_BUTTONS" });
  assert.equal(h.result().presses, 0);
});

test("elements that differ are named without a word or value of theirs", () => {
  const row = (name, place, text) => [name, place, "red", "blue", "0", "Menlo", "1", text].join(" | ");
  const known = new Set(["action-item", "part"]);
  const a = [row("div.action-item.secret-name", "1,2,3,4", "secret words"), row("a.part", "0,0,1,1", "")];
  const b = [row("div.action-item.secret-name", "1,2,9,4", "other words"), row("b.unknown", "5,5,5,5", "secret")];
  const found = differences(a, b, known);
  assert.deepEqual(found, [
    { side: "both", name: ["action-item"], parts: ["place", "text"] },
    { side: "a", name: ["part"] },
    { side: "b", name: [] },
  ]);
  assert(!/secret|words|red|\d/.test(JSON.stringify(found)));
  const logged = [];
  const read = (name) => ({ elements: name === "x-agents" ? a : b, picture: Buffer.from(name) });
  assert(compare("x", "y", ["agents"], { read, log: (code, fields) => logged.push([code, fields]), known: () => known }));
  assert.deepEqual(logged.map(([code]) => code), ["COMPARE", "COMPARE_ELEMENTS"]);
  assert.deepEqual([logged[0][1].onlyA, logged[0][1].onlyB, logged[1][1].elements], [2, 2, found]);
});
test("a report counts only when it is complete", () => {
  const line = (...event) => JSON.stringify(event);
  const pass = line("pass", { title: "a", fullTitle: "suite a" });
  const end = (passes, failures) => line("end", { passes, failures });
  assert.equal(read(["noise", pass, end(1, 0)].join("\n")).passed.length, 1);
  assert.equal(read([pass, line("fail", { title: "b" }), end(1, 1)].join("\n")).failed.length, 1);
  for (const [text, code] of [
    ["", "REPORT_NOT_FINISHED"],
    [pass, "REPORT_NOT_FINISHED"],
    [end(0, 0), "NOTHING_PASSED"],
    [pass + "\n" + end(2, 0), "COUNT_DIFFERS"],
    ['["pass",{', "REPORT_BROKEN"],
  ])
    assert.throws(() => read(text), { message: code });
});
test("the made-up answer fits the made-up project", () => {
  const [tide, clock] = reviewChanges("/x");
  assert.deepEqual([tide.path, clock.path], ["/x/src/tide.ts", "/x/src/clock.ts"]);
  assert.deepEqual(tide.edits.map((e) => e.range.startLineNumber), [12, 38]);
  assert.equal(clock.edits.length, 1);
});
