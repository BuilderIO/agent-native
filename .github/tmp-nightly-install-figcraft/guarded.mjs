// Keep all build output private. Stop the process group on the first visible refusal.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { stripVTControlCharacters } from "node:util";

// An answer of 401, 403 or 429 in the forms that npm, Cargo, rustup and Git log it.
// The number alone doesn't count, because Cargo also logs counts.
const refusals = [
  /\bHTTP(?:\/\d(?:\.\d)?)?[\s:]*(?:401|403|429)\b/i,
  /\b(?:status|code|statuscode|failed|with|returned|error|response|got|received)[\s:=(]*(?:401|403|429)\b(?!\s*(?:packages|files|modules|ms|bytes)\b)/i,
  /\b(?:401|403|429)[\s:(-]*(?:unauthorized|forbidden|too many requests)/i,
  /\b(?:ERR_PNPM_FETCH_|E)(?:401|403|429)\b/,
  /\b(?:GET|HEAD|POST|PUT|PATCH|DELETE)\s+(?:401|403|429)\b/i,
  /too many requests|rate[ -]limit/i,
  /\b(?:got|returned|received)\s+(?:an?\s+)?(?:HTTP\s+)?(?:response\s+)?(?:status\s+)?(?:code\s+)?(?:401|403|429)\b/i,
  /\b(?:unsuccessful|successful|bad|error) HTTP response[^\n]*\b(?:401|403|429)\b/i,
  /\b(?:401|403|429)\s*\(.*(?:http|https):/i,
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

export async function guarded(program, args, { cwd, stop = stopGroup }) {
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
    if (cleanup || !(refused(output) || refused(errors))) return;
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
  try {
    // After a refusal this ends when the bounded stop does, even if the command never closes.
    const [status] = await Promise.race([
      once(child, "close"),
      stopped.then(() => [null]),
    ]);
    inspect();
    return {
      status,
      output,
      errors,
      refused: !!cleanup,
      cleanup: await cleanup,
    };
  } finally {
    child.stdout.destroy();
    child.stderr.destroy();
    child.unref();
  }
}
