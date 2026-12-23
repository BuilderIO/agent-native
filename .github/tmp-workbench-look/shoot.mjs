// Takes real pictures and clips of the My Code window. Runs outside the test's firewall group, because the runner's own
// session records the screen. It opens no app and no connection. It accepts only the fixed captures in their fixed
// order, and only for the window of the My Code that the test launched. Any doubt ends it without a picture.
import { spawnSync } from "node:child_process";
import { linkSync, realpathSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import {
  absent,
  captures,
  fileOf,
  readOwn,
  size,
  wholePicture,
} from "./media.mjs";
import { answer } from "./rules.mjs";

/**
 * `step` says which part had the fault, and `number` is what the recorder adds to its code. With `goesOn` only this one
 * clip is missing: the recorder ended by itself with a fixed code, so the next capture may follow.
 */
class Refused extends Error {
  constructor(code, { step = "CAPTURE", number = 0, goesOn = false } = {}) {
    super(code);
    Object.assign(this, { code, step, number, goesOn });
  }
}
const need = (ok, code, fields) => {
  if (!ok) throw new Refused(code, fields);
};
const report = (error) =>
  error instanceof Refused
    ? { code: error.code, step: error.step, number: error.number, goesOn: error.goesOn }
    : { code: "CAPTURE_FAILED", step: "CAPTURE", number: 0, goesOn: false };

/** Runs one helper to its end and proves by its process number that it is gone. */
export function run(step, file, args, timeout = 20_000) {
  const r = spawnSync(file, args, {
    encoding: "utf8",
    timeout,
    killSignal: "SIGKILL",
    stdio: ["ignore", "pipe", "ignore"],
  });
  let gone = false;
  try {
    process.kill(r.pid, 0);
  } catch (error) {
    gone = error.code === "ESRCH";
  }
  need(r.pid > 0 && gone, "HELPER_STILL_THERE", { step });
  need(r.error?.code !== "ETIMEDOUT", "HELPER_TOO_SLOW", { step });
  need(!r.signal, "HELPER_CRASHED", { step });
  if (r.status !== 0) {
    // Status 3 with a fixed code is how record.swift reports a fault of its own.
    const { code, number } = answer({ out: r.stdout });
    const own = r.status === 3 && code !== "NO_ANSWER" && code !== "OK";
    throw new Refused(own ? code : "HELPER_FAILED", { step, number: own ? number : r.status, goesOn: own });
  }
  return r.stdout;
}
/** What inspect.swift found. Text that isn't JSON is a fault of that step, and nothing of it is reported. */
export function facts(step, args, inspector) {
  const out = run(step, inspector, args);
  try {
    return JSON.parse(out);
  } catch {
    throw new Refused("NOT_READABLE", { step });
  }
}

/**
 * Answers every capture of the list or throws. Returns the clips that the recorder couldn't make. `dir` is a private
 * folder that nothing uploads.
 */
export async function shoot({ dir, out, program, tools, wait = delay }) {
  const stopped = () => !absent(join(dir, "stop"));
  need(tools.prompts() === 0, "SYSTEM_PROMPT", { step: "PROMPTS" });
  const missing = [];
  for (const capture of captures) {
    const { name, kind, windows } = capture;
    const request = join(dir, name + ".want");
    while (absent(request)) {
      need(!stopped(), "STOPPED_EARLY");
      await wait(50);
    }
    const reply = (fields) =>
      writeFileSync(join(dir, name + ".done"), JSON.stringify(fields), {
        flag: "wx",
        mode: 0o600,
      });
    try {
      let asked;
      try {
        asked = JSON.parse(readOwn(request, 200).toString());
      } catch {
        need(false, "BAD_REQUEST");
      }
      const { id, pid, ...rest } = asked ?? {};
      need(
        [id, pid].every((n) => Number.isSafeInteger(n) && n > 1) &&
          !Object.keys(rest).length,
        "BAD_REQUEST",
      );
      const sameWindow = () => {
        const w = tools.window(id);
        need(w.prompts === 0, "SYSTEM_PROMPT");
        need(
          w.pid === pid &&
            w.path === program &&
            w.bundle === "com.agentnative.mycode",
          "WRONG_WINDOW",
        );
        need(w.width === size.width && w.height === size.height, "WINDOW_SIZE");
        need(w.windows === windows, "WINDOW_COUNT");
      };
      const final = join(out, fileOf(capture));
      const fresh = join(dir, "new-" + fileOf(capture));
      const marker = join(dir, name + ".recording");
      need([final, fresh, marker].every(absent), "FILE_EXISTS");
      sameWindow();
      if (kind === "clip") {
        try {
          tools.clip(id, pid, fresh, marker);
        } finally {
          sameWindow(); // Whatever the recorder says, a changed window or a prompt stops everything.
        }
        const clip = tools.inspectClip(fresh);
        need(
          readOwn(fresh, 20 * 1024 ** 2).length > 0 &&
            clip.width === 1280 &&
            clip.height === 800 &&
            clip.video === 1 &&
            clip.audio === 0 &&
            Math.abs(clip.seconds - 7) < 0.2,
          "CLIP_INCOMPLETE",
          { step: "CLIP_FACTS", number: Math.round(clip.seconds * 1000) || 0, goesOn: true },
        );
      } else {
        tools.still(id, fresh);
        sameWindow();
        need(
          wholePicture(readOwn(fresh, 40 * 1024 ** 2)),
          "PICTURE_INCOMPLETE",
        );
      }
      linkSync(fresh, final); // Never replaces a file.
      unlinkSync(fresh);
      reply({ code: "OK" });
    } catch (error) {
      const fields = report(error);
      reply(fields);
      if (!fields.goesOn) throw error;
      missing.push({ name, ...fields });
    }
  }
  return missing;
}

if (import.meta.main) {
  const [dir, out, program, recorder, inspector] = process.argv.slice(2);
  try {
    const missing = await shoot({
      dir,
      out,
      program: realpathSync(program),
      tools: {
        prompts: () => facts("PROMPTS", ["prompts"], inspector).prompts,
        window: (id) => facts("WINDOW", ["window", String(id)], inspector),
        inspectClip: (file) => facts("CLIP_FACTS", ["clip", file], inspector),
        still: (id, file) =>
          run("STILL", "/usr/sbin/screencapture", ["-x", "-o", "-l", String(id), file]),
        clip: (id, pid, file, marker) =>
          run("RECORD", recorder, [String(id), file, marker, String(pid)], 40_000),
      },
    });
    for (const { name, code: reason, step, number } of missing)
      console.log(JSON.stringify({ code: "CLIP_MISSING", name, reason, step, number }));
    if (missing.length) process.exitCode = 1;
    else console.log(JSON.stringify({ code: "CAPTURES_OK" }));
  } catch (error) {
    const { code: reason, step, number } = report(error);
    console.log(JSON.stringify({ code: "CAPTURES_STOPPED", reason, step, number }));
    process.exitCode = 1;
  }
}
