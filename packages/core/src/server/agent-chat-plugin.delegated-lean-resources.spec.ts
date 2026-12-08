import { createApp, mockEvent } from "h3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const booted = vi.hoisted(() => ({
  initPromises: [] as Promise<void>[],
  a2aConfig: undefined as
    | {
        handler: (
          message: unknown,
          context: unknown,
        ) => AsyncGenerator<unknown, void>;
      }
    | undefined,
  mcpConfig: undefined as
    | { askAgent: (message: string) => Promise<unknown> }
    | undefined,
  loopRuns: [] as Array<{ protocol: string; runOptions: any }>,
  promptCompact: [] as boolean[],
  schemaBlockBuilds: [] as unknown[][],
}));

vi.mock("./agent-chat/framework-prompts.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./agent-chat/framework-prompts.js")>();
  return {
    ...actual,
    buildSchemaBlock: async (
      ...args: Parameters<typeof actual.buildSchemaBlock>
    ) => {
      booted.schemaBlockBuilds.push(args);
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
      booted.promptCompact.push(args[1] === true);
      return actual.loadResourcesForPrompt(...args);
    },
  };
});

// Stop each delegated run once its system prompt is assembled.
vi.mock("./agent-chat/action-filters-a2a.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./agent-chat/action-filters-a2a.js")>();
  const stop = (protocol: string) => async (runOptions: any) => {
    booted.loopRuns.push({ protocol, runOptions });
    throw new Error("agent loop reached");
  };
  return {
    ...actual,
    runA2AAgentLoop: stop("a2a"),
    runMCPAgentLoop: stop("mcp"),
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

import { createAgentChatPlugin } from "./agent-chat-plugin.js";
import { runWithRequestContext } from "./request-context.js";

const closers: Array<() => void | Promise<void>> = [];

async function boot(lazyContext: boolean | undefined): Promise<void> {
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
      "list-decks": {
        tool: {
          description: "template list-decks",
          parameters: { type: "object", properties: {} },
        },
        run: async () => "ok",
      },
    }),
    frameworkTools: "minimal",
    leanPrompt: true,
    lazyContext,
    mcp: { enabled: true },
  })(nitroApp);
  await booted.initPromises.at(-1);
}

async function runDelegated(taskId: string): Promise<void> {
  await runWithRequestContext(
    { userEmail: "alice@example.com", orgId: "acme" },
    async () => {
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
    },
  );
}

describe("lean delegated A2A and ask_app resources", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "development");
    booted.a2aConfig = undefined;
    booted.mcpConfig = undefined;
    booted.loopRuns.length = 0;
    booted.promptCompact.length = 0;
    booted.schemaBlockBuilds.length = 0;
  });

  afterEach(async () => {
    await Promise.all(closers.splice(0).map((close) => close()));
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it.each([
    { lazyContext: undefined, compact: true },
    { lazyContext: true, compact: true },
    { lazyContext: false, compact: false },
  ])(
    "loads resources compactly unless lazyContext is false, never with a schema (lazyContext: $lazyContext)",
    async ({ lazyContext, compact }) => {
      await boot(lazyContext);

      await runDelegated(`lean-delegated-${lazyContext}`);

      expect(booted.loopRuns.map(({ protocol }) => protocol)).toEqual([
        "a2a",
        "mcp",
      ]);
      expect(booted.promptCompact).toEqual([compact, compact]);
      expect(booted.schemaBlockBuilds).toEqual([]);
      for (const { runOptions } of booted.loopRuns) {
        expect(runOptions.systemPrompt).not.toContain(
          "## Data scoping (enforced at the SQL layer)",
        );
      }
    },
  );
});
