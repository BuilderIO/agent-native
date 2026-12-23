// Tries the stop rules with stand-ins: no app, no window and no real picture.
import assert from "node:assert/strict";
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

import { captures, fileOf, published, widths } from "./media.mjs";
import { compare, runCases } from "./runner.mjs";
import { run, shoot } from "./shoot.mjs";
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
  await shoot({
    dir,
    out,
    program: "/code/My Code",
    wait: async () => {},
    tools: {
      prompts: () => 0,
      window(id) {
        current = readdirSync(out).length;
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
  }).catch((error) => (reason = error.message));
  return { dir, reason, files: readdirSync(out).sort() };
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
for (const [name, options] of [
  ["a clip with sound", { audio: 1 }],
  ["a clip that is too short", { seconds: 3 }],
])
  test("stops at " + name, async (t) => {
    const good = { width: 1280, height: 800, video: 1, audio: 0, seconds: 7 };
    const r = await shooting(t, {
      inspectClip: () => ({ ...good, ...options }),
    });
    assert.equal(r.reason, "CLIP_INCOMPLETE");
    assert.deepEqual(r.files, ["editor.png"]);
  });
test("a helper must succeed, end in time and be gone", () => {
  assert.equal(run("/bin/echo", ["x"]), "x\n");
  assert.throws(() => run("/usr/bin/false", []), /HELPER_FAILED/);
  assert.throws(() => run("/bin/sleep", ["5"], 100), /HELPER_FAILED/);
  assert.throws(() => run("/nowhere", []), /HELPER_STILL_THERE/);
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
    ["COMPARE", 1, 1],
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
