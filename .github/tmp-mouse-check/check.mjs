// Does a real mouse press reach a window on a GitHub Mac, and does the window recorder work there?
// check.mjs outside <dir>            window, mouse and recorder in the runner's own session
// check.mjs around <dir> <press>     the window starts inside the offline firewall group, as in the real test
// check.mjs inside <dir> <press>     the part of "around" that runs in the group
import { appendFileSync, existsSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { answer, gestures, Programs, recording, Unsafe } from "./rules.mjs";

const [mode, dir, mayPress] = process.argv.slice(2);
const programs = new Programs();
let failed = false;
let press = mode === "outside" || mayPress === "true";
let aborted;
const abort = new Promise((_, reject) => (aborted = reject));
abort.catch(() => {});
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => aborted(new Unsafe("STOPPED")));

const log = (who) => (name, ok, fields = {}) => {
  if (!ok) failed = true;
  console.log(JSON.stringify({ code: "CHECK", from: mode, name: who + name, ok, ...fields }));
};
async function until(get, ms, ended) {
  for (const end = Date.now() + ms; Date.now() < end; await delay(50)) {
    if (ended?.()) throw new Unsafe("ENDED_EARLY");
    try {
      const value = get();
      if (value) return value;
    } catch {}
  }
  throw new Unsafe("TIMEOUT");
}
const put = (name, text) => {
  writeFileSync(join(dir, name + ".part"), text);
  renameSync(join(dir, name + ".part"), join(dir, name));
};
const factsOf = (file) => () => {
  try {
    return JSON.parse(readFileSync(join(dir, file), "utf8"));
  } catch {
    throw new Unsafe("NO_FACTS");
  }
};
async function open(file) {
  const entry = programs.start(join(dir, "Mouse Check.app/Contents/MacOS/window"), [join(dir, file)], { stdio: "ignore" });
  const facts = factsOf(file);
  await until(() => facts().id > 0, 15_000, () => entry.over);
  await delay(1500);
  if (entry.over) throw new Unsafe("ENDED_EARLY");
  return { pid: entry.child.pid, facts };
}
/** Presses with the guarded mouse helper. Any safety stop ends all input for the rest of the run. */
async function hand(who, { pid, facts }) {
  if (!press) return log(who)("skipped", false, { untested: true });
  try {
    await gestures({
      facts,
      log: log(who),
      press: async (w, args) => {
        const numbers = [w.id, pid, w.x, w.y, w.width, w.height, ...args].map(String);
        const result = await programs.run(join(dir, "mouse"), numbers, 8000);
        return result ? answer(result) : { code: "TIMEOUT" };
      },
    });
  } catch (error) {
    press = false;
    log(who)("safety_stop", false, { reason: error instanceof Unsafe ? error.code : "FAILED" });
  }
}
async function film(who, { pid, facts }) {
  const file = join(dir, "clip.mp4");
  const inspect = async (...args) => {
    const result = await programs.run(join(dir, "inspect"), args, 8000);
    try {
      return JSON.parse(result.out);
    } catch {
      throw new Unsafe("NOT_INSPECTED");
    }
  };
  try {
    await recording({
      log: log(who),
      prompts: async () => (await inspect("prompts")).prompts,
      record: () => programs.run(join(dir, "record"), [String(facts().id), file, join(dir, "recording"), String(pid)], 20_000),
      inspect: () => inspect("clip", file),
    });
  } catch (error) {
    press = false;
    log(who)("safety_stop", false, { reason: error instanceof Unsafe ? error.code : "FAILED" });
  } finally {
    for (const name of ["clip.mp4", "recording"]) rmSync(join(dir, name), { force: true });
  }
}

const parts = {
  async outside() {
    const window = await open("outside.json");
    await film("outside_", window);
    await hand("mouse_outside_", window);
  },
  async inside() {
    const window = await open("inside.json");
    await hand("mouse_inside_", window);
    put("ready", JSON.stringify({ pid: window.pid, press }));
    await until(() => existsSync(join(dir, "done")), 60_000);
  },
  async around() {
    const env = { GITHUB_ACTIONS: "true", LANG: "en_US.UTF-8" };
    for (const name of ["RUNNER_ENVIRONMENT", "GITHUB_OUTPUT", "HOME", "PATH"]) env[name] = process.env[name];
    const here = import.meta.dirname;
    // It runs as root, so this script can't stop it. It ends by itself after "done", and at its own limit at the latest.
    const group = programs.start(
      "/usr/bin/sudo",
      [
        "-n", "/usr/bin/env", "-i", ...Object.entries(env).map(([name, value]) => `${name}=${value}`), process.execPath,
        join(here, "offline.mjs"), String(process.getuid()), join(here, "check.mjs"), "inside", dir, String(press),
      ],
      { stdio: ["ignore", "inherit", "inherit"] },
    );
    try {
      const ready = await until(() => JSON.parse(readFileSync(join(dir, "ready"), "utf8")), 80_000, () => group.over);
      press &&= ready.press === true;
      const window = { pid: ready.pid, facts: factsOf("inside.json") };
      await film("window_inside_", window);
      await hand("mouse_outside_window_inside_", window);
    } finally {
      put("done", "");
      const result = await Promise.race([group.ended, delay(170_000, null)]);
      log("")("group", result?.status === 0, { status: result?.status ?? null });
    }
  },
};
const limit = mode === "around" ? 260_000 : 95_000;
const timer = setTimeout(() => aborted(new Unsafe("TIMEOUT")), limit);
const part = parts[mode]();
try {
  await Promise.race([part, abort]);
} catch (error) {
  press = false;
  log("")("stopped", false, { reason: error instanceof Unsafe ? error.code : "FAILED" });
  part.catch(() => {});
}
clearTimeout(timer);
const clean = await programs.close();
log("")("all_programs_ended", clean);
// The next part only starts after this, and only presses when nothing was unsafe.
if (mode === "outside" && clean) appendFileSync(process.env.GITHUB_OUTPUT, `clean=true\npress=${press}\n`);
process.exit(failed ? 1 : 0);
