import { createApp, mockEvent } from "h3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const booted = vi.hoisted(() => ({
  handlerOptions: [] as Array<Record<string, any>>,
  initPromises: [] as Promise<void>[],
  a2aConfig: undefined as
    | {
        handler: (
          message: unknown,
          context: unknown,
        ) => AsyncGenerator<unknown, void>;
        executeApproval: NonNullable<
          import("../a2a/types.js").A2AConfig["executeApproval"]
        >;
      }
    | undefined,
  mcpConfig: undefined as
    | { askAgent: (message: string) => Promise<unknown> }
    | undefined,
  delegatedAdditions: [] as Array<{
    surface: string;
    names: string[];
    entries: Record<string, any>;
  }>,
  stopAfterResolve: true,
  loopRuns: [] as Array<{
    protocol: string;
    appId: unknown;
    runOptions: any;
  }>,
  promptReads: [] as Array<{ skillReadTool?: string | null }>,
  promptCompact: [] as boolean[],
  schemaBlockBuilds: [] as string[],
}));

vi.mock("./agent-chat/framework-prompts.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./agent-chat/framework-prompts.js")>();
  return {
    ...actual,
    buildSchemaBlock: async (
      ...args: Parameters<typeof actual.buildSchemaBlock>
    ) => {
      booted.schemaBlockBuilds.push(String(args[1]));
      return actual.buildSchemaBlock(...args);
    },
  };
});

vi.mock("./agent-chat/prompt-resources.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./agent-chat/prompt-resources.js")>();
  return {
    ...actual,
    loadResourcesForPrompt: async (
      ...args: Parameters<typeof actual.loadResourcesForPrompt>
    ) => {
      booted.promptReads.push(args[4] ?? {});
      booted.promptCompact.push(args[1] === true);
      return actual.loadResourcesForPrompt(...args);
    },
  };
});

// A2A and ask_app go on to run the model after resolving app actions, so stop
// them right after the merge and record which app names survived it.
vi.mock("./agent-chat/additional-actions.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./agent-chat/additional-actions.js")>();
  return {
    ...actual,
    resolveAppAdditionalActions: async (
      ...args: Parameters<typeof actual.resolveAppAdditionalActions>
    ) => {
      const added = await actual.resolveAppAdditionalActions(...args);
      if (args[1].surface === "chat" || !booted.stopAfterResolve) return added;
      booted.delegatedAdditions.push({
        surface: args[1].surface,
        names: Object.keys(added),
        entries: added,
      });
      throw new Error("app actions resolved");
    },
  };
});

vi.mock("./agent-chat/action-filters-a2a.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./agent-chat/action-filters-a2a.js")>();
  const stop = (protocol: string) => async (runOptions: any) => {
    booted.loopRuns.push({ protocol, appId: runOptions.appId, runOptions });
    throw new Error("agent loop reached");
  };
  return {
    ...actual,
    runA2AAgentLoop: stop("a2a"),
    runMCPAgentLoop: stop("mcp"),
  };
});

vi.mock("../agent/production-agent.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../agent/production-agent.js")>();
  return {
    ...actual,
    createProductionAgentHandler: (options: any) => {
      booted.handlerOptions.push(options);
      return actual.createProductionAgentHandler(options);
    },
  };
});

vi.mock("./framework-request-handler.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./framework-request-handler.js")>()),
  awaitBootstrap: () => Promise.resolve(),
  getH3App: (nitroApp: any) => nitroApp.h3App,
  markDefaultPluginProvided: vi.fn(),
  trackPluginInit: (_nitroApp: any, promise: Promise<void>) => {
    booted.initPromises.push(promise);
  },
}));

vi.mock("../a2a/server.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../a2a/server.js")>()),
  mountA2A: (_app: unknown, config: any) => {
    booted.a2aConfig = config;
  },
}));

vi.mock("../mcp/server.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../mcp/server.js")>()),
  mountMCP: (_nitroApp: unknown, config: any) => {
    booted.mcpConfig = config;
  },
}));

vi.mock("../agent/run-store.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../agent/run-store.js")>()),
  listUnclaimedBackgroundRunRows: vi.fn(async () => []),
  reapAllStaleRuns: vi.fn(async () => ({
    scanned: 0,
    reaped: 0,
    failed: 0,
    truncated: false,
  })),
}));

vi.mock("../mcp-client/index.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../mcp-client/index.js")>()),
  buildMergedConfig: vi.fn(async () => null),
  startMcpConfigRefresh: () => () => {},
}));

vi.mock("../jobs/scheduler.js", () => ({
  processRecurringJobs: vi.fn(async () => {}),
}));

vi.mock("../triggers/dispatcher.js", () => ({
  initTriggerDispatcher: vi.fn(async () => {}),
}));

vi.mock("../chat-threads/migrations.js", () => ({
  runChatThreadDataMigrations: vi.fn(async () => {}),
}));

vi.mock("./social-og-image.js", () => ({
  createAgentNativeOgImageHandler: () => () => new Response(),
}));

import { actionArgumentsHash } from "../action-arguments-identity.js";
import { approvalKeyWithArguments } from "../agent/approval-key.js";
import { SYSTEM_PROMPT_CACHE_SPLIT } from "../agent/engine/prompt-cache.js";
import {
  toolCallCacheKey,
  type ActionEntry,
} from "../agent/production-agent.js";
import { isFrameworkMcpTool } from "../mcp/framework-tools.js";
import { createAgentChatPlugin } from "./agent-chat-plugin.js";
import type { AgentChatPluginOptions } from "./agent-chat/plugin-options.js";
import { runWithRequestContext } from "./request-context.js";

function entry(description: string): ActionEntry {
  return {
    tool: {
      description,
      parameters: { type: "object", properties: {} },
    },
    run: async () => description,
  };
}

const closers: Array<() => void | Promise<void>> = [];

async function boot(
  resolveAdditionalActions: AgentChatPluginOptions["resolveAdditionalActions"],
  {
    mcpEnabled = false,
    additionalActionSurfaces,
    appId,
    codeExecution,
    resolveActionSurface,
    frameworkTools = "minimal",
    registeredActions = {},
    leanPrompt = true,
    initialToolNames,
    a2aAgentDelegation = false,
    lazyContext,
  }: Pick<
    AgentChatPluginOptions,
    | "additionalActionSurfaces"
    | "appId"
    | "codeExecution"
    | "resolveActionSurface"
    | "frameworkTools"
    | "leanPrompt"
    | "initialToolNames"
    | "a2aAgentDelegation"
    | "lazyContext"
  > & {
    mcpEnabled?: boolean;
    registeredActions?: Record<string, ActionEntry>;
  } = {},
): Promise<void> {
  const nitroApp = {
    h3App: createApp(),
    hooks: {
      hook(name: string, callback: () => void | Promise<void>) {
        if (name === "close") closers.push(callback);
      },
    },
  };
  createAgentChatPlugin({
    actions: () => ({
      "list-decks": entry("template list-decks"),
      "hidden-template-action": {
        ...entry("hidden template action"),
        agentTool: false,
      },
      "mcp-only-template-action": {
        ...entry("MCP-only template action"),
        agentTool: false,
        mcpTool: true,
      },
      ...registeredActions,
    }),
    a2aAgentDelegation,
    lazyContext,
    frameworkTools,
    leanPrompt,
    initialToolNames,
    mcp: { enabled: mcpEnabled },
    resolveAdditionalActions,
    additionalActionSurfaces,
    ...(appId ? { appId } : {}),
    ...(codeExecution ? { codeExecution } : {}),
    ...(resolveActionSurface ? { resolveActionSurface } : {}),
  })(nitroApp);
  await booted.initPromises.at(-1);
}

describe("resolveAdditionalActions through the agent chat plugin", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "development");
    booted.handlerOptions.length = 0;
    booted.a2aConfig = undefined;
    booted.mcpConfig = undefined;
    booted.delegatedAdditions.length = 0;
    booted.stopAfterResolve = true;
    booted.loopRuns.length = 0;
  });

  afterEach(async () => {
    await Promise.all(closers.splice(0).map((close) => close()));
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it.each(["production", "development"])(
    "registers first-party open_app in the %s interactive chat action catalog",
    async (environment) => {
      vi.stubEnv("NODE_ENV", environment);
      await boot(undefined, { appId: "chat", frameworkTools: {} });
      const handlers = booted.handlerOptions.filter(
        (options) => options.resolveAdditionalActions,
      );
      expect(handlers.length).toBeGreaterThan(0);
      for (const handler of handlers) {
        expect(handler.actions.open_app).toBeDefined();
        expect(handler.initialToolNames).toContain("open_app");
      }
    },
  );

  it.each(["production", "development"])(
    "keeps an app-owned open_app action instead of the shared builtin in %s",
    async (environment) => {
      vi.stubEnv("NODE_ENV", environment);
      const appAction = entry("App-owned open app");
      await boot(undefined, {
        appId: "chat",
        frameworkTools: {},
        registeredActions: { open_app: appAction },
      });
      const handlers = booted.handlerOptions.filter(
        (options) => options.resolveAdditionalActions,
      );
      expect(handlers.length).toBeGreaterThan(0);
      for (const handler of handlers) {
        expect(handler.actions.open_app).toBe(appAction);
      }
    },
  );

  it("adds the app's chat actions in production and dev without replacing registered names", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const event = { path: "/_agent-native/agent-chat" };
    const appResolver = vi.fn(async () => ({
      "list-decks": entry("app list-decks"),
      "user-registered-tool": entry("user tool"),
    }));
    await boot(appResolver);

    const chatHandlers = booted.handlerOptions.filter(
      (options) => options.resolveAdditionalActions,
    );
    expect(chatHandlers).toHaveLength(2);
    for (const options of chatHandlers) {
      const added: Record<string, ActionEntry> =
        await options.resolveAdditionalActions({
          event,
          ownerEmail: "alice@example.com",
          orgId: "acme",
        });
      expect(added["user-registered-tool"]?.tool.description).toBe("user tool");
      expect(added["list-decks"]).toBeUndefined();
    }
    expect(appResolver).toHaveBeenCalledTimes(2);
    expect(appResolver).toHaveBeenCalledWith({
      surface: "chat",
      event,
      ownerEmail: "alice@example.com",
      orgId: "acme",
    });
  });

  it("ignores framework names that lean mode leaves out of the chat registry", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await boot(async () => ({
      "agent-teams": entry("app agent-teams"),
      "user-registered-tool": entry("user tool"),
    }));

    const chatHandlers = booted.handlerOptions.filter(
      (options) => options.resolveAdditionalActions,
    );
    expect(chatHandlers).toHaveLength(2);
    for (const options of chatHandlers) {
      expect(options.actions["agent-teams"]).toBeUndefined();
      const added: Record<string, ActionEntry> =
        await options.resolveAdditionalActions({
          event: { path: "/_agent-native/agent-chat" },
          ownerEmail: "alice@example.com",
          orgId: "acme",
        });
      expect(added["user-registered-tool"]?.tool.description).toBe("user tool");
      expect(added["agent-teams"]).toBeUndefined();
    }
  });

  it("asks the app for A2A actions with the delegated caller's identity", async () => {
    const seen: unknown[] = [];
    await boot(
      async (details) => {
        seen.push(details);
        throw new Error("app resolver reached");
      },
      { additionalActionSurfaces: ["a2a"] },
    );

    const event = mockEvent(
      new Request("http://localhost/_agent-native/a2a", { method: "POST" }),
    );
    const failure = await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "acme" },
      () =>
        booted
          .a2aConfig!.handler(
            { role: "user", parts: [{ type: "text", text: "list my decks" }] },
            {
              taskId: "task-additional-actions",
              metadata: {},
              event,
              writeArtifact: () => "",
            },
          )
          .next()
          .then(
            () => null,
            (error: Error) => error,
          ),
    );

    expect(failure?.message).toBe("app resolver reached");
    expect(seen).toEqual([
      {
        surface: "a2a",
        event,
        ownerEmail: "alice@example.com",
        orgId: "acme",
      },
    ]);
  });

  it("asks the app for ask_app actions without an H3 event", async () => {
    const seen: unknown[] = [];
    await boot(
      async (details) => {
        seen.push(details);
        throw new Error("app resolver reached");
      },
      { mcpEnabled: true, additionalActionSurfaces: ["mcp"] },
    );

    const failure = await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "acme" },
      () =>
        booted.mcpConfig!.askAgent("list my decks").then(
          () => null,
          (error: Error) => error,
        ),
    );

    expect(failure?.message).toBe("app resolver reached");
    expect(seen).toEqual([
      {
        surface: "mcp",
        event: undefined,
        ownerEmail: "alice@example.com",
        orgId: "acme",
      },
    ]);
  });

  it("ignores framework names that the A2A and ask_app registries leave out", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await boot(
      async () => ({
        "agent-teams": entry("app agent-teams"),
        "user-registered-tool": entry("user tool"),
      }),
      { mcpEnabled: true, additionalActionSurfaces: ["a2a", "mcp"] },
    );

    const failures = await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "acme" },
      async () => [
        await booted
          .a2aConfig!.handler(
            { role: "user", parts: [{ type: "text", text: "list my decks" }] },
            {
              taskId: "task-delegated-reserved-names",
              metadata: {},
              event: mockEvent(
                new Request("http://localhost/_agent-native/a2a", {
                  method: "POST",
                }),
              ),
              writeArtifact: () => "",
            },
          )
          .next()
          .then(
            () => null,
            (error: Error) => error.message,
          ),
        await booted.mcpConfig!.askAgent("list my decks").then(
          () => null,
          (error: Error) => error.message,
        ),
      ],
    );

    expect(failures).toEqual(["app actions resolved", "app actions resolved"]);
    expect(delegatedNames()).toEqual([
      { surface: "a2a", names: ["user-registered-tool"] },
      { surface: "mcp", names: ["user-registered-tool"] },
    ]);
  });

  it("reserves trusted coding tools that request-scoped surfaces drop from chat", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await boot(
      async () => ({
        bash: entry("app bash"),
        "user-registered-tool": entry("user tool"),
      }),
      {
        codeExecution: { production: "trusted" },
        resolveActionSurface: async () => ({ mode: "default" }),
      },
    );

    const chatHandlers = booted.handlerOptions.filter(
      (options) => options.resolveAdditionalActions,
    );
    expect(chatHandlers.length).toBeGreaterThan(0);
    for (const options of chatHandlers) {
      expect(options.actions.bash).toBeUndefined();
      const added: Record<string, ActionEntry> =
        await options.resolveAdditionalActions({
          event: { path: "/_agent-native/agent-chat" },
          ownerEmail: "alice@example.com",
          orgId: "acme",
        });
      expect(added["user-registered-tool"]?.tool.description).toBe("user tool");
      expect(added.bash).toBeUndefined();
    }
  });

  it("reserves template actions hidden from the agent on every surface", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await boot(
      async () => ({
        "hidden-template-action": entry("app hidden"),
        "mcp-only-template-action": entry("app MCP-only"),
        "user-registered-tool": entry("user tool"),
      }),
      { mcpEnabled: true, additionalActionSurfaces: ["a2a", "mcp"] },
    );

    const chatHandlers = booted.handlerOptions.filter(
      (options) => options.resolveAdditionalActions,
    );
    expect(chatHandlers).toHaveLength(2);
    for (const options of chatHandlers) {
      const added: Record<string, ActionEntry> =
        await options.resolveAdditionalActions({
          event: { path: "/_agent-native/agent-chat" },
          ownerEmail: "alice@example.com",
          orgId: "acme",
        });
      expect(Object.keys(added)).toEqual(["user-registered-tool"]);
    }
    await runDelegated("alice@example.com", "task-hidden-template-names");
    expect(delegatedNames()).toEqual([
      { surface: "a2a", names: ["user-registered-tool"] },
      { surface: "mcp", names: ["user-registered-tool"] },
    ]);
  });

  it("keeps app actions off A2A and ask_app until the app opts in", async () => {
    const resolver = vi.fn(async () => ({
      "user-registered-tool": entry("user tool"),
    }));
    await boot(resolver, { mcpEnabled: true });

    await runDelegated("alice@example.com", "task-not-opted-in");

    expect(resolver).not.toHaveBeenCalled();
    expect(delegatedNames()).toEqual([
      { surface: "a2a", names: [] },
      { surface: "mcp", names: [] },
    ]);
  });

  it("gives each delegated caller only their own entries, resolved once per run", async () => {
    const resolver = vi.fn(async ({ ownerEmail }: { ownerEmail: string }) => ({
      [`tool-for-${ownerEmail.split("@")[0]}`]: entry(`${ownerEmail} tool`),
    }));
    await boot(resolver, {
      mcpEnabled: true,
      additionalActionSurfaces: ["a2a", "mcp"],
    });

    await Promise.all([
      runDelegated("alice@example.com", "task-alice"),
      runDelegated("bob@example.com", "task-bob"),
    ]);

    // Two callers on two surfaces: four runs, one resolution each.
    expect(resolver).toHaveBeenCalledTimes(4);
    const names = delegatedNames();
    expect(names).toHaveLength(4);
    expect(names).toEqual(
      expect.arrayContaining([
        { surface: "a2a", names: ["tool-for-alice"] },
        { surface: "mcp", names: ["tool-for-alice"] },
        { surface: "a2a", names: ["tool-for-bob"] },
        { surface: "mcp", names: ["tool-for-bob"] },
      ]),
    );

    const aliceTool = booted.delegatedAdditions.find(({ names }) =>
      names.includes("tool-for-alice"),
    )!.entries["tool-for-alice"];
    await expect(
      runWithRequestContext(
        { userEmail: "bob@example.com", orgId: "acme" },
        () => aliceTool.run({}),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      runWithRequestContext(
        { userEmail: "alice@example.com", orgId: "acme" },
        () => aliceTool.run({}),
      ),
    ).resolves.toBe("alice@example.com tool");
  });
});

describe("delegated loops", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "development");
    booted.stopAfterResolve = false;
    booted.loopRuns.length = 0;
    booted.promptReads.length = 0;
    booted.promptCompact.length = 0;
    booted.schemaBlockBuilds.length = 0;
  });

  afterEach(async () => {
    await Promise.all(closers.splice(0).map((close) => close()));
    booted.stopAfterResolve = true;
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("run A2A and ask_app with the app's identity so access policies can resolve", async () => {
    await boot(async () => ({ "user-registered-tool": entry("user tool") }), {
      mcpEnabled: true,
      additionalActionSurfaces: ["a2a", "mcp"],
      appId: "slides",
    });

    await runDelegated("alice@example.com", "task-app-identity");

    expect(booted.loopRuns).toMatchObject([
      { protocol: "a2a", appId: "slides" },
      { protocol: "mcp", appId: "slides" },
    ]);
  });

  it.each([
    { lazyContext: undefined, compact: true },
    { lazyContext: true, compact: true },
    { lazyContext: false, compact: false },
  ])(
    "loads delegated resources compactly unless lazyContext is false, never with a schema (lazyContext: $lazyContext)",
    async ({ lazyContext, compact }) => {
      await boot(undefined, {
        mcpEnabled: true,
        leanPrompt: true,
        lazyContext,
      });

      await runDelegated("alice@example.com", `lean-delegated-${lazyContext}`);

      expect(booted.promptCompact).toEqual([compact, compact]);
      expect(booted.schemaBlockBuilds).toEqual([]);
      expect(booted.loopRuns.map(({ protocol }) => protocol)).toEqual([
        "a2a",
        "mcp",
      ]);
      for (const { runOptions } of booted.loopRuns) {
        expect(runOptions.systemPrompt).not.toContain(
          "## Data scoping (enforced at the SQL layer)",
        );
      }
    },
  );

  describe.each(["development", "production"])("%s registry", (environment) => {
    it.each([true, false])(
      "preserves an app docs-search collision and eagerly loads skills (lazy: %s)",
      async (lazyContext) => {
        vi.stubEnv("NODE_ENV", environment);
        const appReader = entry("Scoped app data reader");
        const resolver = vi.fn(
          async ({ ownerEmail }: { ownerEmail: string }) => ({
            "user-registered-tool": entry(`${ownerEmail} tool`),
          }),
        );
        await boot(resolver, {
          mcpEnabled: true,
          additionalActionSurfaces: ["a2a", "mcp"],
          frameworkTools: { preset: "minimal", docs: true },
          registeredActions: { "docs-search": appReader },
          lazyContext,
        });

        await runDelegated(
          "alice@example.com",
          `docs-collision-${environment}-${lazyContext}`,
        );

        expect(resolver).toHaveBeenCalledTimes(2);
        expect(booted.loopRuns.map(({ protocol }) => protocol)).toEqual([
          "a2a",
          "mcp",
        ]);
        for (const { runOptions } of booted.loopRuns) {
          expect(runOptions.actions["docs-search"]).toBe(appReader);
          await expect(runOptions.actions["docs-search"].run({})).resolves.toBe(
            "Scoped app data reader",
          );
          expect(runOptions.actions["user-registered-tool"]).toBeDefined();
        }
        expect(booted.promptReads).toEqual([
          expect.objectContaining({ skillReadTool: null }),
          expect.objectContaining({ skillReadTool: null }),
        ]);
      },
    );

    it("keeps template actions native with a native-action prompt on both delegated protocols", async () => {
      vi.stubEnv("NODE_ENV", environment);
      await boot(undefined, {
        mcpEnabled: true,
        leanPrompt: false,
        registeredActions: {
          "list-decks": {
            ...entry("template list-decks"),
            chatUI: { renderer: "core.data-widget" },
          },
        },
      });

      await runDelegated("alice@example.com", `native-template-${environment}`);

      expect(booted.loopRuns.map(({ protocol }) => protocol)).toEqual([
        "a2a",
        "mcp",
      ]);
      for (const { runOptions } of booted.loopRuns) {
        expect(runOptions.actions["list-decks"].tool.description).toBe(
          "template list-decks",
        );
        expect(
          runOptions.tools.map((tool: { name: string }) => tool.name),
        ).toContain("list-decks");
        expect(runOptions.systemPrompt).toContain(
          "- `list-decks` — Native chat widget: `core.data-widget`.",
        );
        expect(runOptions.systemPrompt).not.toContain("pnpm action list-decks");
        expect(runOptions.systemPrompt).not.toContain(
          "Template-specific actions are invoked via bash, NOT as direct tools.",
        );
      }
    });

    it.each([true, false])(
      "projects framework guidance onto the delegated registry while retaining the static reader (lazy: %s)",
      async (lazyContext) => {
        vi.stubEnv("NODE_ENV", environment);
        await boot(undefined, {
          mcpEnabled: true,
          leanPrompt: false,
          a2aAgentDelegation: true,
          lazyContext,
          frameworkTools: {
            preset: "minimal",
            docs: true,
            resources: true,
            workspaceApps: true,
          },
        });
        await runDelegated(
          "alice@example.com",
          `prompt-projection-${environment}-${lazyContext}`,
        );
        expect(booted.loopRuns.map(({ protocol }) => protocol)).toEqual([
          "a2a",
          "mcp",
        ]);
        for (const { runOptions } of booted.loopRuns) {
          expect(runOptions.actions["docs-search"]?.readOnly).toBe(true);
          for (const name of [
            "resources",
            "source-search",
            "framework-search",
            "call-agent",
            "describe-workspace-apps",
            "manage-jobs",
            "run-code",
            "db-query",
          ]) {
            expect(runOptions.actions[name], name).toBeUndefined();
          }
          const frameworkPrompt = runOptions.systemPrompt.split(
            SYSTEM_PROMPT_CACHE_SPLIT,
          )[0];
          for (const name of [
            "call-agent",
            "connect-builder",
            "get-framework-context",
            "render-data-widget",
            "save-memory",
            "refresh-screen",
            "set-search-params",
            "spawn",
            "manage-jobs",
            "run-code",
            "db-query",
          ]) {
            expect(frameworkPrompt, name).not.toContain(`\`${name}\``);
          }
          expect(runOptions.systemPrompt).not.toContain("<available-apps>");
          expect(runOptions.systemPrompt).not.toContain("<context-note>");
        }
      },
    );

    it("keeps framework automation tools on the A2A delegated first request", async () => {
      vi.stubEnv("NODE_ENV", environment);
      await boot(undefined, {
        mcpEnabled: true,
        frameworkTools: { preset: "minimal", automation: true },
        initialToolNames: ["manage-automations"],
      });

      await runDelegated(
        "alice@example.com",
        `automation-first-${environment}`,
      );

      expect(booted.loopRuns.map(({ protocol }) => protocol)).toEqual([
        "a2a",
        "mcp",
      ]);
      const a2aRun = booted.loopRuns.find(({ protocol }) => protocol === "a2a");
      expect(a2aRun).toBeDefined();
      const { runOptions } = a2aRun!;
      expect(runOptions.actions["manage-automations"]).toBeDefined();
      expect(
        runOptions.tools.map((tool: { name: string }) => tool.name),
      ).toContain("manage-automations");
      expect(
        runOptions.availableTools.map((tool: { name: string }) => tool.name),
      ).toContain("manage-automations");
    });

    it.each([true, false])(
      "replays approved app collisions (%s) without running framework-only twins",
      async (appOwned) => {
        vi.stubEnv("NODE_ENV", environment);
        const run = vi.fn(async () => "approved app action ran");
        const appAction: ActionEntry = {
          ...entry("App-owned search parameters"),
          needsApproval: true,
          run,
        };
        await boot(undefined, {
          frameworkTools: { preset: "minimal", workspaceUserGroups: true },
          registeredActions: appOwned ? { "set-search-params": appAction } : {},
        });

        const names = appOwned
          ? ["set-search-params"]
          : [
              "set-search-params",
              "list-workspace-user-groups",
              "upsert-workspace-user-group",
            ];
        for (const name of names) {
          const input = {};
          const result = await runWithRequestContext(
            { userEmail: "alice@example.com", orgId: "acme" },
            () =>
              booted.a2aConfig!.executeApproval(
                {
                  id: `approval-${environment}-${name}`,
                  taskId: `task-replay-${environment}-${name}`,
                  ownerEmail: "alice@example.com",
                  orgId: "acme",
                  tool: name,
                  input,
                  approvalKey: approvalKeyWithArguments(
                    toolCallCacheKey(name, input),
                    actionArgumentsHash(input),
                  ),
                  callId: `call-${name}`,
                },
                {
                  signal: new AbortController().signal,
                  threadId: `a2a-task:replay-${environment}-${name}`,
                  turnId: `task-replay-${environment}-${name}`,
                },
              ),
          );
          expect(result.status, JSON.stringify(result)).toBe(
            appOwned ? "completed" : "failed",
          );
          if (appOwned) {
            expect(result.output).toBe("approved app action ran");
          } else {
            expect(result.output).toBe(`Unknown or unavailable tool: ${name}`);
          }
        }
        expect(run).toHaveBeenCalledTimes(appOwned ? 1 : 0);
      },
    );

    it.each([true, false])(
      "preserves registered app collisions (%s) without exposing framework-only twins",
      async (appOwned) => {
        vi.stubEnv("NODE_ENV", environment);
        const names = [
          "set-search-params",
          "list-workspace-user-groups",
          "upsert-workspace-user-group",
        ];
        const appActions = Object.fromEntries(
          names.map((name) => [name, entry(`app ${name}`)]),
        );
        await boot(undefined, {
          mcpEnabled: true,
          frameworkTools: { preset: "minimal", workspaceUserGroups: true },
          registeredActions: appOwned ? appActions : {},
        });

        if (!appOwned) {
          for (const name of names) {
            const frameworkEntry = booted.handlerOptions
              .map((options) => options.actions[name])
              .find(Boolean);
            expect(frameworkEntry, name).toBeDefined();
            expect(isFrameworkMcpTool(frameworkEntry)).toBe(true);
          }
        }

        await runDelegated(
          "alice@example.com",
          `task-collision-${environment}-${appOwned}`,
        );

        expect(booted.loopRuns.map(({ protocol }) => protocol)).toEqual([
          "a2a",
          "mcp",
        ]);
        for (const { protocol, runOptions } of booted.loopRuns) {
          for (const name of names) {
            expect(runOptions.actions[name], `${protocol}: ${name}`).toBe(
              appOwned ? appActions[name] : undefined,
            );
            expect(
              runOptions.availableTools.some(
                (tool: { name: string }) => tool.name === name,
              ),
              `${protocol}: available ${name}`,
            ).toBe(appOwned);
          }
          const search = await runWithRequestContext(
            { userEmail: "alice@example.com", orgId: "acme" },
            () => runOptions.actions["tool-search"].run({ names }),
          );
          expect(
            search.results
              .map((result: { name: string }) => result.name)
              .sort(),
            `${protocol}: tool-search`,
          ).toEqual(appOwned ? [...names].sort() : []);
          if (appOwned) {
            expect(
              search.results.every(
                (result: { callable: boolean }) => result.callable,
              ),
            ).toBe(true);
          }
        }
      },
    );
  });
});

function delegatedNames(): Array<{ surface: string; names: string[] }> {
  return booted.delegatedAdditions.map(({ surface, names }) => ({
    surface,
    names,
  }));
}

async function runDelegated(userEmail: string, taskId: string): Promise<void> {
  await runWithRequestContext({ userEmail, orgId: "acme" }, async () => {
    await booted
      .a2aConfig!.handler(
        { role: "user", parts: [{ type: "text", text: "list my decks" }] },
        {
          taskId,
          metadata: {},
          event: mockEvent(
            new Request("http://localhost/_agent-native/a2a", {
              method: "POST",
            }),
          ),
          writeArtifact: () => "",
        },
      )
      .next()
      .catch(() => null);
    await booted.mcpConfig!.askAgent("list my decks").catch(() => null);
  });
}
