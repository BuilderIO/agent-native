import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { afterEach, describe, expect, it } from "vitest";

import { getAppConfig, resetAppConfigForTests } from "../app-config/index.js";
import {
  loadAppConfigPlugin,
  resetLoadedAppConfigPluginsForTests,
  resolveAppConfigPluginFile,
} from "./load-app-config-plugin.js";

const appConfigIndex = pathToFileURL(
  path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../app-config/index.ts",
  ),
).href;
let roots: string[] = [];

function createAppWithConfigPlugin(schemaName: string): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "an-config-plugin-"));
  roots.push(root);
  fs.mkdirSync(path.join(root, "server", "plugins"), { recursive: true });
  fs.writeFileSync(
    path.join(root, "server", "plugins", "config.ts"),
    `
      import { defineAppConfig } from ${JSON.stringify(appConfigIndex)};

      export default defineAppConfig({
        database: { schema: ${JSON.stringify(schemaName)} },
      });
    `,
  );
  return root;
}

describe("loadAppConfigPlugin", () => {
  afterEach(() => {
    resetAppConfigPluginTestState();
    for (const root of roots) fs.rmSync(root, { force: true, recursive: true });
    roots = [];
  });

  function resetAppConfigPluginTestState() {
    resetLoadedAppConfigPluginsForTests();
    resetAppConfigForTests();
  }

  it("returns null and false when no config plugin exists", async () => {
    const emptyRoot = fs.mkdtempSync(path.join(os.tmpdir(), "an-config-none-"));
    roots.push(emptyRoot);
    expect(resolveAppConfigPluginFile(emptyRoot)).toBeNull();
    expect(await loadAppConfigPlugin(emptyRoot)).toBe(false);
  });

  it("discovers, runs, and memoizes server/plugins/config.ts", async () => {
    const root = createAppWithConfigPlugin("app_forms");
    expect(resolveAppConfigPluginFile(root)).toMatch(
      /server[/\\]plugins[/\\]config\.ts$/,
    );

    expect(await loadAppConfigPlugin(root)).toBe(true);
    expect(getAppConfig().database.schema).toBe("app_forms");

    // Subsequent loads for the same app path are no-ops.
    expect(await loadAppConfigPlugin(root)).toBe(false);
  });

  it("throws and does not memoize when config plugin has no callable default export", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "an-config-invalid-"));
    roots.push(root);
    fs.mkdirSync(path.join(root, "server", "plugins"), { recursive: true });
    const pluginFile = path.join(root, "server", "plugins", "config.ts");
    fs.writeFileSync(pluginFile, `export const notDefault = 1;\n`);

    await expect(loadAppConfigPlugin(root)).rejects.toThrow(
      /must default-export a callable plugin/i,
    );
    await expect(loadAppConfigPlugin(root)).rejects.toThrow(
      /must default-export a callable plugin/i,
    );
  });
});
