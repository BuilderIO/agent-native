import { randomUUID } from "node:crypto";

import { createApp, defineEventHandler, type EventHandler } from "h3";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type { ProductionAgentOptions } from "../agent/production-agent.js";
import type { DatabaseRequestTelemetry } from "../db/request-telemetry.js";

type Pipeline = "endpoint" | "handler";

const harness = vi.hoisted(() => ({
  initPromises: [] as Promise<void>[],
  pipeline: "endpoint" as "endpoint" | "handler",
  telemetry: undefined as DatabaseRequestTelemetry | undefined,
  statementsAtModelCall: undefined as number | undefined,
}));

vi.mock("../agent/chat-run-handler.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../agent/chat-run-handler.js")>();
  const { createProductionAgentHandler } =
    await import("../agent/production-agent.js");
  return {
    createChatRunHandler: (options: ProductionAgentOptions): EventHandler => {
      const withEngine = { ...options, engine: testEngine };
      const endpoint = actual.createChatRunHandler(withEngine);
      const handler = createProductionAgentHandler(withEngine);
      return defineEventHandler((event) =>
        (harness.pipeline === "handler" ? handler : endpoint)(event),
      );
    },
  };
});

const testEngine = vi.hoisted(() => ({
  name: "test",
  label: "Test",
  defaultModel: "test-model",
  supportedModels: ["test-model"],
  capabilities: {
    thinking: false,
    promptCaching: false,
    vision: false,
    computerUse: false,
    parallelToolCalls: false,
  },
  stream: async function* () {
    const telemetry = harness.telemetry;
    if (telemetry && harness.statementsAtModelCall === undefined) {
      harness.statementsAtModelCall =
        telemetry.queryCount + telemetry.activeOperationCount;
    }
    yield {
      type: "assistant-content" as const,
      parts: [{ type: "text" as const, text: "Hello back" }],
    };
    yield { type: "stop" as const, reason: "end_turn" as const };
  },
}));

vi.mock("./framework-request-handler.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./framework-request-handler.js")>();
  return {
    ...actual,
    awaitBootstrap: () => Promise.resolve(),
    getH3App: (nitroApp: { h3App: ReturnType<typeof createApp> }) => ({
      use(path: string, handler: EventHandler) {
        nitroApp.h3App.all(
          path.endsWith("/runs") ? `${path}/**` : path,
          handler,
        );
      },
    }),
    markDefaultPluginProvided: vi.fn(),
    trackPluginInit: (_nitroApp: unknown, promise: Promise<void>) => {
      harness.initPromises.push(promise);
    },
  };
});

vi.mock("./agent-run-context.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./agent-run-context.js")>();
  return {
    ...actual,
    resolveAgentRunOwnerContext: async () => ({
      owner: OWNER,
      anonymous: false,
    }),
    resolveAgentRunOrgId: async () => undefined,
  };
});

vi.mock("../mcp-client/index.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../mcp-client/index.js")>();
  return {
    ...actual,
    buildMergedConfig: vi.fn(async () => null),
    startMcpConfigRefresh: () => () => {},
  };
});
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
vi.mock("./hosted-harness-policy.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./hosted-harness-policy.js")>();
  return { ...actual, loadHostedHarnessConfig: async () => undefined };
});
vi.mock("./action-discovery.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./action-discovery.js")>();
  return { ...actual, mergeCoreSharingActions: async () => {} };
});
vi.mock("./agent-chat/script-entries.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./agent-chat/script-entries.js")>();
  return {
    ...actual,
    createAgentEngineScriptEntries: async () => ({}),
    createAgentLoopSettingsScriptEntries: async () => ({}),
  };
});
vi.mock("../a2a/server.js", () => ({ mountA2A: vi.fn() }));
vi.mock("./agent-chat/run-code-tools.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./agent-chat/run-code-tools.js")>();
  return { ...actual, loadRunCodeToolEntries: async () => ({}) };
});
vi.mock("../scripts/dev/index.js", () => ({
  createDevScriptRegistry: async () => ({}),
}));

import { createThread, getThread } from "../chat-threads/store.js";
import {
  createDatabaseRequestTelemetry,
  runWithDatabaseRequestTelemetry,
} from "../db/request-telemetry.js";
import { createAgentChatPlugin } from "./agent-chat-plugin.js";
import { runWithRequestContext } from "./request-context.js";
import { createRequestMemo } from "./request-memo.js";

const OWNER = "owner@example.test";
const STATEMENTS_BEFORE_MODEL_CALL = { firstTurn: 53, followUp: 59 };
const APP_ID = "chat-run-spec";

let h3App: ReturnType<typeof createApp>;

interface ChatTurn {
  status: number;
  events: unknown[];
  thread: unknown;
  statementsBeforeModelCall: number | undefined;
  threadId: string;
}

const PLACEHOLDERS: Array<[RegExp, string]> = [
  [/run-\d+-[a-z0-9]+/g, "<run>"],
  [/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "<uuid>"],
  [/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z/g, "<time>"],
];

const VOLATILE_KEYS = /^(?:eventId|timestamp)$|[dD]urationMs$|At$/;

function normalize(value: unknown): unknown {
  if (typeof value === "string") {
    return PLACEHOLDERS.reduce(
      (text, [pattern, placeholder]) => text.replace(pattern, placeholder),
      value,
    );
  }
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !VOLATILE_KEYS.test(key))
        .map(([key, entry]) => [key, normalize(entry)]),
    );
  }
  return value;
}

function sseEvents(body: string): unknown[] {
  return body
    .split("\n")
    .filter((line) => line.startsWith("data: "))
    .map((line) => normalize(JSON.parse(line.slice("data: ".length))));
}

async function chatTurn(
  pipeline: Pipeline,
  message: string,
  followUp?: { threadId: string; history: string[] },
): Promise<ChatTurn> {
  const threadId = followUp?.threadId ?? randomUUID();
  if (!followUp) {
    await createThread(OWNER, { id: threadId, source: { appId: APP_ID } });
  }
  const structuredHistory = followUp?.history.map((text, index) => ({
    role: index % 2 === 0 ? "user" : "assistant",
    content: [{ type: "text", text }],
  }));
  harness.pipeline = pipeline;
  harness.statementsAtModelCall = undefined;
  const telemetry = createDatabaseRequestTelemetry();
  harness.telemetry = telemetry;
  const response = await runWithDatabaseRequestTelemetry(telemetry, () =>
    runWithRequestContext(
      { userEmail: OWNER, requestMemo: createRequestMemo() },
      () =>
        h3App.fetch(
          new Request("http://example.test/_agent-native/agent-chat", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              message,
              threadId,
              turnId: randomUUID(),
              ...(structuredHistory ? { structuredHistory } : {}),
            }),
          }),
        ),
    ),
  );
  const events = sseEvents(await response.text());
  harness.telemetry = undefined;
  const saved = await vi.waitFor(async () => {
    const thread = await getThread(threadId);
    expect(thread?.messageCount).toBe(followUp ? 4 : 2);
    return thread;
  });
  return {
    status: response.status,
    events,
    thread: normalize({
      title: saved?.title,
      preview: saved?.preview,
      messageCount: saved?.messageCount,
      threadData: JSON.parse(saved?.threadData ?? "null"),
    }),
    statementsBeforeModelCall: harness.statementsAtModelCall,
    threadId,
  };
}

beforeAll(async () => {
  // The budgets assume warm caches. The experiments cache lasts five seconds, so
  // on a slow runner its refresh would count as an extra statement.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("AGENT_MODE", "production");
  vi.stubEnv("AUTH_DISABLED", undefined);
  vi.stubEnv("DATABASE_URL", "pglite:memory://");
  vi.stubEnv("ANTHROPIC_API_KEY", "sk-ant-test-placeholder");
  h3App = createApp();
  await createAgentChatPlugin({
    appId: APP_ID,
    actions: () => ({}),
    a2aAgentDelegation: false,
    frameworkTools: "minimal",
    leanPrompt: true,
    mcp: { enabled: false },
    durableBackgroundRuns: false,
  })({ h3App, hooks: { hook() {} } } as never);
  await harness.initPromises.at(-1);
  await chatTurn("handler", "Warm the stores");
}, 120_000);

afterAll(() => {
  vi.useRealTimers();
});

describe("agent-chat endpoint", () => {
  it("streams and saves the same turn as the bare handler", async () => {
    const current = await chatTurn("handler", "Hello");
    const endpoint = await chatTurn("endpoint", "Hello");

    expect(current.status).toBe(200);
    expect(current.events).toContainEqual(
      expect.objectContaining({ type: "text", text: "Hello back" }),
    );
    expect(endpoint.status).toBe(current.status);
    expect(endpoint.events).toEqual(current.events);
    expect(endpoint.thread).toEqual(current.thread);
  });

  it("streams and saves the same follow-up turn as the bare handler", async () => {
    const history = ["Hello", "Hello back"];
    const [current, endpoint] = [
      await chatTurn("handler", "Hello"),
      await chatTurn("endpoint", "Hello"),
    ];
    const currentFollowUp = await chatTurn("handler", "Again", {
      threadId: current.threadId,
      history,
    });
    const endpointFollowUp = await chatTurn("endpoint", "Again", {
      threadId: endpoint.threadId,
      history,
    });

    expect(currentFollowUp.status).toBe(200);
    expect(endpointFollowUp.events).toEqual(currentFollowUp.events);
    expect(endpointFollowUp.thread).toEqual(currentFollowUp.thread);
    expect(endpointFollowUp.statementsBeforeModelCall).toBeLessThanOrEqual(
      STATEMENTS_BEFORE_MODEL_CALL.followUp,
    );
  });

  it("stays within its SQL statement budget before the model call", async () => {
    const turn = await chatTurn("endpoint", "Hello");

    expect(turn.statementsBeforeModelCall).toBeGreaterThan(0);
    expect(turn.statementsBeforeModelCall).toBeLessThanOrEqual(
      STATEMENTS_BEFORE_MODEL_CALL.firstTurn,
    );
  });
});
