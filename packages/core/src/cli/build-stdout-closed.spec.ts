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

function buildProject(
  fakeBuild: string,
  opts: { reactRouter?: boolean } = {},
): string {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "an-build-stdout-"));
  tmpRoots.push(cwd);
  const modules = path.join(cwd, "node_modules");
  const bin = path.join(modules, ".bin");
  const command = opts.reactRouter ? "react-router" : "vite";
  fs.mkdirSync(bin, { recursive: true });
  fs.writeFileSync(path.join(cwd, "package.json"), "{}");
  fs.writeFileSync(
    path.join(bin, command),
    `#!${process.execPath}\n${fakeBuild}\n`,
    { mode: 0o755 },
  );
  if (opts.reactRouter) {
    fs.writeFileSync(path.join(cwd, "react-router.config.ts"), "export {};\n");
    for (const pkg of ["react-router", "vite"]) {
      const dir = path.join(modules, pkg);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, "package.json"), '{"main":"index.js"}');
      fs.writeFileSync(path.join(dir, "index.js"), "module.exports = {};\n");
    }
    const devDir = path.join(modules, "@react-router", "dev");
    fs.mkdirSync(devDir, { recursive: true });
    fs.writeFileSync(path.join(devDir, "package.json"), "{}");
    fs.writeFileSync(path.join(devDir, "vite.js"), "module.exports = {};\n");
  }
  return cwd;
}

function runBuild(
  cwd: string,
  opts: {
    closeStdoutAfterBuildingMarker: boolean;
    pauseOutputReadersMs?: number;
  },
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
    let outputHandled = false;
    let resumeOutputTimer: ReturnType<typeof setTimeout> | undefined;
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
      const marker = stdout.includes("Building...")
        ? "Building..."
        : "Building (React Router framework mode)...";
      if (outputHandled) return;
      const ready = opts.pauseOutputReadersMs
        ? stdout.includes("PAYLOAD_START")
        : stdout.includes(marker);
      if (ready) {
        outputHandled = true;
        if (opts.pauseOutputReadersMs) {
          child.stdout.pause();
          child.stderr.pause();
          resumeOutputTimer = setTimeout(() => {
            child.stdout.resume();
            child.stderr.resume();
          }, opts.pauseOutputReadersMs);
        }
        if (opts.closeStdoutAfterBuildingMarker) child.stdout.destroy();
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
      if (resumeOutputTimer) clearTimeout(resumeOutputTimer);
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

  it("keeps React Router failure output visible while downstream readers pause", async () => {
    const cwd = buildProject(
      `
        async function main() {
          const { once } = await import("node:events");
          async function write(stream, value) {
            if (!stream.write(value)) await once(stream, "drain");
          }
          const output = Buffer.alloc(8 * 1024 * 1024, "x");
          await write(process.stdout, "PAYLOAD_START");
          await write(process.stdout, output);
          await write(process.stderr, output);
          await write(process.stderr, "FINAL_REACT_ROUTER_DIAGNOSTIC\\n");
          process.exitCode = 3;
        }
        void main();
      `,
      { reactRouter: true },
    );

    const result = await runBuild(cwd, {
      closeStdoutAfterBuildingMarker: false,
      pauseOutputReadersMs: 500,
    });

    expect(result.stderr).toContain("FINAL_REACT_ROUTER_DIAGNOSTIC");
    expect(result.status).toBe(3);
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
