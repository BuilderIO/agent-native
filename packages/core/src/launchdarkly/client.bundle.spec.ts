import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { build } from "esbuild";
import { afterEach, describe, expect, it } from "vitest";

const entry = fileURLToPath(new URL("./client.ts", import.meta.url));
const appConfigStub = `export const getAppConfig = () => ({ launchDarkly: { sdkKey: "sdk-key" } });`;
const sdkStub = `export function init(sdkKey) {
  return {
    sdkKey,
    stub: true,
    waitForInitialization: async () => {},
    close: async () => {},
  };
}`;

let outDir: string | undefined;

afterEach(() => {
  if (outDir) fs.rmSync(outDir, { recursive: true, force: true });
  outDir = undefined;
});

describe("launchdarkly client server bundle", () => {
  it("bundles a statically imported SDK into the server output", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "launchdarkly-bundle-"));
    outDir = dir;
    const sdkFile = path.join(dir, "sdk-stub.js");
    fs.writeFileSync(sdkFile, sdkStub);
    const appConfigFile = path.join(dir, "app-config-stub.js");
    fs.writeFileSync(appConfigFile, appConfigStub);

    await build({
      entryPoints: [entry],
      outfile: path.join(dir, "client.mjs"),
      bundle: true,
      platform: "node",
      format: "esm",
      logLevel: "silent",
      plugins: [
        {
          name: "stubs",
          setup(b) {
            b.onResolve({ filter: /app-config\/index\.js$/ }, () => ({
              path: appConfigFile,
            }));
            b.onResolve({ filter: /^@launchdarkly\/node-server-sdk$/ }, () => ({
              path: sdkFile,
            }));
          },
        },
      ],
    });

    // Plain node, not vite-node, so only what the bundler packaged can resolve:
    // the tmp dir has no node_modules above it, like a deployed server function.
    const runner = path.join(dir, "run.mjs");
    fs.writeFileSync(
      runner,
      `import { getLaunchDarklyClient } from "./client.mjs";
const client = await getLaunchDarklyClient();
console.log(JSON.stringify({ sdkKey: client.sdkKey, stub: client.stub }));
process.exit(0);`,
    );
    const result = spawnSync(process.execPath, [runner], {
      cwd: dir,
      encoding: "utf8",
    });
    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual({
      sdkKey: "sdk-key",
      stub: true,
    });
  });
});
