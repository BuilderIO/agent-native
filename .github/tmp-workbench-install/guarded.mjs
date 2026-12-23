// Runs the real command and stops everything it started as soon as a download is refused. The command itself goes on
// without VS Code's optional debug extensions, so this check has to stop it. Nothing from the logs is reported.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, readFileSync } from "node:fs";
import { stripVTControlCharacters } from "node:util";

// The words VS Code's build steps, their packages, pnpm and Git use for an answer of 401, 403 or 429.
const refusal =
  /(?:status code: |Status |statusCode: |Request failed: |failed with |returned |returned error: |ERR_PNPM_FETCH_|HTTP )(?:401|403|429)\b|rate limit/i;
const optional = /Could not download built-in debug extensions/;
export const refused = (text) =>
  refusal.test(stripVTControlCharacters(text)) || optional.test(text);

export async function guarded(program, args, { cwd, buildLog, onError }) {
  const child = spawn(program, args, {
    cwd,
    detached: true, // Its own group, so that every build step stops with it.
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  let errors = "";
  let stopped = false;
  const inspect = () => {
    if (
      stopped ||
      !(
        refused(errors) ||
        (existsSync(buildLog) && refused(readFileSync(buildLog, "utf8")))
      )
    )
      return;
    stopped = true;
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {}
  };
  child.stdout.on("data", (chunk) => {
    output += chunk;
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
    return { status, output, refused: stopped };
  } finally {
    clearInterval(timer);
  }
}
