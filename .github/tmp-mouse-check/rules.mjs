// The rules of the check, apart from the real window so that they can be tried with stand-ins.
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

/** No more input after this, whatever the reason was. */
export class Unsafe extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}
export const fixed = (value) => (/^[A-Z][A-Z_]{1,29}$/.test(value) ? value : "NO_ANSWER");

/** Everything that this script starts. `close` says whether all of it is certainly gone. */
export class Programs {
  #all = new Set();
  #closed = false;
  start(file, args, options = {}) {
    if (this.#closed) throw new Unsafe("CLOSED");
    const child = spawn(file, args, { stdio: ["ignore", "pipe", "ignore"], ...options });
    const entry = { child, out: "", over: false };
    child.stdout?.on("data", (part) => {
      if (entry.out.length < 4096) entry.out += part;
    });
    entry.ended = new Promise((resolve) => {
      const end = (status, signal) => {
        entry.over = true;
        resolve({ status, signal, out: entry.out });
      };
      child.on("error", () => {
        if (!child.pid) end(null, "NOT_STARTED");
      });
      child.once("close", end);
    });
    this.#all.add(entry);
    return entry;
  }
  /** SIGTERM first, so that the mouse helper can release the button. */
  async stop(entry, ms = 3000) {
    for (const signal of ["SIGTERM", "SIGKILL"]) {
      if (entry.over) return true;
      entry.child.kill(signal);
      await Promise.race([entry.ended, delay(ms)]);
    }
    return entry.over;
  }
  /** Runs one program to its end. Null when it had to be stopped. */
  async run(file, args, ms) {
    const entry = this.start(file, args);
    const result = await Promise.race([entry.ended, delay(ms, null)]);
    if (result) return result;
    if (!(await this.stop(entry))) throw new Unsafe("HELPER_STILL_THERE");
    return null;
  }
  async close() {
    this.#closed = true;
    let clean = true;
    // Backwards: helpers before the window they work on.
    for (const entry of [...this.#all].reverse()) if (!(await this.stop(entry))) clean = false;
    return clean;
  }
}

export function answer(result) {
  try {
    const { code, number = 0 } = JSON.parse(result.out);
    return { code: fixed(code), number: Number.isSafeInteger(number) ? number : 0 };
  } catch {
    return { code: "NO_ANSWER", number: 0 };
  }
}

const keys = ["downs", "ups", "drags", "held", "strips", "x", "y"];
/**
 * A click, a drag of the window by its strip and back, and a drag inside. `press` runs the guarded mouse helper, `facts`
 * is what the window saw. A press that safely had no effect is reported and the next gesture may follow.
 * Every other surprise throws, and then nothing is pressed anymore.
 */
export async function gestures({ facts, press, log, wait = delay }) {
  const home = facts();
  const one = async (name, from, args, expected) => {
    const before = facts();
    if (before.x !== from.x || before.y !== from.y) throw new Unsafe("WINDOW_NOT_IN_PLACE");
    const { code } = await press(before, args);
    if (code !== "OK") {
      log(name, false, { helper: code, stopped: true });
      throw new Unsafe(code);
    }
    await wait(600);
    const after = facts();
    const seen = Object.fromEntries(keys.map((key) => [key, after[key] - before[key]]));
    log(name, expected(seen), { helper: code, ...seen });
    return seen;
  };
  const inPlace = (s) => !s.x && !s.y;
  await one("click", home, [700, 450], (s) => s.downs === 1 && s.ups === 1 && inPlace(s));
  const out = await one("strip_moves_window", home, [400, 20, 40, 30], (s) => s.strips === 1 && s.x === 40 && s.y === 30);
  if (out.x === 40 && out.y === 30)
    await one("strip_back", { x: home.x + 40, y: home.y + 30 }, [400, 20, -40, -30], (s) => s.strips === 1 && s.x === -40 && s.y === -30);
  else if (!inPlace(out)) throw new Unsafe("WINDOW_NOT_IN_PLACE");
  await one("drag_inside", home, [500, 400, 120, 60, 1], (s) => s.downs === 1 && s.ups === 1 && s.drags > 5 && s.held === s.drags && inPlace(s));
}

/** One recording, on its own, so that its result doesn't depend on the mouse. */
export async function recording({ prompts, record, inspect, log }) {
  if ((await prompts()) !== 0) {
    log("clip", false, { helper: "SYSTEM_PROMPT" });
    throw new Unsafe("SYSTEM_PROMPT");
  }
  const result = await record();
  const { code, number } = result ? answer(result) : { code: "TIMEOUT", number: 0 };
  const ok = result?.status === 0 && code === "OK";
  log("clip", ok, { helper: code, number, status: result?.status ?? null });
  if (ok) {
    const clip = await inspect();
    log("clip_facts", clip.width === 1280 && clip.height === 800 && clip.video === 1 && clip.audio === 0 && Math.abs(clip.seconds - 7) < 0.2, clip);
  }
  if ((await prompts()) !== 0) throw new Unsafe("SYSTEM_PROMPT");
}
