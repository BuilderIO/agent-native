import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import type { ActionEntry } from "@agent-native/core/agent";
import {
  defineAppConfig,
  resetAppConfigForTests,
} from "@agent-native/core/app-config";
import { afterEach, describe, expect, it, vi } from "vitest";

import { dispatchActions } from "../../actions/index.js";

const require = createRequire(import.meta.url);
const coreActionUrl = pathToFileURL(
  require.resolve("@agent-native/core/action"),
).href;

type CapturedOptions = {
  actions: () =>
    | Record<string, ActionEntry>
    | Promise<Record<string, ActionEntry>>;
};

const captured = vi.hoisted(() => ({
  options: undefined as CapturedOptions | undefined,
}));

vi.mock("@agent-native/core/server", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createAgentChatPlugin: (options: CapturedOptions) => {
    captured.options = options;
    return () => {};
  },
}));

const tempDirs: string[] = [];
const originalCwd = process.cwd();

function makeTempApp(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dispatch-local-actions-"));
  tempDirs.push(dir);
  for (const [relPath, content] of Object.entries(files)) {
    const fullPath = path.join(dir, relPath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, "utf8");
  }
  return dir;
}

async function resolvePluginActions(): Promise<Record<string, ActionEntry>> {
  await import("./agent-chat.js");
  const options = captured.options;
  if (!options) throw new Error("Dispatch plugin was not registered");
  return await options.actions();
}

describe("dispatchAgentChatPlugin local action overrides", () => {
  afterEach(() => {
    process.chdir(originalCwd);
    resetAppConfigForTests();
    for (const dir of tempDirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("lets a same-named local action in actions/ override a package action", async () => {
    const appDir = makeTempApp({
      "actions/view-screen.js": `
        import { defineAction } from ${JSON.stringify(coreActionUrl)};
        export default defineAction({
          description: "Local overridden view-screen",
          authorize: () => false,
          run: async () => "local-view-screen-result",
        });
      `,
      "actions/custom-local-action.js": `
        export default {
          tool: {
            description: "App-only local action",
            parameters: { type: "object", properties: {} },
          },
          run: async () => "custom-local-result",
        };
      `,
    });
    process.chdir(appDir);

    const actions = await resolvePluginActions();

    expect(actions["view-screen"].tool.description).toBe(
      "Local overridden view-screen",
    );
    await expect(actions["view-screen"].run({})).rejects.toThrow(
      /not authorized/i,
    );
    expect(actions["custom-local-action"]?.tool.description).toBe(
      "App-only local action",
    );
    expect(actions["navigate"]).toBe(dispatchActions["navigate"]);
  });

  it("preserves directAppActions additions and ask_app hint when only another action is overridden", async () => {
    defineAppConfig({ dispatch: { directAppActions: true } });
    const appDir = makeTempApp({
      "actions/view-screen.js": `
        export default {
          tool: {
            description: "Local overridden view-screen",
            parameters: { type: "object", properties: {} },
          },
          run: async () => "local-view-screen-result",
        };
      `,
    });
    process.chdir(appDir);

    const actions = await resolvePluginActions();

    expect(actions["view-screen"].tool.description).toBe(
      "Local overridden view-screen",
    );
    expect(actions["call_app_action"]).toBeDefined();
    expect(actions["list_app_actions"]).toBeDefined();
    expect(actions["read_view"]).toBeDefined();
    expect(actions["ask_app"].tool.description).toContain(
      "list_app_actions and call_app_action",
    );
  });

  it("lets a local ask_app override win even when directAppActions is enabled", async () => {
    defineAppConfig({ dispatch: { directAppActions: true } });
    const appDir = makeTempApp({
      "actions/ask_app.js": `
        export default {
          tool: {
            description: "Local overridden ask_app",
            parameters: { type: "object", properties: {} },
          },
          run: async () => "local-ask-app-result",
        };
      `,
    });
    process.chdir(appDir);

    const actions = await resolvePluginActions();

    expect(actions["ask_app"].tool.description).toBe(
      "Local overridden ask_app",
    );
    expect(await actions["ask_app"].run({})).toBe("local-ask-app-result");
  });

  it("falls back cleanly to package actions when the app has no actions directory", async () => {
    const appDir = makeTempApp({});
    process.chdir(appDir);

    const actions = await resolvePluginActions();

    expect(actions["view-screen"]).toBe(dispatchActions["view-screen"]);
    expect(actions["call_app_action"]).toBeUndefined();
  });
});
