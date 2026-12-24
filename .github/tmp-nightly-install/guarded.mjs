// Runs the real command and stops everything it started as soon as a download is refused. The command itself goes on
// without VS Code's optional debug extensions, so this check has to stop it. Nothing from the logs is reported.
// It reacts to what is logged, so it can't prevent a retry that a build step makes before it logs the refusal.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { stripVTControlCharacters } from "node:util";

import { why } from "./why.mjs";

// An answer of 401, 403 or 429 in the forms that VS Code's build steps, their packages, npm, pnpm, Git and curl log it.
// The number alone doesn't count, because pnpm also logs how many packages it has.
const refusals = [
  /\bHTTP(?:\/\d(?:\.\d)?)?[\s:]*(?:401|403|429)\b/i,
  /\b(?:status|code|statuscode|failed|with|returned|error|response|got|received)[\s:=(]*(?:401|403|429)\b(?!\s*(?:packages|files|modules|ms|bytes)\b)/i,
  /\b(?:401|403|429)[\s:(-]*(?:unauthorized|forbidden|too many requests)/i,
  /\b(?:ERR_PNPM_FETCH_|E)(?:401|403|429)\b/,
  /\b(?:GET|HEAD|POST|PUT|PATCH|DELETE)\s+(?:401|403|429)\b/i,
  /too many requests|rate[ -]limit/i,
  /Could not download built-in debug extensions/,
];
export function refused(text) {
  const plain = stripVTControlCharacters(text);
  return refusals.some((refusal) => refusal.test(plain));
}

// Ends the group that the command started and says whether it is certainly gone. A step that is just starting can miss
// the first signal, so the signal is repeated while the group is there. Only ESRCH proves that it is gone, and after
// that nothing is signaled again, because the number could belong to someone else by then.
export async function stopGroup(pid, { kill = process.kill, ms = 5000 } = {}) {
  if (!Number.isSafeInteger(pid) || pid <= 1) return "uncertain";
  const send = (signal) => {
    try {
      kill(-pid, signal);
      return "there";
    } catch (error) {
      return error?.code === "ESRCH" ? "gone" : "unknown";
    }
  };
  const deadline = Date.now() + ms;
  // False once the time is up. Then nothing is looked at or signaled anymore.
  const wait = async () => {
    await delay(Math.max(0, Math.min(50, deadline - Date.now())));
    return Date.now() < deadline;
  };
  let certain = true;
  let state = send(0);
  while (state !== "gone") {
    if (state === "there") state = send("SIGKILL");
    if (state === "unknown") certain = false;
    if (state === "gone") break;
    if (!(await wait())) return "uncertain";
    state = send(0);
  }
  // From here on only look, never signal.
  for (let i = 0; i < 5; i++) {
    if (!(await wait()) || send(0) !== "gone") return "uncertain";
  }
  return certain ? "gone" : "uncertain";
}

// Only a hint for the report. Whatever goes wrong here must not change how the stop ended.
function hint(buildLog, errors, output) {
  try {
    let build = "";
    try {
      if (buildLog) build = readFileSync(buildLog, "utf8");
    } catch {
      build = null;
    }
    return why({ "build log": build, errors, output }, refusals);
  } catch {
    return { lastStage: "unknown", matches: [] };
  }
}

export async function guarded(
  program,
  args,
  { cwd, buildLog, stop = stopGroup },
) {
  const child = spawn(program, args, {
    cwd,
    detached: true, // Its own group, so that every build step stops with it.
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  let errors = "";
  let cleanup;
  let refusal;
  const stopped = new Promise((resolve) => {
    refusal = resolve;
  });
  const inspect = () => {
    if (
      cleanup ||
      !(
        refused(output) ||
        refused(errors) ||
        (buildLog &&
          existsSync(buildLog) &&
          refused(readFileSync(buildLog, "utf8")))
      )
    )
      return;
    cleanup = stop(child.pid);
    cleanup.then(refusal);
  };
  child.stdout.on("data", (chunk) => {
    output += chunk;
    inspect();
  });
  child.stderr.on("data", (chunk) => {
    errors += chunk;
    inspect();
  });
  const timer = setInterval(inspect, 200);
  try {
    // After a refusal this ends when the bounded stop does, even if the command never closes.
    const [status] = await Promise.race([
      once(child, "close"),
      stopped.then(() => [null]),
    ]);
    inspect();
    const ended = await cleanup;
    return {
      status,
      output,
      errors,
      refused: !!cleanup,
      cleanup: ended,
      why: cleanup && hint(buildLog, errors, output),
    };
  } finally {
    clearInterval(timer);
    child.stdout.destroy();
    child.stderr.destroy();
    child.unref();
  }
}
