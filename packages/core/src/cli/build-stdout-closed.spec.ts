import fs from "fs";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import os from "os";
import path from "path";

import { afterEach, describe, expect, it } from "vitest";

const tmpRoots: string[] = [];

afterEach(() => {
  for (const root of tmpRoots.splice(0)) {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

function buildProject(fakeVite: string): string {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "an-build-stdout-"));
  tmpRoots.push(cwd);
  const bin = path.join(cwd, "node_modules", ".bin");
  fs.mkdirSync(bin, { recursive: true });
  fs.writeFileSync(path.join(cwd, "package.json"), "{}");
  fs.writeFileSync(
    path.join(bin, "vite"),
    `#!${process.execPath}\n${fakeVite}\n`,
    { mode: 0o755 },
  );
  return cwd;
}

function runBuild(
  cwd: string,
  opts: { closeStdoutAfterBuildingMarker: boolean },
): Promise<{ status: number | null; stdout: string; stderr: string }> {
  const require = createRequire(import.meta.url);
  const cli = fileURLToPath(new URL("./index.ts", import.meta.url));
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [require.resolve("tsx/cli"), cli, "build"],
      {
        cwd,
        env: { ...process.env, CI: "1", DO_NOT_TRACK: "1" },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    let stdout = "";
    let stderr = "";
    let closed = false;
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
      if (
        opts.closeStdoutAfterBuildingMarker &&
        !closed &&
        stdout.includes("Building...")
      ) {
        closed = true;
        child.stdout.destroy();
      }
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error("agent-native build timed out"));
    }, 30000);
    child.on("error", reject);
    child.on("close", (status) => {
      clearTimeout(timer);
      resolve({ status, stdout, stderr });
    });
  });
}

// oracle-change: skipped on win32 only because the fake Vite fixture is a POSIX shebang executable that would need a .cmd shim on Windows
describe.skipIf(process.platform === "win32")("agent-native build", () => {
  it("succeeds when its stdout reader closes while relaying build output", async () => {
    const cwd = buildProject(`
      setTimeout(() => {
        const line = "x".repeat(1024) + "\\n";
        for (let i = 0; i < 20; i++) setTimeout(() => process.stdout.write(line), i * 25);
        setTimeout(() => process.exit(0), 700);
      }, 500);
    `);

    const result = await runBuild(cwd, {
      closeStdoutAfterBuildingMarker: true,
    });

    expect(result.stdout).toContain("Building...");
    expect(result.stderr).not.toContain("Unexpected error");
    expect(result.stderr).not.toContain("EPIPE");
    expect(result.status).toBe(0);
  }, 40000);

  it("keeps ordinary build failures visible with the child exit code", async () => {
    const cwd = buildProject(`
      console.error("fake vite exploded");
      process.exit(3);
    `);

    const result = await runBuild(cwd, {
      closeStdoutAfterBuildingMarker: false,
    });

    expect(result.stderr).toContain("fake vite exploded");
    expect(result.status).toBe(3);
  }, 40000);
});
