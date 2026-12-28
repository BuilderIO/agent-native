import child from "node:child_process";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { mock } from "node:test";

const available = new URL(import.meta.url).searchParams.get("bytes");
if (!available || !/^\d+$/.test(available))
  throw new Error("Missing fixture disk size");
mock.method(fs, "statfsSync", () => ({ bsize: 1, bavail: Number(available) }));
const running = new URL(import.meta.url).searchParams.get("running");
if (running) {
  const { spawn, spawnSync } = child;
  mock.method(child, "spawnSync", (file, args, opts) =>
    file === "/bin/ps"
      ? { status: 0, stdout: process.ppid + " " + running + "\n" }
      : spawnSync(file, args, opts),
  );
  mock.method(child, "spawn", (file, args, opts) =>
    file === "/usr/bin/open"
      ? spawn(process.execPath, ["-e", "process.exit(0)"], opts)
      : spawn(file, args, opts),
  );
}
syncBuiltinESMExports();
