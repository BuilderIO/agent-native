// Looks for a security prompt while something runs. A part of the check passes only after this has ended the way we ended
// it, with nothing seen up to the end.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync, rmSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

// Exactly what window.swift writes while it has seen nothing.
const nothing =
  "No keychain dialog observed in visible window metadata. Sampling every 0.5 seconds.";

export function startWatch(tool, file) {
  rmSync(file, { force: true });
  const child = spawn(tool, ["watch", file], { stdio: "ignore" });
  const watch = { child, file, failed: false };
  child.on("error", () => {
    watch.failed = true;
  });
  return watch;
}

export function watching({ child, file, failed }) {
  assert(!failed);
  assert.equal(child.exitCode, null);
  assert.equal(child.signalCode, null);
  assert.equal(readFileSync(file, "utf8"), nothing);
}

// It looks every 0.5 seconds, so it gets time for a last look. Then it must be there, end by our signal and by nothing
// else, and its last word must still be that it saw nothing.
export async function endWatch(watch, ms = 5000) {
  await delay(1100);
  watching(watch);
  const { child, file } = watch;
  const ended = once(child, "exit");
  assert(child.kill("SIGTERM"));
  const [code, signal] = await Promise.race([
    ended,
    delay(ms, ["timeout"], { ref: false }),
  ]);
  if (code === "timeout") child.kill("SIGKILL");
  assert.equal(code, null);
  assert.equal(signal, "SIGTERM");
  assert.equal(readFileSync(file, "utf8"), nothing);
}

// After a failure. Proves nothing.
export function dropWatch(watch) {
  if (watch?.child.exitCode === null && !watch.child.signalCode)
    watch.child.kill("SIGKILL");
}
