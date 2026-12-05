import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import vitestBaseConfig from "./vitest-config.js";

describe("vitest base config", () => {
  it("turns the Node webstorage global off only where the runtime knows the flag", () => {
    const flag = "--no-experimental-webstorage";
    const expected = process.allowedNodeEnvironmentFlags.has(flag)
      ? [flag]
      : [];

    expect(vitestBaseConfig.test?.execArgv).toEqual(expected);
  });

  it("keeps clearMocks disabled by default so module-import mocks stay observable", () => {
    expect(vitestBaseConfig.test?.clearMocks).toBe(false);
  });

  it("writes an app's action registry before its tests import it, and leaves projects without actions alone", () => {
    const registryPlugin = vitestBaseConfig.plugins?.find(
      (plugin) =>
        (plugin as { name?: string } | null)?.name ===
        "agent-native-test-action-registry",
    ) as { configResolved: (config: { root: string }) => void };
    expect(registryPlugin).toBeDefined();
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "vitest-registry-"));
    try {
      fs.mkdirSync(path.join(root, "actions"));
      fs.writeFileSync(
        path.join(root, "actions", "list-items.ts"),
        `import { defineAction } from "@agent-native/core";\nexport default defineAction({ run: async () => [] });\n`,
      );
      registryPlugin.configResolved({ root });
      const registry = fs.readFileSync(
        path.join(root, ".generated", "actions-registry.ts"),
        "utf8",
      );
      expect(registry).toContain("list-items");

      const bare = path.join(root, "bare");
      fs.mkdirSync(bare);
      registryPlugin.configResolved({ root: bare });
      expect(fs.existsSync(path.join(bare, ".generated"))).toBe(false);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
