// Takes real pictures and clips of the My Code window. Runs outside the test's firewall group, because macOS lets only
// the runner's own session record the screen. It opens no app and no connection, and answers requests left as files.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const [dir, recorder] = process.argv.slice(2);
const seen = new Set();
while (!existsSync(join(dir, "stop"))) {
  for (const file of readdirSync(dir).filter(
    (f) => f.endsWith(".want") && !seen.has(f),
  )) {
    seen.add(file);
    const { name, kind, id } = JSON.parse(readFileSync(join(dir, file), "utf8"));
    let ok = false;
    try {
      const out = join(dir, name + (kind === "clip" ? ".mp4" : ".png"));
      if (kind === "clip")
        execFileSync(
          recorder,
          [String(id), out, join(dir, name + ".recording")],
          { stdio: "ignore", timeout: 40_000 },
        );
      else
        execFileSync("screencapture", ["-x", "-o", "-l", String(id), out], {
          stdio: "ignore",
          timeout: 20_000,
        });
      ok = existsSync(out);
    } catch {}
    writeFileSync(join(dir, name + ".done"), JSON.stringify({ ok }));
  }
  await delay(50);
}
