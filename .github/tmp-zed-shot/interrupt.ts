import { execFileSync, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { setTimeout } from "node:timers/promises";

// Presses Control-C for the whole command, as a terminal does, once the build has written some megabytes.
const [line, target, megabytes] = process.argv.slice(2) as [
  string,
  string,
  string,
];
const child = spawn("/bin/zsh", ["-c", line], {
  detached: true,
  stdio: ["ignore", "inherit", "inherit"],
});
const ended = new Promise<string>((done) =>
  child.on("exit", (code, signal) => done("exit " + (code ?? signal))),
);
let used = 0;
while (child.exitCode === null && used < Number(megabytes)) {
  await setTimeout(3000);
  if (!existsSync(target)) continue;
  try {
    used = Number(
      execFileSync("/usr/bin/du", ["-sm", target], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).split("\t")[0],
    );
  } catch {}
}
console.log("build files " + used + " MB");
process.kill(-child.pid!, "SIGINT");
console.log(await ended);
