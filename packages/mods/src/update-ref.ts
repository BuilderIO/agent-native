import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";

import { checkoutMatches } from "./runtime.ts";

// Keep the public project methods synchronous while talking to Git in two
// phases. Closing stdin before commit aborts the prepared transaction.
const [parent, ref, result, expected, head, branch] = process.argv.slice(2);
if (!parent || !ref || !result || !expected || !head || !branch)
  throw new Error("Missing ref transaction arguments");

const child = spawn("git", ["update-ref", "--stdin"], {
  env: { ...process.env, LC_ALL: "C" },
  stdio: ["pipe", "pipe", "inherit"],
  windowsHide: true,
});
const closed = once(child, "close");
const replies = createInterface({ input: child.stdout });
child.stdin.write(`start\nupdate ${ref} ${result} ${expected}\nprepare\n`);
let decision: "commit" | "abort" | undefined;
let confirmed = false;
try {
  for await (const line of replies) {
    if (line === "prepare: ok") {
      const valid = checkoutMatches(process.cwd(), head, branch, ref);
      decision = valid && process.ppid === Number(parent) ? "commit" : "abort";
      child.stdin.end(decision + "\n");
    } else if (decision && line === decision + ": ok") confirmed = true;
  }
} finally {
  child.stdin.end();
}
const [code] = await closed;
if (code !== 0 || !confirmed) process.exitCode = 1;
else console.log(decision);
