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

class Refused extends Error {}
const need = (ok, code) => {
  if (!ok) throw new Refused(code);
};

/** Runs one helper to its end and proves by its process number that it is gone. */
export function run(file, args, timeout = 20_000) {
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
  need(r.pid > 0 && gone, "HELPER_STILL_THERE");
  need(r.status === 0, "HELPER_FAILED");
  return r.stdout;
}

/** Answers every capture of the list or throws. `dir` is a private folder that nothing uploads. */
export async function shoot({ dir, out, program, tools, wait = delay }) {
  const stopped = () => !absent(join(dir, "stop"));
  need(tools.prompts() === 0, "SYSTEM_PROMPT");
  for (const capture of captures) {
    const { name, kind, windows } = capture;
    const request = join(dir, name + ".want");
    while (absent(request)) {
      need(!stopped(), "STOPPED_EARLY");
      await wait(50);
    }
    const answer = (code) =>
      writeFileSync(join(dir, name + ".done"), JSON.stringify({ code }), {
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
        tools.clip(id, pid, fresh, marker);
        sameWindow();
        const clip = tools.inspectClip(fresh);
        need(
          readOwn(fresh, 20 * 1024 ** 2).length > 0 &&
            clip.width === 1280 &&
            clip.height === 800 &&
            clip.video === 1 &&
            clip.audio === 0 &&
            Math.abs(clip.seconds - 7) < 0.2,
          "CLIP_INCOMPLETE",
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
      answer("OK");
    } catch (error) {
      answer(error instanceof Refused ? error.message : "CAPTURE_FAILED");
      throw error;
    }
  }
}

if (import.meta.main) {
  const [dir, out, program, recorder, inspector] = process.argv.slice(2);
  try {
    await shoot({
      dir,
      out,
      program: realpathSync(program),
      tools: {
        prompts: () => JSON.parse(run(inspector, ["prompts"])).prompts,
        window: (id) => JSON.parse(run(inspector, ["window", String(id)])),
        inspectClip: (file) => JSON.parse(run(inspector, ["clip", file])),
        still: (id, file) =>
          run("/usr/sbin/screencapture", ["-x", "-o", "-l", String(id), file]),
        clip: (id, pid, file, marker) =>
          run(recorder, [String(id), file, marker, String(pid)], 40_000),
      },
    });
    console.log(JSON.stringify({ code: "CAPTURES_OK" }));
  } catch (error) {
    console.log(
      JSON.stringify({
        code: "CAPTURES_STOPPED",
        reason: error instanceof Refused ? error.message : "CAPTURE_FAILED",
      }),
    );
    process.exitCode = 1;
  }
}
