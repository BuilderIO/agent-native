import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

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
const dispatchTemplateDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../../templates/dispatch",
);

type CapturedOptions = {
  actions: () =>
    | Record<string, ActionEntry>
    | Promise<Record<string, ActionEntry>>;
};

const captured = vi.hoisted(() => ({
  options: undefined as CapturedOptions | undefined,
  autoDiscoverOverride: undefined as
    | ((from: string) => Promise<Record<string, ActionEntry>>)
    | undefined,
}));

vi.mock("@agent-native/core/server", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  const realAutoDiscover = actual.autoDiscoverActions as (
    from: string,
  ) => Promise<Record<string, ActionEntry>>;
  return {
    ...actual,
    autoDiscoverActions: (from: string) =>
      captured.autoDiscoverOverride
        ? captured.autoDiscoverOverride(from)
        : realAutoDiscover(from),
    createAgentChatPlugin: (options: CapturedOptions) => {
      captured.options = options;
      return () => {};
    },
  };
});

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

async function resolvePluginActions(
  options?: Parameters<
    typeof import("./agent-chat.js").createDispatchAgentChatPlugin
  >[0],
): Promise<Record<string, ActionEntry>> {
  const mod = await import("./agent-chat.js");
  if (options !== undefined) {
    mod.createDispatchAgentChatPlugin(options);
  } else {
    mod.createDispatchAgentChatPlugin();
  }
  const capturedOptions = captured.options;
  if (!capturedOptions) throw new Error("Dispatch plugin was not registered");
  return await capturedOptions.actions();
}

describe("dispatchAgentChatPlugin local action overrides", () => {
  afterEach(() => {
    captured.autoDiscoverOverride = undefined;
    process.chdir(originalCwd);
    resetAppConfigForTests();
    for (const dir of tempDirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("lets a same-named local action override a package action without exposing template-only actions", async () => {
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
    expect(actions["custom-local-action"]).toBeUndefined();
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

  it("falls back only on filesystem-unavailable errors and rethrows unexpected discovery failures", async () => {
    captured.autoDiscoverOverride = async () => {
      const err = new Error("Cannot find module 'node:fs'") as Error & {
        code?: string;
      };
      err.code = "ERR_MODULE_NOT_FOUND";
      throw err;
    };

    const fallbackActions = await resolvePluginActions();
    expect(fallbackActions["view-screen"]).toBe(dispatchActions["view-screen"]);

    captured.autoDiscoverOverride = async () => {
      throw new Error("unexpected discovery crash");
    };

    await expect(resolvePluginActions()).rejects.toThrow(
      "unexpected discovery crash",
    );
  });

  it("keeps templates/dispatch overrides aligned with package contracts and custom providers", async () => {
    process.chdir(dispatchTemplateDir);

    const actions = await resolvePluginActions();

    expect(actions["apply-workspace-connection-setup"]).toBeUndefined();
    expect(actions["upsert-workspace-user-group"]).toBeUndefined();

    const requestProps = actions["provider-api-request"].tool.parameters
      ?.properties as
      | Record<string, { type?: string; enum?: unknown[] } | undefined>
      | undefined;
    expect(requestProps?.provider?.type).toBe("string");
    expect(requestProps?.provider?.enum).toBeUndefined();
    expect(actions["provider-api-request"].toolCallable).not.toBe(false);

    const catalogProps = actions["provider-api-catalog"].tool.parameters
      ?.properties as
      | Record<string, { type?: string; enum?: unknown[] } | undefined>
      | undefined;
    expect(catalogProps?.provider?.enum).toBeUndefined();

    const docsProps = actions["provider-api-docs"].tool.parameters
      ?.properties as
      | Record<string, { type?: string; enum?: unknown[] } | undefined>
      | undefined;
    expect(docsProps?.provider?.type).toBe("string");
    expect(docsProps?.provider?.enum).toBeUndefined();

    expect(actions["view-screen"].readOnly).toBe(true);
    expect(actions["view-screen"].mcpTool).toBe(true);
  });

  it("lets apps pass replacement actions directly without filesystem discovery", async () => {
    const emptyDir = makeTempApp({});
    process.chdir(emptyDir);
    captured.autoDiscoverOverride = async () => {
      throw new Error(
        "filesystem discovery should not run when actions are passed",
      );
    };

    const customViewScreen: ActionEntry = {
      tool: {
        description: "Directly supplied view-screen override",
        parameters: { type: "object", properties: {} },
      },
      run: async () => "direct-override-result",
    };
    const unknownAction: ActionEntry = {
      tool: {
        description: "Unknown action that must be ignored",
        parameters: { type: "object", properties: {} },
      },
      run: async () => "unknown",
    };

    const actions = await resolvePluginActions({
      actions: {
        "view-screen": customViewScreen,
        "non-dispatch-action": unknownAction,
      },
    });

    expect(actions["view-screen"]).toBe(customViewScreen);
    expect(actions["non-dispatch-action"]).toBeUndefined();
    expect(actions["navigate"]).toBe(dispatchActions["navigate"]);

    const asyncActions = await resolvePluginActions({
      actions: async () => ({
        "view-screen": customViewScreen,
        "non-dispatch-action": unknownAction,
      }),
    });
    expect(asyncActions["view-screen"]).toBe(customViewScreen);
    expect(asyncActions["non-dispatch-action"]).toBeUndefined();
  });
});
