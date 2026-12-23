// Runs the real command and stops everything it started as soon as a download is refused. The command itself goes on
// without VS Code's optional debug extensions, so this check has to stop it. Nothing from the logs is reported.
// It reacts to what is logged, so it can't prevent a retry that a build step makes before it logs the refusal.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { stripVTControlCharacters } from "node:util";

// An answer of 401, 403 or 429 in the forms that VS Code's build steps, their packages, npm, pnpm, Git and curl log it.
// The number alone doesn't count, because pnpm also logs how many packages it has.
const refusals = [
  /\bHTTP(?:\/\d(?:\.\d)?)?[\s:]*(?:401|403|429)\b/i,
  /\b(?:status|code|statuscode|failed|with|returned|error|response|got|received)[\s:=(]*(?:401|403|429)\b(?!\s*(?:packages|files|modules|ms|bytes)\b)/i,
  /\b(?:401|403|429)[\s:(-]*(?:unauthorized|forbidden|too many requests)/i,
  /\b(?:ERR_PNPM_FETCH_|E)(?:401|403|429)\b/,
  /too many requests|rate[ -]limit/i,
  /Could not download built-in debug extensions/,
];
export function refused(text) {
  const plain = stripVTControlCharacters(text);
  return refusals.some((refusal) => refusal.test(plain));
}

// A step that is just starting can miss the first signal, so repeat it until the group stays empty.
async function stopGroup(pid) {
  for (let empty = 0; empty < 5; await delay(50)) {
    try {
      process.kill(-pid, "SIGKILL");
      empty = 0;
    } catch {
      empty++;
    }
  }
}

export async function guarded(program, args, { cwd, buildLog, onError }) {
  const child = spawn(program, args, {
    cwd,
    detached: true, // Its own group, so that every build step stops with it.
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  let errors = "";
  let stopped = false;
  let stopping;
  const inspect = () => {
    if (
      stopped ||
      !(
        refused(output) ||
        refused(errors) ||
        (existsSync(buildLog) && refused(readFileSync(buildLog, "utf8")))
      )
    )
      return;
    stopped = true;
    stopping = stopGroup(child.pid);
  };
  child.stdout.on("data", (chunk) => {
    output += chunk;
    inspect();
  });
  child.stderr.on("data", (chunk) => {
    errors += chunk;
    onError(chunk);
    inspect();
  });
  const timer = setInterval(inspect, 200);
  try {
    const [status] = await once(child, "close");
    inspect();
    await stopping;
    return { status, output, refused: stopped };
  } finally {
    clearInterval(timer);
  }
}
