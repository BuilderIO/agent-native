import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("h3", () => ({
  defineEventHandler: (handler: any) => handler,
  getHeader: (event: any, name: string) =>
    event.headers?.[name] ?? event.headers?.[name.toLowerCase()],
  getRequestHeader: (event: any, name: string) =>
    event.headers?.[name] ?? event.headers?.[name.toLowerCase()],
  getMethod: (event: any) => event.method ?? "GET",
  readRawBody: async (event: any) =>
    event.rawBody == null ? event.rawBody : new Uint8Array(event.rawBody),
  setResponseHeader: (event: any, name: string, value: string) => {
    (event.responseHeaders ??= {})[name] = value;
  },
  setResponseStatus: (event: any, status: number) => {
    event.statusCode = status;
  },
}));

const getSession = vi.hoisted(() => vi.fn());
vi.mock("./auth.js", () => ({
  getSession: (...args: unknown[]) => getSession(...args),
}));

const resolveSecret = vi.hoisted(() => vi.fn());
const resolveBuilderGatewayAuth = vi.hoisted(() => vi.fn());
const gatewayBaseUrl = vi.hoisted(() => ({
  value: "https://api.builder.io/agent-native/gateway/v1",
}));
vi.mock("./credential-provider.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./credential-provider.js")>()),
  resolveSecret: (...args: unknown[]) => resolveSecret(...args),
  resolveBuilderGatewayAuth: (...args: unknown[]) =>
    resolveBuilderGatewayAuth(...args),
}));

vi.mock("../agent/builder-gateway-models.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../agent/builder-gateway-models.js")
  >()),
  getBuilderGatewayBaseUrl: () => gatewayBaseUrl.value,
}));

vi.mock("../agent/engine/builder-gateway-headers.js", () => ({
  getBuilderGatewayRequestHeaders: () => ({
    "x-client-name": "@agent-native/core",
    "x-client-version": "test",
  }),
}));

const runWithRequestContext = vi.hoisted(() => vi.fn());
vi.mock("./request-context.js", () => ({
  runWithRequestContext: (...args: unknown[]) => runWithRequestContext(...args),
  getRequestContext: () => undefined,
  getRequestUserEmail: () => undefined,
}));

vi.mock("./framework-request-handler.js", () => ({
  getH3App: (nitroApp: any) => nitroApp.h3,
}));

const actionsToEngineTools = vi.hoisted(() => vi.fn());
vi.mock("../agent/production-agent.js", () => ({
  actionsToEngineTools: (...args: unknown[]) => actionsToEngineTools(...args),
  toolCallCacheKey: (name: string, input: unknown) =>
    `${name}:${JSON.stringify(input)}`,
}));

const approvalStore = vi.hoisted(() => ({
  createAgentToolApproval: vi.fn(),
  consumeAgentToolApproval: vi.fn(),
  denyAgentToolApproval: vi.fn(),
  isAgentToolAlwaysAllowed: vi.fn(),
}));
vi.mock("../agent/tool-approval-store.js", () => approvalStore);

import { GATEWAY_UNAVAILABLE_VISITOR_MESSAGE } from "../agent/engine/credential-errors.js";
import type { ActionEntry } from "../agent/production-agent.js";
import {
  composeRealtimeVoiceInstructions,
  mountRealtimeVoiceRoutes,
  REALTIME_VOICE_CAPABILITY_HEADER,
  REALTIME_VOICE_INTELLIGENCE_HEADER,
  REALTIME_VOICE_PRIORITY_TOOLS_HEADER,
  REALTIME_VOICE_MODEL_HEADER,
  REALTIME_VOICE_PROTOCOL_HEADER,
  REALTIME_VOICE_MAX_SDP_BYTES,
  REALTIME_VOICE_MAX_SESSION_BYTES,
  REALTIME_VOICE_MAX_TOOL_SCHEMA_BYTES,
  REALTIME_VOICE_MAX_TOOL_OUTPUT_CHARS,
  REALTIME_VOICE_MAX_TOOLS,
  REALTIME_VOICE_SESSION_PATH,
  REALTIME_VOICE_TOOL_PATH,
  REALTIME_VOICE_TOOL_GRANT_TTL_MS,
  realtimeVoiceApprovalHooks,
  realtimeVoiceSafetyIdentifier,
  resolveRealtimeVoiceLanguagePreference,
  resolveRealtimeVoicePreference,
  resolveRealtimeVoiceReasoningEffort,
  resolveRealtimeVoiceTranscriptionLanguage,
} from "./realtime-voice.js";

const FUSION_RUNTIME_FLAGS = [
  "FUSION_ENVIRONMENT",
  "FUSION_ENV_ORIGIN",
  "VITE_FUSION_ENV_ORIGIN",
] as const;

function clearFusionRuntimeFlags(): Record<string, string | undefined> {
  const previous: Record<string, string | undefined> = {};
  for (const key of FUSION_RUNTIME_FLAGS) {
    previous[key] = process.env[key];
    delete process.env[key];
  }
  return previous;
}

function restoreFusionRuntimeFlags(
  previous: Record<string, string | undefined>,
): void {
  for (const key of FUSION_RUNTIME_FLAGS) {
    const value = previous[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

type Handler = (event: ReturnType<typeof fakeEvent>) => Promise<unknown>;

const ACTIONS = {
  navigate: {
    tool: {
      name: "navigate",
      description: "Navigate the app",
      parameters: {
        type: "object",
        properties: { view: { type: "string" } },
      },
    },
    run: vi.fn(),
  },
  hidden: {
    tool: {
      name: "hidden",
      description: "Hidden action",
      parameters: { type: "object", properties: {} },
    },
    run: vi.fn(),
    agentTool: false,
  },
} satisfies Record<string, ActionEntry>;

function discoveryActions(count = REALTIME_VOICE_MAX_TOOLS + 8) {
  const actions: Record<string, ActionEntry> = {};
  for (let index = 0; index < count; index++) {
    actions[`filler_${index}`] = {
      tool: {
        name: `filler_${index}`,
        description: `Filler ${index}`,
        parameters: { type: "object", properties: {} },
      },
      run: vi.fn(),
    };
  }
  actions["tool-search"] = {
    tool: {
      name: "tool-search",
      description: "Discover tools",
      parameters: {
        type: "object",
        properties: { query: { type: "string" } },
      },
    },
    readOnly: true,
    run: vi.fn(),
  };
  actions["rare-action"] = {
    tool: {
      name: "rare-action",
      description: "Perform a rare action",
      parameters: {
        type: "object",
        properties: { target: { type: "string" } },
      },
    },
    run: vi.fn(),
  };
  actions["other-rare-action"] = {
    tool: {
      name: "other-rare-action",
      description: "Perform another rare action",
      parameters: { type: "object", properties: {} },
    },
    run: vi.fn(),
  };
  return actions;
}

function fakeEvent(options: {
  method?: string;
  headers?: Record<string, string>;
  body?: string | Buffer;
}) {
  return {
    method: options.method ?? "POST",
    headers: options.headers ?? {},
    rawBody:
      typeof options.body === "string"
        ? Buffer.from(options.body, "utf8")
        : options.body,
    responseHeaders: {} as Record<string, string>,
    statusCode: 200,
  } as any;
}

function mount(options?: {
  actions?: Record<string, ActionEntry>;
  getInstructions?: (context: any) => string | Promise<string>;
  voiceInstructions?: string;
  priorityToolNames?: readonly string[];
  defaultIntelligence?: "instant" | "balanced" | "deep";
  model?: string;
  voice?: string;
  resolveOrgId?: (event: any) => string | Promise<string>;
  resolveRequestActions?: (
    context: any,
  ) => Promise<Record<string, ActionEntry>>;
  executeTool?: (request: any) => unknown | Promise<unknown>;
}) {
  const handlers = new Map<string, Handler>();
  const nitroApp = {
    h3: {
      use(path: string, handler: Handler) {
        handlers.set(path, handler);
      },
    },
  };
  const { actions = ACTIONS, ...routeOptions } = options ?? {};
  const executeTool = routeOptions.executeTool ?? vi.fn();
  const routes = mountRealtimeVoiceRoutes(nitroApp, actions, {
    executeTool: executeTool as any,
    ...routeOptions,
  });
  return { handlers, routes, executeTool };
}

function sessionEvent(
  body = "v=0\r\ns=agent-native\r\n",
  headers: Record<string, string> = {},
) {
  return fakeEvent({
    body,
    headers: { "content-type": "application/sdp", ...headers },
  });
}

function toolEvent(body: unknown, headers: Record<string, string> = {}) {
  return fakeEvent({
    body: JSON.stringify(body),
    headers: { "content-type": "application/json", ...headers },
  });
}

async function issueToolCapability(
  handlers: Map<string, Handler>,
  headers: Record<string, string> = {},
): Promise<string> {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          session: { id: "session-capability" },
          transport: { type: "webrtc", sdp: "v=0\r\ns=capability\r\n" },
        }),
        {
          status: 201,
          headers: { "content-type": "application/json" },
        },
      ),
    ),
  );
  const event = sessionEvent(undefined, headers);
  await handlers.get(REALTIME_VOICE_SESSION_PATH)!(event);
  const capability = event.responseHeaders[REALTIME_VOICE_CAPABILITY_HEADER];
  expect(capability).toMatch(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  return capability;
}

function withToolCapability(
  capability: string,
  headers: Record<string, string> = {},
): Record<string, string> {
  return { ...headers, [REALTIME_VOICE_CAPABILITY_HEADER]: capability };
}

function adoptCapability(current: string, result: unknown): string {
  const next = (result as { capability?: unknown } | null)?.capability;
  return typeof next === "string" ? next : current;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  gatewayBaseUrl.value = "https://api.builder.io/agent-native/gateway/v1";
  getSession.mockResolvedValue({
    email: "person@example.com",
    orgId: "org-session",
  });
  resolveSecret.mockResolvedValue("sk-test-example");
  resolveBuilderGatewayAuth.mockResolvedValue(null);
  runWithRequestContext.mockImplementation(
    async (_context: unknown, callback: () => Promise<unknown>) => callback(),
  );
  actionsToEngineTools.mockImplementation(
    (actions: Record<string, ActionEntry>) =>
      Object.entries(actions)
        .filter(([, entry]) => entry.agentTool !== false)
        .map(([name, entry]) => ({
          name,
          description: entry.tool.description,
          inputSchema: entry.tool.parameters,
        })),
  );
});

describe("mountRealtimeVoiceRoutes", () => {
  it("mounts the two framework routes and requires the central executor", () => {
    const { handlers, routes } = mount();
    expect(routes).toEqual({
      sessionPath: REALTIME_VOICE_SESSION_PATH,
      toolPath: REALTIME_VOICE_TOOL_PATH,
    });
    expect([...handlers.keys()]).toEqual([
      REALTIME_VOICE_SESSION_PATH,
      REALTIME_VOICE_TOOL_PATH,
    ]);

    expect(() =>
      mountRealtimeVoiceRoutes({ h3: { use: vi.fn() } }, ACTIONS, {} as any),
    ).toThrow(/executeTool/);
  });

  it("rejects unauthenticated session and tool requests", async () => {
    getSession.mockResolvedValue(null);
    const { handlers, executeTool } = mount();

    const session = sessionEvent();
    expect(await handlers.get(REALTIME_VOICE_SESSION_PATH)!(session)).toEqual({
      error: "Authentication required",
    });
    expect(session.statusCode).toBe(401);

    const tool = toolEvent({ name: "navigate", args: {}, callId: "call_1" });
    expect(await handlers.get(REALTIME_VOICE_TOOL_PATH)!(tool)).toEqual({
      error: "Authentication required",
    });
    expect(tool.statusCode).toBe(401);
    expect(resolveSecret).not.toHaveBeenCalled();
    expect(executeTool).not.toHaveBeenCalled();
  });

  it("rejects cross-site session and tool requests before privileged work", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const executeTool = vi.fn();
    const { handlers } = mount({ executeTool });
    const crossSiteHeaders = {
      host: "app.example.com",
      origin: "https://evil.example.com",
    };

    const session = sessionEvent(undefined, crossSiteHeaders);
    expect(await handlers.get(REALTIME_VOICE_SESSION_PATH)!(session)).toEqual({
      error: "Cross-origin request rejected",
    });
    expect(session.statusCode).toBe(403);

    const tool = toolEvent(
      { name: "navigate", args: {}, callId: "call_1" },
      crossSiteHeaders,
    );
    expect(await handlers.get(REALTIME_VOICE_TOOL_PATH)!(tool)).toEqual({
      error: "Cross-origin request rejected",
    });
    expect(tool.statusCode).toBe(403);
    expect(getSession).not.toHaveBeenCalled();
    expect(resolveBuilderGatewayAuth).not.toHaveBeenCalled();
    expect(resolveSecret).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(executeTool).not.toHaveBeenCalled();
  });
});

describe("resolveRealtimeVoiceTranscriptionLanguage", () => {
  it("uses the preferred ISO-639-1 language from Accept-Language", () => {
    expect(resolveRealtimeVoiceTranscriptionLanguage("en-US,en;q=0.9")).toBe(
      "en",
    );
    expect(
      resolveRealtimeVoiceTranscriptionLanguage("en;q=0.5, zh-CN;q=0.9"),
    ).toBe("zh");
  });

  it("defaults safely to English", () => {
    expect(resolveRealtimeVoiceTranscriptionLanguage(undefined)).toBe("en");
    expect(resolveRealtimeVoiceTranscriptionLanguage("*;q=1, invalid")).toBe(
      "en",
    );
  });
});

describe("realtime voice inline preferences", () => {
  it("accepts validated language, intelligence, and built-in voice values", () => {
    expect(resolveRealtimeVoiceLanguagePreference("en", "zh-CN")).toBe("en");
    expect(resolveRealtimeVoiceLanguagePreference("invalid", "fr-FR")).toBe(
      "fr",
    );
    expect(resolveRealtimeVoiceReasoningEffort("instant")).toBe("low");
    expect(resolveRealtimeVoiceReasoningEffort("instant", "live")).toBe("low");
    expect(resolveRealtimeVoiceReasoningEffort("instant", "realtime")).toBe(
      "minimal",
    );
    expect(resolveRealtimeVoiceReasoningEffort("balanced")).toBe("medium");
    expect(resolveRealtimeVoiceReasoningEffort("deep")).toBe("high");
    expect(resolveRealtimeVoiceReasoningEffort("balanced", "realtime")).toBe(
      "low",
    );
    expect(resolveRealtimeVoiceReasoningEffort("deep", "realtime")).toBe(
      "medium",
    );
    expect(resolveRealtimeVoiceReasoningEffort("__proto__")).toBe("low");
    expect(resolveRealtimeVoicePreference("cedar", "marin")).toBe("cedar");
    expect(resolveRealtimeVoicePreference("custom-id", "marin")).toBe("marin");
  });
});

describe("composeRealtimeVoiceInstructions", () => {
  it("gives the spoken model voice guidance and the tool model the app context", () => {
    const composed = composeRealtimeVoiceInstructions({
      protocol: "live",
      voiceInstructions: "Say the new value out loud.",
      appInstructions: "App guidance:\nUse edit-design.",
    });

    expect(composed.voice).toContain(
      "Before actions other than writing a chat answer, say a few words",
    );
    expect(composed.voice).toContain("Delegate every request");
    expect(composed.voice).toContain("Say the new value out loud.");
    expect(composed.voice).not.toContain("Use edit-design.");
    expect(composed.tools).toContain("call `tool-search` before saying");
    expect(composed.tools.indexOf("Say the new value out loud.")).toBeLessThan(
      composed.tools.indexOf("Use edit-design."),
    );
    expect(composed.tools).not.toContain("Delegate every request");
  });

  it("keeps voice guidance when a long system prompt hits the length cap", () => {
    const composed = composeRealtimeVoiceInstructions({
      protocol: "live",
      voiceInstructions: "Treat bigger as one step on the scale.",
      appInstructions: `App guidance:\n${"x".repeat(40_000)}`,
    });

    expect(composed.tools).toContain("Treat bigger as one step on the scale.");
    expect(composed.tools).toMatch(/\.\.\.\[truncated\]$/);
  });

  it("gives the single Realtime model every part", () => {
    const composed = composeRealtimeVoiceInstructions({
      protocol: "realtime",
      voiceInstructions: "Offer more or less.",
      appInstructions: "The current view is the calendar.",
    });

    expect(composed.voice).toBe(composed.tools);
    expect(composed.voice).toContain(
      "Use the function tools for every request",
    );
    expect(composed.voice).toContain("Offer more or less.");
    expect(composed.voice).toContain("The current view is the calendar.");
    expect(composed.voice).not.toContain("Delegate every request");
  });
});

describe("realtime voice app configuration", () => {
  function liveSessionFetch() {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          session: { id: "live-session-app" },
          transport: { type: "webrtc", sdp: "v=0\r\ns=live\r\n" },
        }),
        { status: 201, headers: { "content-type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  function liveSessionBody(fetchMock: ReturnType<typeof vi.fn>) {
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    return JSON.parse(String(init.body)).session;
  }

  it("loads the app's edit tools right after the framework tools", async () => {
    actionsToEngineTools.mockReturnValue([
      ...Array.from({ length: REALTIME_VOICE_MAX_TOOLS + 8 }, (_, index) => ({
        name: `template_tool_${index}`,
        description: `Template tool ${index}`,
        inputSchema: { type: "object", properties: {} },
      })),
      ...["update-slide", "tool-search", "web-search"].map((name) => ({
        name,
        description: name,
        inputSchema: { type: "object", properties: {} },
      })),
    ]);
    const fetchMock = liveSessionFetch();
    const { handlers } = mount({
      priorityToolNames: ["update-slide", "missing-tool"],
    });
    const event = sessionEvent();
    await handlers.get(REALTIME_VOICE_SESSION_PATH)!(event);

    const tools = liveSessionBody(fetchMock).delegation.responses.tools;
    expect(
      tools.slice(0, 3).map((tool: { name: string }) => tool.name),
    ).toEqual(["tool-search", "web-search", "update-slide"]);
    expect(tools).toHaveLength(REALTIME_VOICE_MAX_TOOLS);
    expect(event.responseHeaders[REALTIME_VOICE_PRIORITY_TOOLS_HEADER]).toBe(
      "update-slide",
    );
    // A strict schema would make the delegated model fill every optional field.
    expect(
      new Set(tools.map((tool: { strict?: unknown }) => tool.strict)),
    ).toEqual(new Set([false]));
  });

  it("uses the app's default intelligence until the user picks one", async () => {
    const fetchMock = liveSessionFetch();
    const { handlers } = mount({ defaultIntelligence: "balanced" });
    const event = sessionEvent();
    await handlers.get(REALTIME_VOICE_SESSION_PATH)!(event);

    expect(liveSessionBody(fetchMock).delegation.responses.reasoning).toEqual({
      effort: "medium",
    });
    expect(event.responseHeaders[REALTIME_VOICE_INTELLIGENCE_HEADER]).toBe(
      "balanced",
    );
  });

  it("lets the user's pick win over the app's default", async () => {
    const fetchMock = liveSessionFetch();
    const { handlers } = mount({ defaultIntelligence: "balanced" });
    const event = sessionEvent(undefined, {
      [REALTIME_VOICE_INTELLIGENCE_HEADER]: "instant",
    });
    await handlers.get(REALTIME_VOICE_SESSION_PATH)!(event);

    expect(liveSessionBody(fetchMock).delegation.responses.reasoning).toEqual({
      effort: "low",
    });
    expect(event.responseHeaders[REALTIME_VOICE_INTELLIGENCE_HEADER]).toBe(
      "instant",
    );
  });

  it("sends voice guidance to both Live models and app context only to the tool model", async () => {
    const fetchMock = liveSessionFetch();
    const { handlers } = mount({
      voiceInstructions: "Say the new value out loud.",
      getInstructions: () => "App guidance:\nUse update-slide.",
    });
    await handlers.get(REALTIME_VOICE_SESSION_PATH)!(sessionEvent());

    const session = liveSessionBody(fetchMock);
    expect(session.instructions).toContain("Say the new value out loud.");
    expect(session.instructions).not.toContain("Use update-slide.");
    expect(session.instructions).toMatch(/Speak in en unless/);
    expect(session.delegation.responses.instructions).toContain(
      "Say the new value out loud.",
    );
    expect(session.delegation.responses.instructions).toContain(
      "Use update-slide.",
    );
  });
});

describe("realtime voice session route", () => {
  it("keeps navigation tools visible when a template registry exceeds the tool cap", async () => {
    resolveBuilderGatewayAuth.mockResolvedValue({
      authorization: "Bearer builder-private-example",
      spaceId: "builder-public-example",
      userId: null,
    });
    actionsToEngineTools.mockReturnValue([
      ...Array.from({ length: REALTIME_VOICE_MAX_TOOLS + 8 }, (_, index) => ({
        name: `template_tool_${index}`,
        description: `Template tool ${index}`,
        inputSchema: { type: "object", properties: {} },
      })),
      {
        name: "view-screen",
        description: "View the current screen",
        inputSchema: { type: "object", properties: {} },
      },
      {
        name: "set-search-params",
        description: "Update URL filters",
        inputSchema: { type: "object", properties: {} },
      },
      {
        name: "navigate",
        description: "Navigate the app",
        inputSchema: ACTIONS.navigate.tool.parameters,
      },
      {
        name: "set-url-path",
        description: "Navigate by URL",
        inputSchema: { type: "object", properties: {} },
      },
      {
        name: "chat-history",
        description: "Search previous conversations",
        inputSchema: { type: "object", properties: {} },
      },
      {
        name: "tool-search",
        description: "Discover tools",
        inputSchema: { type: "object", properties: {} },
      },
    ]);
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response("v=0\r\ns=builder\r\n", { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);

    const { handlers } = mount({ model: "gpt-realtime-2.1" });
    await handlers.get(REALTIME_VOICE_SESSION_PATH)!(sessionEvent());

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const request = JSON.parse(String(init.body));
    expect(
      request.session.tools
        .slice(0, 6)
        .map((tool: { name: string }) => tool.name),
    ).toEqual([
      "navigate",
      "set-url-path",
      "set-search-params",
      "view-screen",
      "chat-history",
      "tool-search",
    ]);
    expect(request.session.tools).toHaveLength(REALTIME_VOICE_MAX_TOOLS);
  });

  it("caps tools to the Builder realtime gateway contract", async () => {
    resolveBuilderGatewayAuth.mockResolvedValue({
      authorization: "Bearer builder-private-example",
      spaceId: "builder-public-example",
      userId: null,
    });
    actionsToEngineTools.mockReturnValue(
      Array.from({ length: REALTIME_VOICE_MAX_TOOLS + 8 }, (_, index) => ({
        name: `tool_${index}`,
        description: `Tool ${index}`,
        inputSchema: { type: "object", properties: {} },
      })),
    );
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("v=0\r\ns=builder\r\n", {
        status: 201,
        headers: { "content-type": "application/sdp" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const { handlers } = mount({ model: "gpt-realtime-2.1" });
    await handlers.get(REALTIME_VOICE_SESSION_PATH)!(sessionEvent());

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const request = JSON.parse(String(init.body));
    expect(request.session.tools).toHaveLength(REALTIME_VOICE_MAX_TOOLS);
    expect(request.session.tools[0].name).toBe("tool_0");
    expect(request.session.tools.at(-1).name).toBe("tool_31");
  });

  it("packs tools within the Builder realtime session byte budget", async () => {
    resolveBuilderGatewayAuth.mockResolvedValue({
      authorization: "Bearer builder-private-example",
      spaceId: "builder-public-example",
      userId: null,
    });
    actionsToEngineTools.mockReturnValue(
      Array.from({ length: 4 }, (_, index) => ({
        name: `large_tool_${index}`,
        description: `Large tool ${index}`,
        inputSchema: {
          type: "object",
          description: "x".repeat(25_000),
        },
      })),
    );
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("v=0\r\ns=builder\r\n", {
        status: 201,
        headers: { "content-type": "application/sdp" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const { handlers } = mount({ model: "gpt-realtime-2.1" });
    await handlers.get(REALTIME_VOICE_SESSION_PATH)!(sessionEvent());

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const requestBody = String(init.body);
    const request = JSON.parse(requestBody);
    expect(request.session.tools).toHaveLength(2);
    expect(
      Buffer.byteLength(JSON.stringify(request.session), "utf8"),
    ).toBeLessThanOrEqual(REALTIME_VOICE_MAX_SESSION_BYTES);
  });

  it("builds the tools once, on the first voice request, from the actions as mounted", async () => {
    resolveBuilderGatewayAuth.mockResolvedValue({
      authorization: "Bearer builder-private-example",
      spaceId: "builder-public-example",
      userId: null,
    });
    const fetchMock = vi.fn().mockImplementation(
      async () =>
        new Response("v=0\r\ns=builder\r\n", {
          status: 201,
          headers: { "content-type": "application/sdp" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const actions: Record<string, ActionEntry> = { ...ACTIONS };

    const { handlers } = mount({ actions, model: "gpt-realtime-2.1" });
    expect(actionsToEngineTools).not.toHaveBeenCalled();
    actions.added = ACTIONS.navigate;
    await Promise.all([
      handlers.get(REALTIME_VOICE_SESSION_PATH)!(sessionEvent()),
      handlers.get(REALTIME_VOICE_SESSION_PATH)!(sessionEvent()),
    ]);
    await handlers.get(REALTIME_VOICE_SESSION_PATH)!(sessionEvent());

    expect(actionsToEngineTools).toHaveBeenCalledTimes(1);
    const manifestActions = actionsToEngineTools.mock.calls[0]?.[0];
    if (!manifestActions) throw new Error("The voice manifest was not built");
    expect(Object.keys(manifestActions)).toEqual([
      ...Object.keys(ACTIONS),
      "write-chat-response",
    ]);
    const sent = fetchMock.mock.calls.map(
      ([, init]) =>
        JSON.parse(String((init as RequestInit).body)).session.tools,
    );
    expect(sent).toHaveLength(3);
    expect(sent[1]).toEqual(sent[0]);
    expect(sent[2]).toEqual(sent[0]);
    expect(sent[0].map((tool: { name: string }) => tool.name)).toEqual([
      "write-chat-response",
      "navigate",
    ]);
  });

  it("rejects tool schemas over the UTF-8 byte limit", async () => {
    resolveBuilderGatewayAuth.mockResolvedValue({
      authorization: "Bearer builder-private-example",
      spaceId: "builder-public-example",
      userId: null,
    });
    actionsToEngineTools.mockReturnValue([
      {
        name: "oversized_multibyte_tool",
        description: "Too large in UTF-8",
        inputSchema: {
          type: "object",
          description: "🧪".repeat(
            Math.ceil(REALTIME_VOICE_MAX_TOOL_SCHEMA_BYTES / 4),
          ),
        },
      },
      {
        name: "small_tool",
        description: "Fits",
        inputSchema: { type: "object", properties: {} },
      },
    ]);
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("v=0\r\ns=builder\r\n", {
        status: 201,
        headers: { "content-type": "application/sdp" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const { handlers } = mount({ model: "gpt-realtime-2.1" });
    await handlers.get(REALTIME_VOICE_SESSION_PATH)!(sessionEvent());

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const request = JSON.parse(String(init.body));
    expect(
      request.session.tools.map((tool: { name: string }) => tool.name),
    ).toEqual(["small_tool"]);
  });

  it("caps raw SDP before reading it", async () => {
    const { handlers } = mount();
    const event = sessionEvent("ignored", {
      "content-length": String(REALTIME_VOICE_MAX_SDP_BYTES + 1),
    });
    const result = await handlers.get(REALTIME_VOICE_SESSION_PATH)!(event);
    expect(event.statusCode).toBe(413);
    expect(result).toMatchObject({
      error: expect.stringMatching(/too large/i),
    });
    expect(resolveSecret).not.toHaveBeenCalled();
  });

  it("caps chunked SDP using the actual UTF-8 body size", async () => {
    const { handlers } = mount();
    const event = sessionEvent("x".repeat(REALTIME_VOICE_MAX_SDP_BYTES + 1));
    const result = await handlers.get(REALTIME_VOICE_SESSION_PATH)!(event);
    expect(event.statusCode).toBe(413);
    expect(result).toMatchObject({
      error: expect.stringMatching(/too large/i),
    });
    expect(resolveSecret).not.toHaveBeenCalled();
  });

  it("resolves the scoped key and creates a unified WebRTC call with safe defaults", async () => {
    let activeContext: unknown;
    runWithRequestContext.mockImplementation(
      async (context: unknown, callback: () => Promise<unknown>) => {
        activeContext = context;
        return callback();
      },
    );
    resolveSecret.mockImplementation(async () => {
      expect(activeContext).toMatchObject({
        userEmail: "person@example.com",
        orgId: "org-custom",
      });
      return "sk-test-example";
    });

    const fetchMock = vi.fn().mockResolvedValue(
      new Response("v=0\r\ns=openai\r\n", {
        status: 201,
        headers: { "content-type": "application/sdp" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const getInstructions = vi
      .fn()
      .mockResolvedValue("The current view is the calendar.");
    const { handlers } = mount({
      model: "gpt-realtime-2.1",
      resolveOrgId: async () => "org-custom",
      getInstructions,
    });
    const event = sessionEvent(undefined, {
      "accept-language": "zh-CN, en;q=0.9",
      "x-agent-native-realtime-language": "en",
      "x-agent-native-realtime-intelligence": "deep",
      "x-agent-native-realtime-voice": "cedar",
    });

    const result = await handlers.get(REALTIME_VOICE_SESSION_PATH)!(event);

    expect(result).toBe("v=0\r\ns=openai\r\n");
    expect(event.statusCode).toBe(201);
    expect(event.responseHeaders).toMatchObject({
      "Content-Type": "application/sdp",
      "Cache-Control": "no-store",
      [REALTIME_VOICE_CAPABILITY_HEADER]: expect.stringMatching(
        /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/,
      ),
    });
    expect(resolveSecret).toHaveBeenCalledWith("OPENAI_API_KEY");
    expect(getInstructions).toHaveBeenCalledWith(
      expect.objectContaining({
        userEmail: "person@example.com",
        orgId: "org-custom",
      }),
    );

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/realtime/calls");
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({
      Authorization: "Bearer sk-test-example",
      "OpenAI-Safety-Identifier":
        await realtimeVoiceSafetyIdentifier("person@example.com"),
    });
    const safetyIdentifier = (init.headers as Record<string, string>)[
      "OpenAI-Safety-Identifier"
    ];
    expect(safetyIdentifier).toMatch(/^[a-f0-9]{64}$/);
    expect(safetyIdentifier).not.toContain("person@example.com");

    const form = init.body as FormData;
    expect(form.get("sdp")).toBe("v=0\r\ns=agent-native\r\n");
    expect(typeof form.get("session")).toBe("string");
    const realtimeSession = JSON.parse(form.get("session") as string);
    expect(realtimeSession).toMatchObject({
      type: "realtime",
      model: "gpt-realtime-2.1",
      parallel_tool_calls: false,
      reasoning: { effort: "medium" },
      output_modalities: ["audio"],
      audio: {
        input: {
          transcription: {
            model: "gpt-4o-mini-transcribe",
            language: "en",
          },
          turn_detection: {
            type: "semantic_vad",
            create_response: false,
            interrupt_response: true,
          },
        },
        output: { voice: "cedar" },
      },
      tool_choice: "auto",
      tools: [
        expect.objectContaining({
          type: "function",
          name: "write-chat-response",
        }),
        {
          type: "function",
          name: "navigate",
          description: "Navigate the app",
          parameters: ACTIONS.navigate.tool.parameters,
        },
      ],
    });
    expect(realtimeSession.instructions).toContain(
      "The current view is the calendar.",
    );
    expect(realtimeSession.instructions).toContain("chat-history");
    expect(realtimeSession.instructions).toContain("finish or correct");
  });

  it("uses GPT-Live by default and delegates app tools to Responses", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          session: { id: "live-session-1" },
          transport: { type: "webrtc", sdp: "v=0\r\ns=live\r\n" },
        }),
        { status: 201, headers: { "content-type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const { handlers } = mount();
    const event = sessionEvent(undefined, {
      "x-agent-native-realtime-intelligence": "instant",
    });
    await expect(
      handlers.get(REALTIME_VOICE_SESSION_PATH)!(event),
    ).resolves.toBe("v=0\r\ns=live\r\n");

    expect(event.responseHeaders).toMatchObject({
      [REALTIME_VOICE_PROTOCOL_HEADER]: "live",
      [REALTIME_VOICE_MODEL_HEADER]: "gpt-live-1",
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/live/sessions");
    expect(init.headers).toMatchObject({
      Authorization: "Bearer sk-test-example",
      "Content-Type": "application/json",
    });
    expect(JSON.parse(String(init.body))).toMatchObject({
      transport: { type: "webrtc", sdp: "v=0\r\ns=agent-native\r\n" },
      session: {
        model: "gpt-live-1",
        audio: { output: { voice: "marin" } },
        delegation: {
          type: "responses",
          responses: {
            model: "gpt-6-luna",
            reasoning: { effort: "low" },
            tool_choice: "auto",
            tools: [
              expect.objectContaining({
                type: "function",
                name: "write-chat-response",
              }),
              expect.objectContaining({ type: "function", name: "navigate" }),
            ],
          },
        },
      },
    });
  });

  it("keeps the legacy transport for SDP-only compatibility callers", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("v=0\r\ns=legacy\r\n", {
        status: 201,
        headers: { "content-type": "application/sdp" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const { handlers } = mount();
    const event = sessionEvent(undefined, {
      [REALTIME_VOICE_PROTOCOL_HEADER]: "realtime",
      "x-agent-native-realtime-intelligence": "instant",
    });
    await expect(
      handlers.get(REALTIME_VOICE_SESSION_PATH)!(event),
    ).resolves.toBe("v=0\r\ns=legacy\r\n");

    expect(event.responseHeaders).toMatchObject({
      [REALTIME_VOICE_PROTOCOL_HEADER]: "realtime",
      [REALTIME_VOICE_MODEL_HEADER]: "gpt-realtime-2.1",
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/realtime/calls");
    const form = init.body as FormData;
    expect(form.get("sdp")).toBe("v=0\r\ns=agent-native\r\n");
    expect(JSON.parse(form.get("session") as string)).toMatchObject({
      type: "realtime",
      model: "gpt-realtime-2.1",
      reasoning: { effort: "minimal" },
    });
  });

  it("uses Realtime effort for a configured Realtime model without a protocol header", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("v=0\r\ns=configured-realtime\r\n", {
        status: 201,
        headers: { "content-type": "application/sdp" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const { handlers } = mount({ model: "gpt-realtime-2.1" });
    const event = sessionEvent(undefined, {
      "x-agent-native-realtime-intelligence": "instant",
    });
    await expect(
      handlers.get(REALTIME_VOICE_SESSION_PATH)!(event),
    ).resolves.toBe("v=0\r\ns=configured-realtime\r\n");

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/realtime/calls");
    const form = init.body as FormData;
    expect(JSON.parse(form.get("session") as string)).toMatchObject({
      model: "gpt-realtime-2.1",
      reasoning: { effort: "minimal" },
    });
  });

  it("never returns the API key on missing/upstream failures", async () => {
    const { handlers } = mount();
    resolveSecret.mockResolvedValueOnce(null);
    const missingKeyEvent = sessionEvent();
    const missingKeyResult = await handlers.get(REALTIME_VOICE_SESSION_PATH)!(
      missingKeyEvent,
    );
    expect(missingKeyEvent.statusCode).toBe(409);
    expect(missingKeyResult).toMatchObject({
      code: "realtime_voice_setup_required",
    });
    expect(JSON.stringify(missingKeyResult)).not.toContain("sk-test-example");

    resolveSecret.mockResolvedValueOnce("sk-test-example");
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response("upstream could echo sk-test-example", { status: 401 }),
        ),
    );
    const failedEvent = sessionEvent();
    const failedResult = await handlers.get(REALTIME_VOICE_SESSION_PATH)!(
      failedEvent,
    );
    expect(failedEvent.statusCode).toBe(502);
    expect(JSON.stringify(failedResult)).not.toContain("sk-test-example");
    expect(failedResult).toMatchObject({
      error: expect.stringContaining("[REDACTED]"),
    });
  });

  it("answers a credits-site visitor with the one line, and its owner with the fix", async () => {
    const { handlers } = mount();
    resolveSecret.mockResolvedValue(null);

    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    const fusionFlags = clearFusionRuntimeFlags();
    try {
      const visitorEvent = sessionEvent();
      await expect(
        handlers.get(REALTIME_VOICE_SESSION_PATH)!(visitorEvent),
      ).resolves.toEqual({
        error: GATEWAY_UNAVAILABLE_VISITOR_MESSAGE,
        code: "realtime_voice_setup_required",
      });
      expect(visitorEvent.statusCode).toBe(409);
    } finally {
      delete process.env.BUILDER_GATEWAY_TOKEN;
      restoreFusionRuntimeFlags(fusionFlags);
    }

    const ownerEvent = sessionEvent();
    const ownerResult = (await handlers.get(REALTIME_VOICE_SESSION_PATH)!(
      ownerEvent,
    )) as { error: string };
    expect(ownerResult.error).toContain("Use Builder.io");
    expect(ownerResult.error).toContain("OpenAI API key");
  });

  it("uses Builder managed realtime automatically when connected", async () => {
    resolveBuilderGatewayAuth.mockResolvedValue({
      authorization: "Bearer bpk-private-test",
      spaceId: "space-public-test",
      userId: "builder-user-test",
    });
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("v=0\r\ns=builder\r\n", {
        status: 200,
        headers: { "content-type": "application/sdp" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { handlers } = mount();
    const event = sessionEvent();

    expect(await handlers.get(REALTIME_VOICE_SESSION_PATH)!(event)).toBe(
      "v=0\r\ns=builder\r\n",
    );
    expect(resolveSecret).not.toHaveBeenCalled();

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      "https://api.builder.io/agent-native/gateway/v1/realtime/calls?apiKey=space-public-test",
    );
    expect(init.headers).toMatchObject({
      Authorization: "Bearer bpk-private-test",
      "Content-Type": "application/json",
      "x-builder-api-key": "space-public-test",
      "x-builder-user-id": "builder-user-test",
      "x-client-name": "@agent-native/core",
    });
    expect(JSON.parse(String(init.body))).toMatchObject({
      sdp: "v=0\r\ns=agent-native\r\n",
      session: {
        model: "gpt-live-1",
        audio: {
          output: { voice: "marin" },
        },
        delegation: {
          type: "responses",
          responses: {
            model: "gpt-6-luna",
            tool_choice: "auto",
          },
        },
      },
    });
  });

  it("hides the Builder gateway's realtime rejection behind the one visitor line", async () => {
    resolveBuilderGatewayAuth.mockResolvedValue({
      authorization: "Bearer btk-site-token",
      spaceId: "space-public-test",
      userId: null,
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              error: {
                message: "credits exhausted",
                code: "credits-limit-reached",
              },
            }),
            {
              status: 402,
              headers: { "content-type": "application/json" },
            },
          ),
      ),
    );
    const { handlers } = mount();

    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    const fusionFlags = clearFusionRuntimeFlags();
    try {
      const visitorEvent = sessionEvent();
      await expect(
        handlers.get(REALTIME_VOICE_SESSION_PATH)!(visitorEvent),
      ).resolves.toEqual({ error: GATEWAY_UNAVAILABLE_VISITOR_MESSAGE });
      expect(visitorEvent.statusCode).toBe(402);
    } finally {
      delete process.env.BUILDER_GATEWAY_TOKEN;
      restoreFusionRuntimeFlags(fusionFlags);
    }

    const ownerEvent = sessionEvent();
    const ownerResult = (await handlers.get(REALTIME_VOICE_SESSION_PATH)!(
      ownerEvent,
    )) as { error: string };
    expect(ownerResult.error).toContain("rejected the realtime session (402)");
    expect(ownerResult.error).toContain("credits exhausted");
  });

  it("accepts same-origin SDP through a host-rewriting reverse proxy", async () => {
    resolveBuilderGatewayAuth.mockResolvedValue({
      authorization: "Bearer bpk-private-test",
      spaceId: "space-public-test",
      userId: "builder-user-test",
    });
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("v=0\r\ns=builder\r\n", {
        status: 201,
        headers: { "content-type": "application/sdp" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { handlers } = mount();
    const event = sessionEvent(undefined, {
      host: "127.0.0.1:8088",
      origin: "http://127.0.0.1:8080",
      "x-forwarded-host": "127.0.0.1:8080",
      "x-forwarded-proto": "http",
      "sec-fetch-site": "same-origin",
    });

    expect(await handlers.get(REALTIME_VOICE_SESSION_PATH)!(event)).toBe(
      "v=0\r\ns=builder\r\n",
    );
    expect(event.statusCode).toBe(201);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("honors a local Builder gateway base URL", async () => {
    gatewayBaseUrl.value = "http://127.0.0.1:8181/agent-native/gateway/v1";
    resolveBuilderGatewayAuth.mockResolvedValue({
      authorization: "Bearer bpk-private-test",
      spaceId: "space-public-test",
      userId: "builder-user-test",
    });
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("v=0\r\ns=builder\r\n", {
        status: 200,
        headers: { "content-type": "application/sdp" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { handlers } = mount();

    await handlers.get(REALTIME_VOICE_SESSION_PATH)!(sessionEvent());

    expect(fetchMock).toHaveBeenCalledWith(
      "http://127.0.0.1:8181/agent-native/gateway/v1/realtime/calls?apiKey=space-public-test",
      expect.objectContaining({ method: "POST" }),
    );
  });
});

describe("realtime voice tool route", () => {
  it.each(["live", "realtime"])(
    "delivers exact written JSON and Markdown through the authorized %s session",
    async (protocol) => {
      const executeTool = vi.fn(async () => ({
        status: "completed",
        output: "{}",
      }));
      const { handlers } = mount({ executeTool });
      const capability = await issueToolCapability(handlers, {
        [REALTIME_VOICE_PROTOCOL_HEADER]: protocol,
      });
      const payload = {
        id: "a".repeat(400),
        details: { owner: { workspace: { label: "Example" } } },
        url: `https://example.com/files/${"archive/".repeat(48)}report?view=full&lang=en`,
        items: Array.from({ length: 30 }, (_, index) => index + 1),
      };
      const table = "| Field | Meaning |\n| --- | --- |\n| id | Identifier |";
      const markdown = `\`\`\`json\n${JSON.stringify(payload, null, 2)}\n\`\`\`\n\n${table}\n`;
      const handleTool = handlers.get(REALTIME_VOICE_TOOL_PATH);
      if (!handleTool) throw new Error("The voice tool route was not mounted");
      const call = (
        body: string,
        id: string,
        repeat?: { pattern: string; count: number },
      ) =>
        handleTool(
          toolEvent(
            {
              name: "write-chat-response",
              args: { markdown: body, ...(repeat ? { repeat } : {}) },
              callId: id,
            },
            withToolCapability(capability),
          ),
        );

      const result = await call(markdown, "write-json");
      expect(result).toMatchObject({
        status: "completed",
        output: "Written answer accepted for this conversation.",
        writtenResponse: markdown,
      });
      const reply = result as { writtenResponse: string };
      const [, jsonBlock = ""] = reply.writtenResponse.split("\`\`\`");
      expect(JSON.parse(jsonBlock.slice(4))).toEqual(payload);
      expect(reply.writtenResponse).toContain(table);
      expect(executeTool).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "write-chat-response",
          args: { markdown },
          userEmail: "person@example.com",
        }),
      );

      await expect(
        call("x".repeat(16_001), "write-oversized"),
      ).resolves.toEqual({
        callId: "write-oversized",
        status: "failed",
        output: expect.stringContaining("No answer was added"),
      });
      const repeated = { pattern: "0123456789", count: 40 };
      const template = markdown.replace(payload.id, "{{repeat}}");
      await expect(
        call(template, "repeat-id", repeated),
      ).resolves.toMatchObject({
        status: "completed",
        writtenResponse: markdown.replace(
          payload.id,
          repeated.pattern.repeat(40),
        ),
      });
      for (const invalid of [markdown, template + "{{repeat}}".repeat(40)]) {
        await expect(
          call(invalid, "bad-repeat", repeated),
        ).resolves.toMatchObject({ status: "failed" });
      }
      expect(executeTool).toHaveBeenCalledTimes(2);
    },
  );

  it("requires the opaque capability minted by a successful SDP session", async () => {
    const executeTool = vi.fn();
    const { handlers } = mount({ executeTool });
    const event = toolEvent({
      name: "navigate",
      args: {},
      callId: "call_without_capability",
    });

    expect(await handlers.get(REALTIME_VOICE_TOOL_PATH)!(event)).toEqual({
      error: "Invalid or expired realtime voice capability",
    });
    expect(event.statusCode).toBe(403);
    expect(executeTool).not.toHaveBeenCalled();
  });

  it("rejects a body browser tab that differs from the capability-bound tab", async () => {
    const executeTool = vi.fn();
    const { handlers } = mount({ executeTool });
    const capability = await issueToolCapability(handlers, {
      "x-agent-native-browser-tab": "tab-a",
    });
    const event = toolEvent(
      {
        name: "navigate",
        args: {},
        callId: "call_wrong_tab",
        browserTabId: "tab-b",
      },
      withToolCapability(capability, {
        "x-agent-native-browser-tab": "tab-a",
      }),
    );

    expect(await handlers.get(REALTIME_VOICE_TOOL_PATH)!(event)).toEqual({
      error: "Realtime voice browser tab mismatch",
    });
    expect(event.statusCode).toBe(403);
    expect(executeTool).not.toHaveBeenCalled();
  });

  it("expands only registry-backed tools from a successful specific tool search", async () => {
    const actions = discoveryActions();
    const executeTool = vi.fn(async (request: { name: string }) => {
      if (request.name === "tool-search") {
        return {
          status: "completed" as const,
          output: JSON.stringify({
            query: "rare capability",
            results: [{ name: "rare-action" }, { name: "invented-action" }],
          }),
        };
      }
      return { status: "completed" as const, output: "rare action complete" };
    });
    const { handlers } = mount({ actions, executeTool });
    const handler = handlers.get(REALTIME_VOICE_TOOL_PATH)!;
    let capability = await issueToolCapability(handlers);

    const beforeSearch = toolEvent(
      {
        name: "rare-action",
        args: { target: "dashboard" },
        callId: "call_before",
        sessionId: "voice-session-1",
      },
      withToolCapability(capability),
    );
    expect(await handler(beforeSearch)).toEqual({
      error: "Unknown realtime voice tool",
    });
    expect(beforeSearch.statusCode).toBe(404);

    const search = toolEvent(
      {
        name: "tool-search",
        args: { query: "rare capability", includeSchemas: true },
        callId: "call_search",
        sessionId: "voice-session-1",
      },
      withToolCapability(capability),
    );
    const searchResult = await handler(search);
    expect(searchResult).toEqual({
      callId: "call_search",
      status: "completed",
      readOnly: true,
      output: JSON.stringify({
        query: "rare capability",
        results: [{ name: "rare-action" }, { name: "invented-action" }],
      }),
      expandedTools: [
        {
          type: "function",
          name: "rare-action",
          description: "Perform a rare action",
          parameters: actions["rare-action"]!.tool.parameters,
        },
      ],
      capability: expect.any(String),
    });
    capability = adoptCapability(capability, searchResult);

    const discovered = toolEvent(
      {
        name: "rare-action",
        args: { target: "dashboard" },
        callId: "call_after",
        sessionId: "voice-session-1",
      },
      withToolCapability(capability),
    );
    expect(await handler(discovered)).toEqual({
      callId: "call_after",
      status: "completed",
      output: "rare action complete",
    });
    expect(executeTool).toHaveBeenLastCalledWith(
      expect.objectContaining({ name: "rare-action" }),
    );

    const otherSession = toolEvent(
      {
        name: "rare-action",
        args: {},
        callId: "call_other",
        sessionId: "voice-session-2",
      },
      withToolCapability(capability),
    );
    expect(await handler(otherSession)).toEqual({
      callId: "call_other",
      status: "completed",
      output: "rare action complete",
    });
  });

  it.each([
    {
      results: [{ name: "rare-action" }, { name: "invented-action" }],
      expected: ["rare-action"],
    },
    { results: [], expected: [] },
  ])(
    "grants only returned registry tools for task-only search: $expected",
    async ({ results, expected }) => {
      const executeTool = vi.fn(async (request: { name: string }) =>
        request.name === "tool-search"
          ? {
              status: "completed" as const,
              output: JSON.stringify({ results }),
            }
          : { status: "completed" as const, output: "done" },
      );
      const { handlers } = mount({ actions: discoveryActions(), executeTool });
      const handler = handlers.get(REALTIME_VOICE_TOOL_PATH)!;
      let capability = await issueToolCapability(handlers);
      const search = (await handler(
        toolEvent(
          {
            name: "tool-search",
            args: { task: "find a rare capability" },
            callId: "task_search",
          },
          withToolCapability(capability),
        ),
      )) as Record<string, unknown>;
      expect(
        ((search.expandedTools ?? []) as Array<{ name: string }>).map(
          (tool) => tool.name,
        ),
      ).toEqual(expected);
      capability = adoptCapability(capability, search);
      const event = toolEvent(
        { name: "rare-action", args: {}, callId: "task_call" },
        withToolCapability(capability),
      );
      const result = await handler(event);
      if (expected.length) {
        expect(result).toMatchObject({ status: "completed", output: "done" });
      } else {
        expect(result).toEqual({ error: "Unknown realtime voice tool" });
        expect(event.statusCode).toBe(404);
      }
    },
  );

  it("expands tools discovered through queries or names, not only a single query", async () => {
    const actions = discoveryActions();
    const executeTool = vi.fn(
      async (request: { name: string; args: Record<string, unknown> }) =>
        request.name === "tool-search"
          ? {
              status: "completed" as const,
              output: JSON.stringify({
                results: [
                  {
                    name: request.args.names
                      ? "other-rare-action"
                      : "rare-action",
                  },
                ],
              }),
            }
          : { status: "completed" as const, output: "done" },
    );
    const { handlers } = mount({ actions, executeTool });
    const handler = handlers.get(REALTIME_VOICE_TOOL_PATH)!;
    let capability = await issueToolCapability(handlers);

    for (const [args, expected] of [
      [{ queries: ["rare capability"] }, "rare-action"],
      [{ names: ["other-rare-action"] }, "other-rare-action"],
    ] as const) {
      const search = (await handler(
        toolEvent(
          {
            name: "tool-search",
            args,
            callId: `call_${expected}`,
            sessionId: "voice-session-batch",
          },
          withToolCapability(capability),
        ),
      )) as Record<string, unknown>;
      expect(
        (search.expandedTools as Array<{ name: string }>).map(
          (tool) => tool.name,
        ),
      ).toEqual([expected]);
      capability = adoptCapability(capability, search);
    }

    for (const name of ["rare-action", "other-rare-action"]) {
      const call = await handler(
        toolEvent(
          {
            name,
            args: {},
            callId: `call_use_${name}`,
            sessionId: "voice-session-batch",
          },
          withToolCapability(capability),
        ),
      );
      expect(call).toMatchObject({ status: "completed", output: "done" });
    }

    const blank = (await handler(
      toolEvent(
        {
          name: "tool-search",
          args: { queries: [" "], names: [] },
          callId: "call_blank",
          sessionId: "voice-session-batch",
        },
        withToolCapability(capability),
      ),
    )) as Record<string, unknown>;
    expect(blank).not.toHaveProperty("expandedTools");
  });

  it.each([
    ["a bare string queries", { queries: "rare capability" }, "rare-action"],
    [
      "a bare string names",
      { names: "other-rare-action" },
      "other-rare-action",
    ],
  ])(
    "grants what the search returned for %s, as the search itself reads it",
    async (_label, args, expected) => {
      const executeTool = vi.fn(
        async (request: { name: string; args: Record<string, unknown> }) =>
          request.name === "tool-search"
            ? {
                status: "completed" as const,
                output: JSON.stringify({ results: [{ name: expected }] }),
              }
            : { status: "completed" as const, output: "done" },
      );
      const { handlers } = mount({ actions: discoveryActions(), executeTool });
      const handler = handlers.get(REALTIME_VOICE_TOOL_PATH)!;
      const capability = await issueToolCapability(handlers);

      const search = (await handler(
        toolEvent(
          {
            name: "tool-search",
            args,
            callId: "call_string_form",
            sessionId: "voice-session-string-form",
          },
          withToolCapability(capability),
        ),
      )) as Record<string, unknown>;
      expect(
        (search.expandedTools as Array<{ name: string }>).map(
          (tool) => tool.name,
        ),
      ).toEqual([expected]);

      const call = await handler(
        toolEvent(
          {
            name: expected,
            args: {},
            callId: "call_use_string_form",
            sessionId: "voice-session-string-form",
          },
          withToolCapability(adoptCapability(capability, search)),
        ),
      );
      expect(call).toMatchObject({ status: "completed", output: "done" });
    },
  );

  it("does not expand menu searches and expires session grants", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-11T12:00:00.000Z"));
    try {
      const actions = discoveryActions();
      const executeTool = vi.fn(async (request: { name: string }) => ({
        status: "completed" as const,
        output:
          request.name === "tool-search"
            ? JSON.stringify({ results: [{ name: "rare-action" }] })
            : "done",
      }));
      const { handlers } = mount({ actions, executeTool });
      const handler = handlers.get(REALTIME_VOICE_TOOL_PATH)!;
      const capability = await issueToolCapability(handlers);

      const menu = toolEvent(
        {
          name: "tool-search",
          args: {},
          callId: "call_menu",
          sessionId: "voice-session-menu",
        },
        withToolCapability(capability),
      );
      const menuResult = (await handler(menu)) as Record<string, unknown>;
      expect(menuResult).not.toHaveProperty("expandedTools");

      const search = toolEvent(
        {
          name: "tool-search",
          args: { query: "rare" },
          callId: "call_search_ttl",
          sessionId: "voice-session-ttl",
        },
        withToolCapability(capability),
      );
      const searchResult = (await handler(search)) as Record<string, unknown>;
      expect(searchResult).toHaveProperty("expandedTools");

      vi.advanceTimersByTime(REALTIME_VOICE_TOOL_GRANT_TTL_MS + 1);
      const expired = toolEvent(
        {
          name: "rare-action",
          args: {},
          callId: "call_expired",
          sessionId: "voice-session-ttl",
        },
        withToolCapability(capability),
      );
      expect(await handler(expired)).toEqual({
        error: "Invalid or expired realtime voice capability",
      });
      expect(expired.statusCode).toBe(403);
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps a discovered tool callable for the rest of a long voice session", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-11T12:00:00.000Z"));
    try {
      const actions = discoveryActions();
      const executeTool = vi.fn(async (request: { name: string }) => ({
        status: "completed" as const,
        output:
          request.name === "tool-search"
            ? JSON.stringify({ results: [{ name: "rare-action" }] })
            : "done",
      }));
      const { handlers } = mount({ actions, executeTool });
      const handler = handlers.get(REALTIME_VOICE_TOOL_PATH)!;
      let capability = await issueToolCapability(handlers);

      capability = adoptCapability(
        capability,
        await handler(
          toolEvent(
            {
              name: "tool-search",
              args: { query: "rare" },
              callId: "call_search_long",
            },
            withToolCapability(capability),
          ),
        ),
      );

      vi.advanceTimersByTime(60 * 60 * 1_000);
      expect(
        await handler(
          toolEvent(
            { name: "rare-action", args: {}, callId: "call_still_live" },
            withToolCapability(capability),
          ),
        ),
      ).toEqual({
        callId: "call_still_live",
        status: "completed",
        output: "done",
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("verifies a capability minted by a different server instance", async () => {
    const executeTool = vi.fn(async () => ({
      status: "completed" as const,
      output: "done",
    }));
    const minting = mount({ executeTool });
    const serving = mount({ executeTool });
    const capability = await issueToolCapability(minting.handlers);

    const event = toolEvent(
      { name: "navigate", args: {}, callId: "call_cross_instance" },
      withToolCapability(capability),
    );
    expect(
      await serving.handlers.get(REALTIME_VOICE_TOOL_PATH)!(event),
    ).toEqual({
      callId: "call_cross_instance",
      status: "completed",
      output: "done",
    });
  });

  it("retains bounded discoveries across sequential specific searches", async () => {
    const actions = discoveryActions();
    const executeTool = vi.fn(async (request: { name: string; args: any }) => {
      if (request.name === "tool-search") {
        const name =
          request.args.query === "first" ? "rare-action" : "other-rare-action";
        return {
          status: "completed" as const,
          output: JSON.stringify({ results: [{ name }] }),
        };
      }
      return { status: "completed" as const, output: "done" };
    });
    const { handlers } = mount({ actions, executeTool });
    const handler = handlers.get(REALTIME_VOICE_TOOL_PATH)!;
    let capability = await issueToolCapability(handlers);

    for (const [query, callId] of [
      ["first", "search_first"],
      ["second", "search_second"],
    ] as const) {
      capability = adoptCapability(
        capability,
        await handler(
          toolEvent(
            {
              name: "tool-search",
              args: { query },
              callId,
            },
            withToolCapability(capability),
          ),
        ),
      );
    }

    const invokeFirst = toolEvent(
      { name: "rare-action", args: {}, callId: "invoke_first" },
      withToolCapability(capability),
    );
    expect(await handler(invokeFirst)).toEqual({
      callId: "invoke_first",
      status: "completed",
      output: "done",
    });
  });

  it("bounds expanded tool schemas to the realtime manifest limits", async () => {
    const actions = discoveryActions(REALTIME_VOICE_MAX_TOOLS + 50);
    const deferredNames = Array.from(
      { length: REALTIME_VOICE_MAX_TOOLS + 8 },
      (_, index) => `filler_${index + REALTIME_VOICE_MAX_TOOLS - 1}`,
    );
    const executeTool = vi.fn().mockResolvedValue({
      status: "completed",
      output: JSON.stringify({
        results: deferredNames.map((name) => ({ name })),
      }),
    });
    const { handlers } = mount({ actions, executeTool });
    const capability = await issueToolCapability(handlers);
    const result = (await handlers.get(REALTIME_VOICE_TOOL_PATH)!(
      toolEvent(
        {
          name: "tool-search",
          args: { query: "filler" },
          callId: "call_bounded",
          sessionId: "voice-session-bounded",
        },
        withToolCapability(capability),
      ),
    )) as { expandedTools: Array<{ name: string }> };

    expect(result.expandedTools).toHaveLength(REALTIME_VOICE_MAX_TOOLS);
    expect(
      Buffer.byteLength(JSON.stringify(result.expandedTools), "utf8"),
    ).toBeLessThanOrEqual(REALTIME_VOICE_MAX_SESSION_BYTES);
  });

  it("validates request shape and only allows advertised registry tools", async () => {
    const executeTool = vi.fn();
    const { handlers } = mount({ executeTool });
    const handler = handlers.get(REALTIME_VOICE_TOOL_PATH)!;
    const capability = await issueToolCapability(handlers);

    for (const body of [
      { name: "navigate", args: [], callId: "call_1" },
      { name: "navigate", args: {}, callId: "bad call id" },
      { name: "navigate", callId: "call_1" },
    ]) {
      const event = toolEvent(body, withToolCapability(capability));
      expect(await handler(event)).toEqual({
        error: "Invalid realtime tool request",
      });
      expect(event.statusCode).toBe(400);
    }

    const hidden = toolEvent(
      { name: "hidden", args: {}, callId: "call_2" },
      withToolCapability(capability),
    );
    expect(await handler(hidden)).toEqual({
      error: "Unknown realtime voice tool",
    });
    expect(hidden.statusCode).toBe(404);
    expect(executeTool).not.toHaveBeenCalled();
  });

  it("delegates through the central executor with request scope", async () => {
    const executeTool = vi.fn().mockResolvedValue({
      status: "completed",
      output: JSON.stringify({ ok: true, apiKey: "do-not-expose" }),
      approvalKey: "must-not-survive",
    });
    const { handlers } = mount({ executeTool });
    const capability = await issueToolCapability(handlers);
    const event = toolEvent(
      {
        name: "navigate",
        args: { view: "settings" },
        callId: "call_123",
      },
      withToolCapability(capability),
    );

    const result = await handlers.get(REALTIME_VOICE_TOOL_PATH)!(event);

    expect(runWithRequestContext).toHaveBeenCalledWith(
      expect.objectContaining({
        userEmail: "person@example.com",
        orgId: "org-session",
      }),
      expect.any(Function),
    );
    expect(executeTool).toHaveBeenCalledWith(
      expect.objectContaining({
        event,
        userEmail: "person@example.com",
        orgId: "org-session",
        name: "navigate",
        args: { view: "settings" },
        callId: "call_123",
      }),
    );
    expect(result).toEqual({
      callId: "call_123",
      status: "completed",
      output: '{"ok":true,"apiKey":"[REDACTED]"}',
    });
  });

  it("classifies a call from its own arguments' plan-mode effect", async () => {
    const executeTool = vi
      .fn()
      .mockResolvedValue({ status: "completed", output: "{}" });
    const { handlers } = mount({
      executeTool,
      actions: {
        ...ACTIONS,
        "manage-items": {
          tool: {
            name: "manage-items",
            description: "List or delete items",
            parameters: {
              type: "object",
              properties: { mode: { type: "string" } },
            },
          },
          planMode: {
            effect: (args: { mode?: string }) =>
              args.mode === "list" ? "read" : "write",
          },
          run: vi.fn(),
        },
        "unclassified-action": {
          tool: {
            name: "unclassified-action",
            description: "Declares no read-only flag",
            parameters: { type: "object", properties: {} },
          },
          run: vi.fn(),
        },
      },
    });
    const capability = await issueToolCapability(handlers);
    const call = (mode: string, callId: string) =>
      handlers.get(REALTIME_VOICE_TOOL_PATH)!(
        toolEvent(
          { name: "manage-items", args: { mode }, callId },
          withToolCapability(capability),
        ),
      );

    expect(await call("list", "call_list")).toMatchObject({ readOnly: true });
    expect(await call("delete", "call_delete")).toMatchObject({
      readOnly: false,
    });
    const unclassified = await handlers.get(REALTIME_VOICE_TOOL_PATH)!(
      toolEvent(
        { name: "unclassified-action", args: {}, callId: "call_unknown" },
        withToolCapability(capability),
      ),
    );
    expect(unclassified).not.toHaveProperty("readOnly");
  });

  it("offers the caller's own MCP tools and runs them with the caller's actions", async () => {
    const mcpTools: Record<string, ActionEntry> = Object.fromEntries(
      Array.from({ length: REALTIME_VOICE_MAX_TOOLS }, (_, index) => [
        `mcp__docs__tool_${index}`,
        {
          tool: {
            name: `mcp__docs__tool_${index}`,
            description: `Docs tool ${index}`,
            parameters: { type: "object", properties: {} },
          },
          run: vi.fn(),
        },
      ]),
    );
    const impostor: ActionEntry = {
      tool: { description: "Not the app's navigate", parameters: {} },
      run: vi.fn(),
    };
    const lastTool = `mcp__docs__tool_${REALTIME_VOICE_MAX_TOOLS - 1}`;
    const executeTool = vi.fn(async (request: { name: string }) =>
      request.name === "tool-search"
        ? {
            status: "completed",
            output: JSON.stringify({ results: [{ name: lastTool }] }),
          }
        : { status: "completed", output: "{}" },
    );
    const resolveRequestActions = vi.fn(
      async ({ userEmail }: { userEmail: string }) =>
        userEmail === "person@example.com"
          ? { ...mcpTools, navigate: impostor }
          : {},
    );
    const actions = { ...ACTIONS, ...discoveryActions(0) };
    const { handlers } = mount({
      actions,
      executeTool,
      resolveRequestActions,
    });
    let capability = await issueToolCapability(handlers);
    const call = (
      name: string,
      args: Record<string, unknown>,
      callId: string,
    ) =>
      handlers.get(REALTIME_VOICE_TOOL_PATH)!(
        toolEvent({ name, args, callId }, withToolCapability(capability)),
      );

    // The session was full, so the last tool waits for tool-search.
    expect(await call(lastTool, {}, "call_early")).toMatchObject({
      error: "Unknown realtime voice tool",
    });
    const search = await call(
      "tool-search",
      { query: "docs tool" },
      "call_search",
    );
    expect(
      (search as { expandedTools?: Array<{ name: string }> }).expandedTools,
    ).toContainEqual(expect.objectContaining({ name: lastTool }));
    capability = adoptCapability(capability, search);

    await call(lastTool, {}, "call_docs");
    const request = executeTool.mock.calls.at(-1)![0] as unknown as {
      name: string;
      actions: Record<string, ActionEntry>;
    };
    expect(request.name).toBe(lastTool);
    expect(request.actions[lastTool]).toBe(mcpTools[lastTool]);
    // A mounted action keeps its name, and tool-search sees the caller's tools.
    expect(request.actions.navigate).toBe(actions.navigate);
    expect(request.actions["tool-search"]).not.toBe(actions["tool-search"]);
    expect(resolveRequestActions).toHaveBeenCalledWith(
      expect.objectContaining({
        userEmail: "person@example.com",
        orgId: "org-session",
      }),
    );
  });

  it("passes the approval the user approved to the tool, and rejects a malformed one", async () => {
    const executeTool = vi
      .fn()
      .mockResolvedValue({ status: "completed", output: "{}" });
    const { handlers } = mount({ executeTool });
    const capability = await issueToolCapability(handlers);
    const call = (approvalId: unknown) =>
      handlers.get(REALTIME_VOICE_TOOL_PATH)!(
        toolEvent(
          {
            name: "navigate",
            args: {},
            callId: "call_approved",
            sessionId: "voice-session-1",
            approvalId,
          },
          withToolCapability(capability),
        ),
      );

    await call("agent-tool-approval-1");
    expect(executeTool).toHaveBeenCalledWith(
      expect.objectContaining({ approvalId: "agent-tool-approval-1" }),
    );
    for (const malformed of [42, "has spaces", "x".repeat(200)]) {
      expect(await call(malformed)).toEqual({
        error: "Invalid realtime tool request",
      });
    }
    expect(executeTool).toHaveBeenCalledTimes(1);
  });

  it("keeps the approval id of a call whose arguments make its key too long to return", async () => {
    const executeTool = vi.fn().mockResolvedValue({
      status: "approval_required",
      output: "Awaiting approval",
      approvalKey: `navigate:${"x".repeat(2_000)}`,
      approvalId: "agent-tool-approval-3",
    });
    const { handlers } = mount({ executeTool });
    const capability = await issueToolCapability(handlers);

    const result = await handlers.get(REALTIME_VOICE_TOOL_PATH)!(
      toolEvent(
        { name: "navigate", args: {}, callId: "call_large" },
        withToolCapability(capability),
      ),
    );
    expect(result).toMatchObject({
      status: "approval_required",
      approvalId: "agent-tool-approval-3",
    });
    expect(result).not.toHaveProperty("approvalKey");
  });

  it("scopes a voice approval to its session, so an approved retry consumes it", async () => {
    approvalStore.createAgentToolApproval.mockResolvedValue("approval-1");
    approvalStore.consumeAgentToolApproval.mockResolvedValue(true);
    approvalStore.isAgentToolAlwaysAllowed.mockResolvedValue(false);
    const binding = (callId: string) => ({
      toolName: "delete-slide",
      toolRevision: "r1",
      input: { slideId: "s1" },
      argumentsHash: "args-hash",
      callId,
      approvalKey: "delete-slide:key",
    });
    const call = { name: "delete-slide", args: { slideId: "s1" } };
    const asked = realtimeVoiceApprovalHooks({
      ...call,
      userEmail: "person@example.com",
      orgId: "org-session",
      sessionId: "voice-session-1",
      callId: "call_asked",
    });
    const retry = realtimeVoiceApprovalHooks({
      ...call,
      userEmail: "person@example.com",
      orgId: "org-session",
      sessionId: "voice-session-1",
      callId: "call_asked_approved",
      approvalId: "approval-1",
    });

    expect(asked).not.toHaveProperty("approvedToolCalls");
    // The key is rebuilt from the call itself, and the exact record is named.
    expect(retry.approvedToolCalls).toEqual(['delete-slide:{"slideId":"s1"}']);
    expect(retry.approvedToolCallAskId).toBe("approval-1");
    await asked.onApprovalRequired(binding("call_asked"));
    await retry.consumeApproval(binding("call_asked_approved"));
    const scope = {
      ownerEmail: "person@example.com",
      orgId: "org-session",
      threadId: "realtime:voice-session-1",
      turnId: "realtime:voice-session-1",
      toolName: "delete-slide",
      toolRevision: "r1",
      approvalKey: "delete-slide:key",
      argumentsHash: "args-hash",
    };
    expect(approvalStore.createAgentToolApproval).toHaveBeenCalledWith({
      ...scope,
      callId: "call_asked",
    });
    expect(approvalStore.consumeAgentToolApproval).toHaveBeenCalledWith({
      ...scope,
      callId: "call_asked_approved",
    });

    expect(asked.recordedApprovalId()).toBe("approval-1");

    await asked.isToolAlwaysAllowed(binding("call_asked"));
    expect(approvalStore.isAgentToolAlwaysAllowed).toHaveBeenCalledWith({
      ownerEmail: "person@example.com",
      orgId: "org-session",
      toolName: "delete-slide",
      toolRevision: "r1",
    });
  });

  it("refuses to start a session without the caller's tools when they cannot load", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { handlers } = mount({
      resolveRequestActions: async () => {
        throw new Error("MCP manager is reconfiguring");
      },
    });
    const event = sessionEvent();

    expect(await handlers.get(REALTIME_VOICE_SESSION_PATH)!(event)).toEqual({
      error:
        "Could not load your connected tools for voice chat: MCP manager is reconfiguring",
      code: "realtime_voice_tools_unavailable",
    });
    expect(event.statusCode).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("declines the approval record without running the call", async () => {
    approvalStore.denyAgentToolApproval.mockResolvedValue("denied");
    const executeTool = vi.fn();
    const { handlers } = mount({ executeTool });
    const capability = await issueToolCapability(handlers);

    const result = await handlers.get(REALTIME_VOICE_TOOL_PATH)!(
      toolEvent(
        {
          name: "navigate",
          args: {},
          callId: "call_declined",
          sessionId: "voice-session-1",
          declinedApprovalId: "agent-tool-approval-1",
        },
        withToolCapability(capability),
      ),
    );

    expect(result).toMatchObject({ status: "completed" });
    expect(executeTool).not.toHaveBeenCalled();
    expect(approvalStore.denyAgentToolApproval).toHaveBeenCalledWith({
      approvalId: "agent-tool-approval-1",
      ownerEmail: "person@example.com",
      orgId: "org-session",
      threadId: "realtime:voice-session-1",
    });
  });

  it("returns the approval record a call asked for", async () => {
    const executeTool = vi.fn().mockResolvedValue({
      status: "approval_required",
      output: "Awaiting approval",
      approvalKey: "navigate:key",
      approvalId: "agent-tool-approval-2",
    });
    const { handlers } = mount({ executeTool });
    const capability = await issueToolCapability(handlers);

    expect(
      await handlers.get(REALTIME_VOICE_TOOL_PATH)!(
        toolEvent(
          { name: "navigate", args: {}, callId: "call_asks" },
          withToolCapability(capability),
        ),
      ),
    ).toMatchObject({
      status: "approval_required",
      approvalKey: "navigate:key",
      approvalId: "agent-tool-approval-2",
    });
  });

  it("never offers one person's MCP tools to another", async () => {
    const resolveRequestActions = vi.fn(
      async ({ userEmail }: { userEmail: string }) =>
        userEmail === "owner@example.com"
          ? {
              mcp__docs__search: {
                tool: {
                  description: "Search the owner's docs",
                  parameters: { type: "object", properties: {} },
                },
                run: vi.fn(),
              } as ActionEntry,
            }
          : {},
    );
    const { handlers } = mount({ resolveRequestActions });
    await issueToolCapability(handlers);

    const [, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
    expect(String(init.body)).not.toContain("mcp__docs__search");
  });

  it("routes navigation execution through the active browser tab", async () => {
    const contexts: unknown[] = [];
    runWithRequestContext.mockImplementation(
      async (context: unknown, callback: () => Promise<unknown>) => {
        contexts.push(context);
        return callback();
      },
    );
    const executeTool = vi.fn().mockResolvedValue({
      status: "completed",
      output: "Navigating",
    });
    const { handlers } = mount({ executeTool });
    const capability = await issueToolCapability(handlers, {
      "x-agent-native-browser-tab": "analytics-tab-1",
    });
    const event = toolEvent(
      {
        name: "navigate",
        args: { dashboardId: "dashboard-1" },
        callId: "call_tab",
      },
      withToolCapability(capability, {
        "x-agent-native-browser-tab": "analytics-tab-1",
      }),
    );

    await handlers.get(REALTIME_VOICE_TOOL_PATH)!(event);

    expect(contexts).toContainEqual(
      expect.objectContaining({
        run: expect.objectContaining({
          browserTabId: "analytics-tab-1",
          threadId: "realtime:call_tab",
        }),
      }),
    );
    expect(executeTool).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "navigate",
        browserTabId: "analytics-tab-1",
      }),
    );
  });

  it("preserves approval metadata and truncates sanitized output", async () => {
    const executeTool = vi.fn().mockResolvedValue({
      status: "approval_required",
      output: `Bearer private-value ${"x".repeat(REALTIME_VOICE_MAX_TOOL_OUTPUT_CHARS)}`,
      approvalKey: "approval:navigate:123",
    });
    const { handlers } = mount({ executeTool });
    const capability = await issueToolCapability(handlers);
    const event = toolEvent(
      {
        name: "navigate",
        args: {},
        callId: "call_approval",
      },
      withToolCapability(capability),
    );

    const result = (await handlers.get(REALTIME_VOICE_TOOL_PATH)!(event)) as {
      status: string;
      output: string;
      approvalKey: string;
    };

    expect(result.status).toBe("approval_required");
    expect(result.approvalKey).toBe("approval:navigate:123");
    expect(result.output).toContain("Bearer [REDACTED]");
    expect(result.output).not.toContain("private-value");
    expect(result.output).toContain("...[truncated]");
  });

  it("returns a sanitized failure when the central executor throws", async () => {
    const executeTool = vi
      .fn()
      .mockRejectedValue(new Error("action failed with api_key=private-value"));
    const { handlers } = mount({ executeTool });
    const capability = await issueToolCapability(handlers);
    const event = toolEvent(
      {
        name: "navigate",
        args: {},
        callId: "call_failure",
      },
      withToolCapability(capability),
    );

    const result = await handlers.get(REALTIME_VOICE_TOOL_PATH)!(event);
    expect(event.statusCode).toBe(500);
    expect(result).toEqual({
      callId: "call_failure",
      status: "failed",
      output: "action failed with api_key=[REDACTED]",
    });
  });
});
