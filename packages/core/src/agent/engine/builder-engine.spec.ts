import { createServer } from "node:http";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import * as captureErrorModule from "../../server/capture-error.js";
import { captureException } from "../../tracking/error-capture.js";
import {
  registerTrackingProvider,
  unregisterTrackingProvider,
} from "../../tracking/registry.js";
import type { TrackingEvent } from "../../tracking/types.js";
import { BUILDER_CLAUDE_SONNET_MODEL_ID } from "../model-config.js";
import { normalizeModelForEngine } from "../model-version.js";
import { isRetryableError } from "../production-agent.js";
import {
  BUILDER_CAPABILITIES,
  BUILDER_DEFAULT_MODEL,
  createBuilderEngine,
} from "./builder-engine.js";
import { GATEWAY_UNAVAILABLE_VISITOR_MESSAGE } from "./credential-errors.js";
import { DEFAULT_BUILDER_MAX_OUTPUT_TOKENS } from "./output-tokens.js";
import { PRIVATE_COMPLETION_ERROR_MESSAGE } from "./private-completion-error.js";
import { SYSTEM_PROMPT_CACHE_SPLIT } from "./prompt-cache.js";
import { EngineError, type EngineStreamOptions } from "./types.js";

const credentialState = vi.hoisted(() => ({
  builderPrivateKey: "bpk-test" as string | null,
  builderPublicKey: "space-test" as string | null,
  builderUserId: "builder-user-123" as string | null,
  builderOrgName: null as string | null,
  lane: "identity" as "identity" | "gateway-deploy" | null,
  recordBuilderGatewayAuthFailure: vi.fn(async () => {}),
  sendBuilderCreditLimitNotice: vi.fn(async () => {}),
  clearBuilderCreditLimitNotice: vi.fn(async () => {}),
}));

const oauthState = vi.hoisted(() => ({
  ownerEmail: undefined as string | undefined,
  orgId: undefined as string | undefined,
  accessToken: null as string | null,
  scope: undefined as "user" | "org" | undefined,
  stored: false,
  resolveAccess: vi.fn(),
  resolveAccessState: vi.fn(),
  hasSession: vi.fn(),
  markReconnect: vi.fn(async () => {}),
}));

const AGENT_NATIVE_UPGRADE_URL =
  "https://builder.io/account/subscription?signupSource=agent-native&agentNativeConnectSource=gateway_quota_upgrade&agentNativeFlow=connect_llm&framework=agent-native&utm_source=agent-native&utm_medium=product&utm_campaign=onboarding&utm_content=gateway_quota_upgrade";

// Mock the credential provider so tests do not hit the DB (app_secrets table).
vi.mock("../../server/credential-provider.js", async (importOriginal) => {
  const original =
    (await importOriginal()) as typeof import("../../server/credential-provider.js");
  return {
    ...original,
    resolveBuilderCredential: vi.fn(async (key: string) => {
      if (key === "BUILDER_PRIVATE_KEY")
        return credentialState.builderPrivateKey;
      if (key === "BUILDER_PUBLIC_KEY") return credentialState.builderPublicKey;
      if (key === "BUILDER_USER_ID") return credentialState.builderUserId;
      if (key === "BUILDER_ORG_NAME") return credentialState.builderOrgName;
      return null;
    }),
    resolveBuilderGatewayCredentialsDetailed: vi.fn(async () => ({
      privateKey: credentialState.builderPrivateKey,
      publicKey: credentialState.builderPublicKey,
      userId: credentialState.builderUserId,
      orgName: credentialState.builderOrgName,
      orgKind: null,
      subscription: null,
      subscriptionLevel: null,
      subscriptionName: null,
      isEnterprise: null,
      isFreeAccount: null,
      source: credentialState.builderPrivateKey ? ("user" as const) : null,
      lookupFailed: false,
      lane: credentialState.lane,
    })),
    clearBuilderGatewayAuthFailure: vi.fn(async () => {}),
    resolveBuilderAuthHeader: vi.fn(async () => {
      const key = credentialState.builderPrivateKey;
      return key ? `Bearer ${key}` : null;
    }),
    recordBuilderGatewayAuthFailure:
      credentialState.recordBuilderGatewayAuthFailure,
  };
});

vi.mock("../../server/builder-oauth.js", () => ({
  BUILDER_OAUTH_SCOPE: "builder:ai:invoke",
  resolveBuilderOAuthRequestAccessState: oauthState.resolveAccessState,
  markBuilderOAuthReconnectRequired: oauthState.markReconnect,
}));

vi.mock("../../server/request-context.js", () => ({
  getRequestContext: vi.fn(() => undefined),
  getRequestOrgId: vi.fn(() => oauthState.orgId),
  getRequestRunContext: vi.fn(() => undefined),
  getRequestUserEmail: vi.fn(() => oauthState.ownerEmail),
}));

vi.mock("../../usage/builder-credit-notice.js", () => ({
  clearBuilderCreditLimitNotice: credentialState.clearBuilderCreditLimitNotice,
  sendBuilderCreditLimitNotice: credentialState.sendBuilderCreditLimitNotice,
}));

async function collectEvents(iterable: AsyncIterable<any>) {
  const events: any[] = [];
  for await (const e of iterable) events.push(e);
  return events;
}

function jsonlResponse(events: unknown[]): Response {
  const body = events.map((e) => JSON.stringify(e)).join("\n") + "\n";
  const encoded = new TextEncoder().encode(body);
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoded);
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { "Content-Type": "application/jsonl" },
  });
}

function jsonErrorResponse(
  status: number,
  body: unknown,
  headers?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeTool(name: string) {
  return {
    name,
    description: name,
    inputSchema: { type: "object", properties: {} },
  };
}

const BASE_OPTS: EngineStreamOptions = {
  model: BUILDER_CLAUDE_SONNET_MODEL_ID,
  systemPrompt: "You are helpful.",
  messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
  tools: [],
  abortSignal: new AbortController().signal,
};

describe("createBuilderEngine", () => {
  it.each([
    { reason: "error", level: "error" },
    { reason: "invalid_request", level: "warn" },
  ] as const)(
    "logs safe diagnostics for streamed $reason credit errors",
    async ({ reason, level }) => {
      const log = vi.spyOn(console, level).mockImplementation(() => {});
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          jsonlResponse([
            {
              type: "stop",
              reason,
              code: "credits-limit-daily",
              requestId: "req-credit",
            },
          ]),
        ),
      );
      const events = await collectEvents(
        createBuilderEngine().stream(BASE_OPTS),
      );
      expect(events.find((event) => event.type === "stop")).toMatchObject({
        errorCode: "credits-limit-daily",
        providerRetryable: false,
      });
      expect(log).toHaveBeenCalledWith(
        expect.stringContaining(`stop reason=${reason}`),
      );
      expect(log).toHaveBeenCalledWith(
        expect.stringContaining("requestId=req-credit"),
      );
    },
  );

  it("captures no-detail streamed credit errors without provider text", async () => {
    const capture = vi
      .spyOn(captureErrorModule, "captureError")
      .mockReturnValue(undefined);
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "error",
            code: "credits-limit-daily",
            requestId: "req-credit",
          },
        ]),
      ),
    );
    await collectEvents(createBuilderEngine().stream(BASE_OPTS));
    expect(capture).toHaveBeenCalledWith(
      expect.objectContaining({ name: "BuilderGatewayNoDetailError" }),
      expect.objectContaining({ errorMessagePolicy: "omit" }),
    );
  });

  beforeEach(() => {
    credentialState.builderPrivateKey = "bpk-test";
    credentialState.builderPublicKey = "space-test";
    credentialState.builderUserId = "builder-user-123";
    credentialState.builderOrgName = null;
    credentialState.lane = "identity";
    credentialState.recordBuilderGatewayAuthFailure.mockClear();
    credentialState.sendBuilderCreditLimitNotice.mockClear();
    credentialState.clearBuilderCreditLimitNotice.mockClear();
    oauthState.ownerEmail = undefined;
    oauthState.orgId = undefined;
    oauthState.accessToken = null;
    oauthState.scope = undefined;
    oauthState.stored = false;
    oauthState.resolveAccess.mockReset().mockImplementation(async () =>
      oauthState.accessToken
        ? {
            accessToken: oauthState.accessToken,
            ownerEmail: oauthState.ownerEmail,
            scopes: ["builder:ai:invoke"],
            scope: oauthState.scope,
          }
        : null,
    );
    oauthState.resolveAccessState
      .mockReset()
      .mockImplementation(async (input) => {
        if (!oauthState.stored) return { kind: "not_connected" };
        const access = await oauthState.resolveAccess(input);
        return access ? { kind: "available", access } : { kind: "unusable" };
      });
    oauthState.hasSession
      .mockReset()
      .mockImplementation(async () => oauthState.stored);
    oauthState.markReconnect.mockClear();
    vi.stubEnv("BUILDER_PRIVATE_KEY", "bpk-test");
    vi.stubEnv("BUILDER_PUBLIC_KEY", "space-test");
    vi.stubEnv("BUILDER_USER_ID", "builder-user-123");
    vi.stubEnv("BUILDER_GATEWAY_BASE_URL", "https://test.example/gateway/v1");
    vi.stubEnv("AGENT_PROMPT_CACHE_TTL", "1h");
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("runs a model its list lacks as itself, and still upgrades a retired one", () => {
    const engine = createBuilderEngine();
    expect(engine.supportedModels).not.toContain("gemini-5-nova");
    expect(normalizeModelForEngine(engine, "gemini-5-nova")).toBe(
      "gemini-5-nova",
    );
    expect(normalizeModelForEngine(engine, "claude-sonnet-5")).toBe(
      "claude-sonnet-5-5",
    );
  });

  it("moves a saved DeepSeek V4 Pro selection the gateway rejects to the default", () => {
    const engine = createBuilderEngine();
    expect(normalizeModelForEngine(engine, "deepseek-v4-pro")).toBe(
      BUILDER_DEFAULT_MODEL,
    );
    expect(
      normalizeModelForEngine(
        {
          name: "ai-sdk:openrouter",
          defaultModel: BUILDER_DEFAULT_MODEL,
          supportedModels: [BUILDER_DEFAULT_MODEL],
          acceptsCustomModels: true,
        },
        "deepseek-v4-pro",
      ),
    ).toBe("deepseek-v4-pro");
  });

  it("exposes metadata matching the gateway catalog", () => {
    const engine = createBuilderEngine();
    expect(engine.name).toBe("builder");
    expect(engine.defaultModel).toBe(BUILDER_DEFAULT_MODEL);
    expect(engine.capabilities).toMatchObject(BUILDER_CAPABILITIES);
    expect(engine.supportedModels).toContain(BUILDER_CLAUDE_SONNET_MODEL_ID);
    expect(engine.supportedModels).toContain("auto");
    expect(engine.supportedModels).toContain("claude-haiku-5-5");
    expect(engine.supportedModels).toContain("claude-sonnet-5-5");
    expect(engine.supportedModels).toContain("claude-opus-5-5");
    expect(engine.supportedModels).toContain("gpt-6-2-sol");
    expect(engine.supportedModels).toContain("gpt-5-4");
    expect(engine.supportedModels).toContain("gpt-5-5");
    expect(engine.supportedModels).toContain("gpt-5-4-mini");
    expect(engine.supportedModels).toContain("gpt-6-1-terra");
    expect(engine.supportedModels).toContain("gpt-6-luna");
    for (const gemini4 of [
      "gemini-4-hydrogen",
      "gemini-4-neon",
      "gemini-4-argon",
      "gemini-4-carbon",
    ]) {
      expect(engine.supportedModels).toContain(gemini4);
    }
    expect(engine.supportedModels).not.toContain("gemini-3-1-pro");
    expect(engine.supportedModels).not.toContain("gemini-3-8-flash");
    expect(engine.supportedModels).not.toContain("gpt-6-1-sol");
    expect(engine.supportedModels).not.toContain("claude-opus-4-7");
    expect(engine.supportedModels).not.toContain("gpt-5-6-luna");
    expect(engine.supportedModels).not.toContain("claude-opus-4-8");
    expect(engine.supportedModels).not.toContain("claude-haiku-4-5");
    expect(engine.supportedModels).not.toContain("gpt-6.1-sol");
    expect(engine.supportedModels).toContain("gemini-3-1-flash-lite");
    expect(engine.supportedModels).toContain("grok-code-fast");
    expect(engine.supportedModels).not.toContain("deepseek-v4-pro");
    expect(engine.supportedModels).toContain("deepseek-v4-1-flash");
    expect(engine.supportedModels).toContain("z-ai-glm-4-5");
    expect(engine.supportedModels).toContain("z-ai-glm-5-3-flash");
  });

  it("does not send the gateway request when the dispatch guard denies it", async () => {
    const fetchSpy = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchSpy);
    const beforeModelDispatch = vi.fn(async <T>(_dispatch: () => T) => ({
      started: false as const,
    }));
    const onModelDispatchStarted = vi.fn();

    await collectEvents(
      createBuilderEngine().stream({
        ...BASE_OPTS,
        beforeModelDispatch,
        onModelDispatchStarted,
      }),
    );

    expect(beforeModelDispatch).toHaveBeenCalledOnce();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(onModelDispatchStarted).not.toHaveBeenCalled();
  });

  it("propagates dispatch-gate errors instead of classifying them as gateway transport failures", async () => {
    const fetchSpy = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchSpy);
    const dispatchError = new Error("database connection terminated");
    const beforeModelDispatch = async <T>(_dispatch: () => T) => {
      throw dispatchError;
    };

    await expect(
      collectEvents(
        createBuilderEngine().stream({ ...BASE_OPTS, beforeModelDispatch }),
      ),
    ).rejects.toBe(dispatchError);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("sends GPT gateway tools out of strict mode with optional schemas intact", async () => {
    const inputSchema = {
      type: "object",
      properties: {
        from: { type: "string" },
        accountEmails: {
          type: "array",
          items: { type: "string", format: "email" },
        },
      },
      required: ["from"],
    };
    const requestFetch = vi.fn<typeof fetch>().mockResolvedValue(
      jsonlResponse([
        { type: "text", text: "Done" },
        { type: "stop", stop_reason: "end_turn" },
      ]),
    );
    vi.stubGlobal("fetch", requestFetch);
    await collectEvents(
      createBuilderEngine().stream({
        ...BASE_OPTS,
        model: "gpt-6-luna",
        tools: [
          { name: "list-events", description: "List events", inputSchema },
        ],
      }),
    );
    const body = JSON.parse(requestFetch.mock.calls[0][1]!.body as string);
    expect(body.tools[0].input_schema).toEqual(inputSchema);
    expect(body.tools[0].strict).toBe(false);
  });

  it("leaves the strict flag off Claude gateway tools", async () => {
    const requestFetch = vi.fn<typeof fetch>().mockResolvedValue(
      jsonlResponse([
        { type: "text", text: "Done" },
        { type: "stop", stop_reason: "end_turn" },
      ]),
    );
    vi.stubGlobal("fetch", requestFetch);
    await collectEvents(
      createBuilderEngine().stream({
        ...BASE_OPTS,
        tools: [
          {
            name: "list-events",
            description: "List events",
            inputSchema: { type: "object", properties: {} },
          },
        ],
      }),
    );
    const body = JSON.parse(requestFetch.mock.calls[0][1]!.body as string);
    expect(body.tools[0]).not.toHaveProperty("strict");
  });

  it("emits a missing-credentials stop-error when BUILDER_PRIVATE_KEY is unset", async () => {
    credentialState.builderPrivateKey = null;
    vi.unstubAllEnvs();
    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));
    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    // Changed on purpose: a run with no
    // signed-in member reports that reason; a signed-in run with nothing
    // connected still reports missing credentials (next test).
    expect(stop?.errorCode).toBe("missing_credentials");
    expect(stop?.error).toContain("no signed-in workspace member");
    expect(stop?.error).not.toContain("BUILDER_PRIVATE_KEY");
    expect(stop?.error).not.toMatch(/free tier/i);
  });

  it("reports missing credentials, not the run reason, when a signed-in member has nothing connected", async () => {
    credentialState.builderPrivateKey = null;
    oauthState.ownerEmail = "person@example.com";
    oauthState.stored = false;
    oauthState.accessToken = null;
    vi.unstubAllEnvs();
    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));
    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("missing_credentials");
    expect(stop?.error).toContain("Settings > Agent > Model");
    expect(stop?.error).not.toContain("no signed-in workspace member");
    expect(stop?.error).not.toMatch(/free tier/i);
  });

  it("uses per-user Builder OAuth without legacy space credentials", async () => {
    oauthState.ownerEmail = "person@example.com";
    oauthState.accessToken = "oauth-access-token";
    oauthState.stored = true;
    const fetchSpy = vi
      .fn()
      .mockResolvedValue(jsonlResponse([{ type: "stop", reason: "end_turn" }]));
    vi.stubGlobal("fetch", fetchSpy);

    await collectEvents(createBuilderEngine().stream(BASE_OPTS));

    // oracle-change: a single resolver now combines custody and access lookup.
    expect(oauthState.resolveAccessState).toHaveBeenCalledWith({
      ownerEmail: "person@example.com",
      requiredScope: "builder:ai:invoke",
      orgId: null,
    });
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe("https://test.example/gateway/v1/messages");
    expect(init.headers.Authorization).toBe("Bearer oauth-access-token");
    expect(init.headers["x-builder-api-key"]).toBeUndefined();
    expect(init.headers["x-builder-user-id"]).toBeUndefined();
  });

  it("asks to reconnect, not to connect, when stored Builder OAuth custody is unusable", async () => {
    oauthState.ownerEmail = "person@example.com";
    oauthState.stored = true;
    credentialState.lane = "gateway-deploy";
    vi.stubEnv("BUILDER_GATEWAY_TOKEN", "deploy-gateway-token");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));

    // The connection exists, so "No LLM provider is connected" would send the
    // reader around a Connect loop; it is the stored grant that needs repair.
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "stop",
        reason: "error",
        errorCode: "builder_auth_error",
        error: expect.stringContaining("Sign in to Builder.io again"),
      }),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("says the stored sign-in cannot be read, not that it expired", async () => {
    oauthState.ownerEmail = "person@example.com";
    oauthState.stored = true;
    oauthState.resolveAccessState.mockResolvedValueOnce({ kind: "unreadable" });
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));

    // The row is intact: only this process's key cannot open it, so "Sign in
    // again" alone would misname the cause and the legacy key must not stand in.
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "stop",
        reason: "error",
        errorCode: "builder_credential_unreadable",
        error: expect.stringContaining("cannot be read"),
      }),
    );
    expect(events).not.toContainEqual(
      expect.objectContaining({ errorCode: "builder_auth_error" }),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("reports an unreadable credential store instead of a missing connection", async () => {
    oauthState.ownerEmail = "person@example.com";
    oauthState.stored = true;
    oauthState.resolveAccess.mockRejectedValueOnce(
      Object.assign(new Error("Connection terminated unexpectedly"), {
        code: "08006",
      }),
    );
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));

    expect(events).toContainEqual(
      expect.objectContaining({
        type: "stop",
        reason: "error",
        errorCode: "credential_store_unavailable",
      }),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("short-circuits with missing-credentials when resolved Builder credentials are incomplete", async () => {
    const { resolveBuilderGatewayCredentialsDetailed } =
      await import("../../server/credential-provider.js");
    vi.mocked(resolveBuilderGatewayCredentialsDetailed).mockResolvedValueOnce({
      privateKey: null,
      publicKey: "space-test",
      userId: null,
      orgName: null,
      orgKind: null,
      subscription: null,
      subscriptionLevel: null,
      subscriptionName: null,
      isEnterprise: null,
      isFreeAccount: null,
      source: null,
      lookupFailed: false,
      lane: null,
    });

    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    // No signed-in member on this run: the code is unchanged, the reason is
    // the run's own.
    expect(stop?.errorCode).toBe("missing_credentials");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("uses credentials captured during engine construction instead of ambient lookup", async () => {
    const { resolveBuilderGatewayCredentialsDetailed } =
      await import("../../server/credential-provider.js");
    vi.mocked(resolveBuilderGatewayCredentialsDetailed).mockClear();

    const fetchSpy = vi.fn().mockResolvedValue(
      jsonlResponse([
        { type: "text-delta", text: "Hi!" },
        { type: "stop", reason: "end_turn" },
      ]),
    );
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine({
      credentials: {
        privateKey: "bpk-captured",
        publicKey: "space-captured",
        userId: "captured-user",
        orgName: "Captured Space",
      },
    });
    const events = await collectEvents(engine.stream(BASE_OPTS));

    expect(events.some((event) => event.type === "text-delta")).toBe(true);
    expect(resolveBuilderGatewayCredentialsDetailed).not.toHaveBeenCalled();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe(
      "https://test.example/gateway/v1/messages?apiKey=space-captured",
    );
    expect(init.headers.Authorization).toBe("Bearer bpk-captured");
    expect(init.headers["x-builder-user-id"]).toBe("captured-user");
  });

  it("short-circuits with missing-credentials when BUILDER_PUBLIC_KEY is unset", async () => {
    credentialState.builderPublicKey = null;

    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    // No signed-in member on this run: the code is unchanged, the reason is
    // the run's own.
    expect(stop?.errorCode).toBe("missing_credentials");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("keeps the gateway requestId on an error stop that also carries a message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "error",
            error:
              "Sorry, we ran into an issue processing your request. ERROR ID: a3f9c2d1e4b78065",
            requestId: "req_outage_1",
          },
        ]),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.error).toContain("ERROR ID:");
    expect(stop?.requestId).toBe("req_outage_1");
  });

  it("POSTs to the gateway /messages endpoint with bearer auth and owner headers", async () => {
    const fetchSpy = vi.fn().mockResolvedValue(
      jsonlResponse([
        { type: "text-delta", text: "Hi!" },
        { type: "usage", inputTokens: 10, outputTokens: 2 },
        { type: "stop", reason: "end_turn", requestId: "req_1" },
      ]),
    );
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine();
    await collectEvents(engine.stream(BASE_OPTS));

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe(
      "https://test.example/gateway/v1/messages?apiKey=space-test",
    );
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe("Bearer bpk-test");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(init.headers["x-builder-api-key"]).toBe("space-test");
    expect(init.headers["x-builder-user-id"]).toBe("builder-user-123");
    expect(init.headers["x-client-name"]).toBe("@agent-native/core");
    expect(String(init.headers["x-client-version"])).toMatch(/\d+\.\d+\.\d+/);

    const body = JSON.parse(init.body);
    expect(body.model).toBe(BUILDER_CLAUDE_SONNET_MODEL_ID);
    expect(body.max_tokens).toBe(DEFAULT_BUILDER_MAX_OUTPUT_TOKENS);
    expect(body.system).toEqual([
      {
        type: "text",
        text: "You are helpful.",
        cache_control: { type: "ephemeral", ttl: "1h" },
      },
    ]);
    expect(body.messages).toEqual([
      {
        role: "user",
        content: [
          { type: "text", text: "Hi", cache_control: { type: "ephemeral" } },
        ],
      },
    ]);
  });

  it("resolves auto to the Agent-Native default before posting to the gateway", async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValue(
        jsonlResponse([
          { type: "stop", reason: "end_turn", requestId: "req_1" },
        ]),
      );
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine();
    await collectEvents(engine.stream({ ...BASE_OPTS, model: "auto" }));

    const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
    expect(body.model).toBe(BUILDER_DEFAULT_MODEL);
    expect(body.model).not.toBe("auto");
  });

  it("splits the system prompt at the cache sentinel, keeping the breakpoint on the stable prefix", async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValue(jsonlResponse([{ type: "stop", reason: "end_turn" }]));
    vi.stubGlobal("fetch", fetchSpy);

    await collectEvents(
      createBuilderEngine().stream({
        ...BASE_OPTS,
        systemPrompt: `stable${SYSTEM_PROMPT_CACHE_SPLIT}volatile`,
      }),
    );

    const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
    expect(body.system).toEqual([
      {
        type: "text",
        text: "stable",
        cache_control: { type: "ephemeral", ttl: "1h" },
      },
      { type: "text", text: "volatile" },
    ]);
  });

  it("strips the cache sentinel when prompt caching is disabled", async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValue(jsonlResponse([{ type: "stop", reason: "end_turn" }]));
    vi.stubGlobal("fetch", fetchSpy);

    await collectEvents(
      createBuilderEngine().stream({
        ...BASE_OPTS,
        systemPrompt: `stable${SYSTEM_PROMPT_CACHE_SPLIT}volatile`,
        providerOptions: { anthropic: { cacheControl: false } },
      }),
    );

    const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
    expect(body.system).toBe("stablevolatile");
  });

  it("honors an explicit max output token override", async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValue(
        jsonlResponse([
          { type: "stop", reason: "end_turn", requestId: "req_1" },
        ]),
      );
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine();
    await collectEvents(engine.stream({ ...BASE_OPTS, maxOutputTokens: 1024 }));

    const [, init] = fetchSpy.mock.calls[0];
    const body = JSON.parse(init.body);
    expect(body.max_tokens).toBe(1024);
  });

  it("streams text-delta events and emits assistant-content + stop(end_turn)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          { type: "text-delta", text: "Hello, " },
          { type: "text-delta", text: "world!" },
          {
            type: "usage",
            inputTokens: 5,
            outputTokens: 3,
            creditsUsed: 0.237,
            cacheInputTokens: 2,
            cacheCreatedTokens: 1,
          },
          { type: "stop", reason: "end_turn", requestId: "req_1" },
        ]),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const textDeltas = events
      .filter((e) => e.type === "text-delta")
      .map((e) => e.text)
      .join("");
    expect(textDeltas).toBe("Hello, world!");

    const usage = events.find((e) => e.type === "usage");
    expect(usage).toMatchObject({
      inputTokens: 5,
      outputTokens: 3,
      cacheReadTokens: 2,
      cacheWriteTokens: 1,
      builderCreditsUsed: 0.237,
    });

    const assistantContent = events.find((e) => e.type === "assistant-content");
    expect(assistantContent?.parts).toEqual([
      { type: "text", text: "Hello, world!" },
    ]);

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("end_turn");
  });

  it("includes 1h cache creation in the normalized cache write total", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "usage",
            inputTokens: 5,
            outputTokens: 3,
            cacheInputTokens: 2,
            cacheCreatedTokens: 1,
            cacheCreated1hTokens: 2,
          },
          { type: "stop", reason: "end_turn", requestId: "req_1" },
        ]),
      ),
    );

    const usage = (
      await collectEvents(createBuilderEngine().stream(BASE_OPTS))
    ).find((event) => event.type === "usage");

    expect(usage).toMatchObject({
      inputTokens: 5,
      cacheReadTokens: 2,
      cacheWriteTokens: 3,
      cacheWrite1hTokens: 2,
    });
  });

  it("rejects malformed Builder credit usage instead of recording an estimate", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "usage",
            inputTokens: 5,
            outputTokens: 3,
            creditsUsed: "1",
          },
          { type: "stop", reason: "end_turn", requestId: "req_1" },
        ]),
      ),
    );

    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));
    expect(events.find((event) => event.type === "usage")).toBeUndefined();
    expect(events.find((event) => event.type === "stop")).toMatchObject({
      reason: "error",
      errorCode: "builder_gateway_error",
    });
  });

  it("assembles interleaved text and tool-call into assistant-content in order", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          { type: "text-delta", text: "Let me look." },
          {
            type: "tool-call",
            id: "toolu_01",
            name: "list_events",
            input: { from: "2026-04-22" },
          },
          { type: "stop", reason: "tool_use", requestId: "req_1" },
        ]),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const toolCall = events.find((e) => e.type === "tool-call");
    expect(toolCall).toMatchObject({
      id: "toolu_01",
      name: "list_events",
      input: { from: "2026-04-22" },
    });

    const assistantContent = events.find((e) => e.type === "assistant-content");
    expect(assistantContent?.parts).toEqual([
      { type: "text", text: "Let me look." },
      {
        type: "tool-call",
        id: "toolu_01",
        name: "list_events",
        input: { from: "2026-04-22" },
      },
    ]);

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("tool_use");
  });

  it("maps tool-call-delta events to tool input progress", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "tool-call-delta",
            id: "toolu_01",
            name: "x",
            argsTextDelta: "{",
          },
          {
            type: "tool-call-delta",
            id: "toolu_01",
            name: "x",
            argsTextDelta: '"id":"ext"}',
          },
          { type: "tool-call", id: "toolu_01", name: "x", input: {} },
          { type: "stop", reason: "tool_use", requestId: "req_1" },
        ]),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    expect(events.filter((e) => e.type === "tool-input-delta")).toEqual([
      {
        type: "tool-input-delta",
        id: "toolu_01",
        name: "x",
        text: "{",
      },
      {
        type: "tool-input-delta",
        id: "toolu_01",
        name: "x",
        text: '"id":"ext"}',
      },
    ]);
    expect(events.find((e) => e.type === "tool-call")).toEqual({
      type: "tool-call",
      id: "toolu_01",
      name: "x",
      input: { id: "ext" },
    });
  });

  it("aliases oversized tool names on the gateway wire and restores them", async () => {
    const longName = `mcp__${"server_".repeat(8)}__get_meetings`;
    let providerName = "";
    const fetchSpy = vi.fn().mockImplementation(async (_url, init) => {
      const body = JSON.parse(init.body as string);
      providerName = body.tools[0].name;
      return jsonlResponse([
        { type: "tool-call", id: "toolu_01", name: providerName, input: {} },
        { type: "stop", reason: "tool_use", requestId: "req_1" },
      ]);
    });
    vi.stubGlobal("fetch", fetchSpy);

    const events = await collectEvents(
      createBuilderEngine().stream({
        ...BASE_OPTS,
        tools: [
          {
            name: longName,
            description: "Get meetings",
            inputSchema: { type: "object", properties: {} },
          },
        ],
      }),
    );

    expect(providerName).not.toBe(longName);
    expect(providerName.length).toBeLessThanOrEqual(64);
    expect(events.find((event) => event.type === "tool-call")).toMatchObject({
      name: longName,
    });
  });

  it("assembles a tool call whose arguments arrive across multiple deltas without a terminal tool-call frame", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "tool-call-delta",
            id: "toolu_01",
            name: "create_document",
            argsTextDelta: '{"title":"Q',
          },
          {
            type: "tool-call-delta",
            id: "toolu_01",
            name: "create_document",
            argsTextDelta: '3 plan"',
          },
          {
            type: "tool-call-delta",
            id: "toolu_01",
            name: "create_document",
            argsTextDelta: "}",
          },
          { type: "stop", reason: "tool_use", requestId: "req_1" },
        ]),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    expect(events.find((e) => e.type === "tool-call")).toEqual({
      type: "tool-call",
      id: "toolu_01",
      name: "create_document",
      input: { title: "Q3 plan" },
    });
    const assistantContent = events.find((e) => e.type === "assistant-content");
    expect(assistantContent?.parts).toEqual([
      {
        type: "tool-call",
        id: "toolu_01",
        name: "create_document",
        input: { title: "Q3 plan" },
      },
    ]);
    expect(events.some((e) => e.type === "tool-call-error")).toBe(false);
  });

  it("reports a tool call truncated mid-arguments as an in-band tool-call error instead of dropping it", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "tool-call-delta",
            id: "toolu_01",
            name: "create_document",
            argsTextDelta: '{"title":"Q',
          },
          { type: "stop", reason: "tool_use", requestId: "req_1" },
        ]),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const toolCallError = events.find((e) => e.type === "tool-call-error");
    expect(toolCallError).toMatchObject({
      id: "toolu_01",
      name: "create_document",
      input: '{"title":"Q',
    });
    expect(toolCallError?.error).toMatch(/never finished streaming/i);
    expect(events.some((e) => e.type === "tool-call")).toBe(false);
    expect(events.find((e) => e.type === "assistant-content")?.parts).toEqual(
      [],
    );
  });

  it("does not re-emit a tool call the gateway already delivered", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "tool-call-delta",
            id: "toolu_01",
            name: "x",
            argsTextDelta: '{"a":1}',
          },
          { type: "tool-call", id: "toolu_01", name: "x", input: { a: 1 } },
          { type: "stop", reason: "tool_use", requestId: "req_1" },
        ]),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    expect(events.filter((e) => e.type === "tool-call")).toHaveLength(1);
    expect(events.some((e) => e.type === "tool-call-error")).toBe(false);
  });

  it("maps gateway heartbeat frames to gateway-heartbeat engine events", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "heartbeat",
            requestId: "req_1",
            timestamp: 1_700_000_000_000,
          },
          { type: "text-delta", text: "Hi" },
          { type: "usage", inputTokens: 10, outputTokens: 2 },
          { type: "stop", reason: "end_turn", requestId: "req_1" },
        ]),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    expect(events.filter((e) => e.type === "gateway-heartbeat")).toEqual([
      { type: "gateway-heartbeat" },
    ]);
    expect(events.some((e) => e.type === "text-delta" && e.text === "Hi")).toBe(
      true,
    );
  });

  it("maps 402 credits-limit-monthly to stop-error with errorCode + upgradeUrl", async () => {
    oauthState.ownerEmail = "owner@example.com";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonErrorResponse(402, {
          code: "credits-limit-monthly",
          message:
            "You've reached the monthly AI credits limit for your current plan.",
          usageInfo: {
            plan: "free",
            limitExceeded: "monthly",
            isEnterprise: false,
          },
        }),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("credits-limit-monthly");
    expect(stop?.upgradeUrl).toContain("builder.io");
    expect(stop?.error).toContain("monthly AI credits");
    expect(credentialState.sendBuilderCreditLimitNotice).toHaveBeenCalledWith({
      ownerEmail: "owner@example.com",
      orgId: undefined,
    });
    expect(
      credentialState.clearBuilderCreditLimitNotice,
    ).not.toHaveBeenCalled();
  });

  it.each([
    [
      429,
      { code: "credits-limit-daily", message: "prompt is too long" },
      "credits-limit-daily",
      true,
    ],
    [
      500,
      {
        code: "gateway_error",
        error: { code: "credits-limit-monthly", message: "Connection error" },
      },
      "credits-limit-monthly",
      true,
    ],
    [
      429,
      {
        code: "http_402",
        error: { code: "credits-limit-daily", message: "quota exceeded" },
      },
      "credits-limit-daily",
      true,
    ],
    [
      500,
      {
        code: "gateway_error",
        error: { code: "http_402", message: "quota exceeded" },
      },
      "http_402",
      false,
    ],
    [
      402,
      { code: "payment_required", message: "Payment required" },
      "http_402",
      false,
    ],
  ])(
    "handles HTTP %i with credit details %j",
    async (status, body, errorCode, explicit) => {
      oauthState.ownerEmail = "owner@example.com";
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(jsonErrorResponse(status, body)),
      );

      const events = await collectEvents(
        createBuilderEngine().stream(BASE_OPTS),
      );
      const stop = events.find((event) => event.type === "stop");
      expect(stop).toMatchObject({
        reason: "error",
        errorCode,
        providerRetryable: false,
        upgradeUrl: AGENT_NATIVE_UPGRADE_URL,
      });
      expect(stop.contextOverflow).toBeUndefined();
      expect(isRetryableError(new EngineError(stop.error, stop))).toBe(false);
      expect(
        credentialState.sendBuilderCreditLimitNotice,
      ).toHaveBeenCalledTimes(explicit ? 1 : 0);
    },
  );

  it.each([
    [
      "error",
      {
        errorCode: "gateway_error",
        code: "credits-limit-daily",
        statusCode: 500,
        error: "Connection error",
      },
      "credits-limit-daily",
      true,
    ],
    [
      "invalid_request",
      {
        errorCode: "credits-limit-monthly",
        code: "http_402",
        statusCode: 429,
        error: "prompt is too long",
      },
      "credits-limit-monthly",
      true,
    ],
    [
      "rate_limited",
      { code: "credits-limit-daily", statusCode: 429, error: "quota exceeded" },
      "credits-limit-daily",
      true,
    ],
    [
      "rate_limited",
      { code: "gateway_error", statusCode: 402, error: "quota exceeded" },
      "http_402",
      false,
    ],
    [
      "error",
      {
        errorCode: "gateway_error",
        code: " HTTP_402 ",
        statusCode: 429,
        error: "quota exceeded",
      },
      "http_402",
      false,
    ],
  ])(
    "keeps streamed %s credit failures terminal",
    async (reason, details, errorCode, explicit) => {
      oauthState.ownerEmail = "owner@example.com";
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            jsonlResponse([{ type: "stop", reason, ...details }]),
          ),
      );

      const events = await collectEvents(
        createBuilderEngine().stream(BASE_OPTS),
      );
      const stop = events.find((event) => event.type === "stop");
      expect(stop).toMatchObject({
        reason: "error",
        errorCode,
        providerRetryable: false,
        upgradeUrl: AGENT_NATIVE_UPGRADE_URL,
      });
      expect(stop.contextOverflow).toBeUndefined();
      expect(isRetryableError(new EngineError(stop.error, stop))).toBe(false);
      expect(
        credentialState.sendBuilderCreditLimitNotice,
      ).toHaveBeenCalledTimes(explicit ? 1 : 0);
    },
  );

  it("retains the top-level non-credit code for a transient HTTP rejection", async () => {
    oauthState.ownerEmail = "owner@example.com";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonErrorResponse(429, {
          code: "rate_limited",
          error: { code: "gateway_error", message: "quota exceeded" },
        }),
      ),
    );
    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));
    const stop = events.find((event) => event.type === "stop");
    expect(stop).toMatchObject({
      reason: "error",
      errorCode: "rate_limited",
      statusCode: 429,
      providerRetryable: true,
    });
    expect(stop.upgradeUrl).toBeUndefined();
    expect(isRetryableError(new EngineError(stop.error, stop))).toBe(true);
    expect(credentialState.sendBuilderCreditLimitNotice).not.toHaveBeenCalled();
  });

  it("keeps an ordinary streamed rate limit retryable without credit side effects", async () => {
    oauthState.ownerEmail = "owner@example.com";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "rate_limited",
            statusCode: 429,
            error: "quota exceeded",
          },
        ]),
      ),
    );
    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));
    const stop = events.find((event) => event.type === "stop");
    expect(stop).toMatchObject({
      reason: "error",
      errorCode: "rate_limited",
      providerRetryable: true,
    });
    expect(stop.upgradeUrl).toBeUndefined();
    expect(isRetryableError(new EngineError(stop.error, stop))).toBe(true);
    expect(credentialState.sendBuilderCreditLimitNotice).not.toHaveBeenCalled();
  });

  it.each([
    [
      "error",
      "credits-limit-daily",
      429,
      "private_completion_error",
      undefined,
    ],
    [
      "invalid_request",
      "credits-limit-monthly",
      500,
      "private_completion_error",
      undefined,
    ],
    ["rate_limited", "gateway_error", 402, "http_402", 402],
  ])(
    "redacts private streamed %s credit errors while keeping them terminal",
    async (reason, code, statusCode, expectedCode, expectedStatus) => {
      const canary = "synthetic-private-payload-canary";
      const logs = ["log", "warn", "error"].map((level) =>
        vi
          .spyOn(console, level as "log" | "warn" | "error")
          .mockImplementation(() => {}),
      );
      oauthState.ownerEmail = "owner@example.com";
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          jsonlResponse([
            {
              type: "stop",
              reason,
              errorCode: "gateway_error",
              code,
              statusCode,
              error: `prompt is too long ${canary}`,
              requestId: canary,
            },
          ]),
        ),
      );

      const events = await collectEvents(
        createBuilderEngine().stream({ ...BASE_OPTS, privateContent: true }),
      );
      const stop = events.find((event) => event.type === "stop");
      expect(stop).toMatchObject({
        reason: "error",
        error: PRIVATE_COMPLETION_ERROR_MESSAGE,
        errorCode: expectedCode,
        provider: "builder",
        providerRetryable: false,
      });
      expect(stop.statusCode).toBe(expectedStatus);
      expect(stop.upgradeUrl).toBeUndefined();
      expect(stop.contextOverflow).toBeUndefined();
      expect(isRetryableError(new EngineError(stop.error, stop))).toBe(false);
      expect(JSON.stringify(events)).not.toContain(canary);
      expect(JSON.stringify(events)).not.toContain(code);
      expect(JSON.stringify(logs.map((log) => log.mock.calls))).not.toContain(
        canary,
      );
      expect(
        credentialState.sendBuilderCreditLimitNotice,
      ).not.toHaveBeenCalled();
    },
  );

  it.each([
    [402, false],
    [429, true],
  ])(
    "redacts private HTTP %i without reading its body or notifying credits",
    async (status, retryable) => {
      const canary = "synthetic-private-http-canary";
      oauthState.ownerEmail = "owner@example.com";
      const response = jsonErrorResponse(status, {
        code: "credits-limit-daily",
        message: canary,
      });
      const readBody = vi.spyOn(response, "text");
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
      const events = await collectEvents(
        createBuilderEngine().stream({ ...BASE_OPTS, privateContent: true }),
      );
      const stop = events.find((event) => event.type === "stop");
      expect(stop).toMatchObject({
        reason: "error",
        error: PRIVATE_COMPLETION_ERROR_MESSAGE,
        errorCode: `http_${status}`,
        statusCode: status,
      });
      expect(stop.providerRetryable).toBe(retryable ? undefined : false);
      expect(stop.upgradeUrl).toBeUndefined();
      expect(isRetryableError(new EngineError(stop.error, stop))).toBe(
        retryable,
      );
      expect(JSON.stringify(events)).not.toContain(canary);
      expect(JSON.stringify(events)).not.toContain("credits-limit-daily");
      expect(readBody).not.toHaveBeenCalled();
      expect(
        credentialState.sendBuilderCreditLimitNotice,
      ).not.toHaveBeenCalled();
    },
  );

  it("routes upgradeUrl to the org-agnostic subscription page with Agent-Native attribution", async () => {
    credentialState.builderOrgName = "Acme Corp";
    vi.stubEnv("BUILDER_ORG_NAME", "Acme Corp");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonErrorResponse(402, {
          code: "credits-limit-daily",
          message: "Daily limit reached.",
        }),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.upgradeUrl).toBe(AGENT_NATIVE_UPGRADE_URL);
  });

  it("maps 401 unauthorized to Builder auth stop-error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonErrorResponse(401, {
          code: "unauthorized",
          message: "Invalid key",
        }),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("builder_auth_error");
    expect(stop?.error).toContain("Builder authentication failed");
    expect(
      credentialState.recordBuilderGatewayAuthFailure,
    ).toHaveBeenCalledWith({
      status: 401,
      code: "builder_auth_error",
      provider: "builder",
      message:
        "Builder authentication failed. Sign in to Builder.io again in Settings (free tier available).",
    });
    expect(oauthState.markReconnect).not.toHaveBeenCalled();
  });

  it("clears a previous credits-limit notice after a successful Builder response", async () => {
    oauthState.ownerEmail = "owner@example.com";
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          jsonlResponse([{ type: "stop", reason: "end_turn" }]),
        ),
    );

    const engine = createBuilderEngine();
    await collectEvents(engine.stream(BASE_OPTS));

    expect(credentialState.clearBuilderCreditLimitNotice).toHaveBeenCalledWith(
      "owner@example.com",
      undefined,
    );
    expect(credentialState.sendBuilderCreditLimitNotice).not.toHaveBeenCalled();
  });

  it("does not mark OAuth custody for reconnect when a 401 refresh leaves the token unchanged", async () => {
    oauthState.ownerEmail = "person@example.com";
    oauthState.accessToken = "oauth-access-token";
    oauthState.stored = true;
    const fetchMock = vi.fn().mockResolvedValue(
      jsonErrorResponse(401, {
        code: "unauthorized",
        message: "Invalid token",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(oauthState.resolveAccessState).toHaveBeenCalledTimes(2);
    expect(oauthState.resolveAccessState).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ forceRefresh: true }),
    );
    expect(events.find((event) => event.type === "stop")).toMatchObject({
      errorCode: "builder_oauth_refresh_failed",
      statusCode: 401,
    });
    expect(
      credentialState.recordBuilderGatewayAuthFailure,
    ).not.toHaveBeenCalled();
    expect(oauthState.markReconnect).not.toHaveBeenCalled();
  });

  it("maps non-transient OAuth lookup failures to a typed reconnect error", async () => {
    oauthState.ownerEmail = "person@example.com";
    oauthState.resolveAccessState.mockRejectedValueOnce(
      new Error("Stored Builder grant could not be read"),
    );
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));

    expect(events.find((event) => event.type === "stop")?.errorCode).toBe(
      "builder_oauth_lookup_failed",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("force-refreshes Builder OAuth once after a 401 and retries with the new token", async () => {
    oauthState.ownerEmail = "person@example.com";
    oauthState.accessToken = "oauth-access-token";
    oauthState.stored = true;
    oauthState.resolveAccessState
      .mockResolvedValueOnce({
        kind: "available",
        access: {
          accessToken: "oauth-access-token",
          ownerEmail: "person@example.com",
          scopes: ["builder:ai:invoke"],
          scope: "user",
          connectionId: "selected-builder-grant",
        },
      })
      .mockResolvedValueOnce({
        kind: "available",
        access: {
          accessToken: "refreshed-access-token",
          ownerEmail: "person@example.com",
          scopes: ["builder:ai:invoke"],
          scope: "user",
          connectionId: "selected-builder-grant",
        },
      });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonErrorResponse(401, { code: "unauthorized", message: "Expired" }),
      )
      .mockResolvedValueOnce(
        jsonlResponse([{ type: "stop", reason: "end_turn" }]),
      );
    const onModelDispatchStarted = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const events = await collectEvents(
      createBuilderEngine().stream({ ...BASE_OPTS, onModelDispatchStarted }),
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]?.[1]?.headers).toMatchObject({
      Authorization: "Bearer oauth-access-token",
    });
    expect(fetchMock.mock.calls[1]?.[1]?.headers).toMatchObject({
      Authorization: "Bearer refreshed-access-token",
    });
    expect(oauthState.resolveAccessState).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        ownerEmail: "person@example.com",
        forceRefresh: true,
        connectionId: "selected-builder-grant",
      }),
    );
    expect(events.find((event) => event.type === "stop")?.reason).toBe(
      "end_turn",
    );
    expect(onModelDispatchStarted).toHaveBeenCalledTimes(2);
    expect(oauthState.markReconnect).not.toHaveBeenCalled();
  });

  it("checks the dispatch guard again before retrying Builder OAuth after a 401", async () => {
    oauthState.ownerEmail = "person@example.com";
    oauthState.accessToken = "oauth-access-token";
    oauthState.stored = true;
    oauthState.resolveAccessState
      .mockResolvedValueOnce({
        kind: "available",
        access: {
          accessToken: "oauth-access-token",
          ownerEmail: "person@example.com",
          scopes: ["builder:ai:invoke"],
          scope: "user",
          connectionId: "selected-builder-grant",
        },
      })
      .mockResolvedValueOnce({
        kind: "available",
        access: {
          accessToken: "refreshed-access-token",
          ownerEmail: "person@example.com",
          scopes: ["builder:ai:invoke"],
          scope: "user",
          connectionId: "selected-builder-grant",
        },
      });
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        jsonErrorResponse(401, { code: "unauthorized", message: "Expired" }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const beforeModelDispatch = vi.fn(async <T>(dispatch: () => T) =>
      beforeModelDispatch.mock.calls.length === 1
        ? { started: true as const, value: dispatch() }
        : { started: false as const },
    );
    const onModelDispatchStarted = vi.fn();

    await collectEvents(
      createBuilderEngine().stream({
        ...BASE_OPTS,
        beforeModelDispatch,
        onModelDispatchStarted,
      }),
    );

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(beforeModelDispatch).toHaveBeenCalledTimes(2);
    expect(onModelDispatchStarted).toHaveBeenCalledOnce();
  });

  it("propagates a dispatch guard failure that arrives during Builder OAuth refresh", async () => {
    oauthState.ownerEmail = "person@example.com";
    oauthState.accessToken = "oauth-access-token";
    oauthState.stored = true;
    oauthState.resolveAccessState
      .mockResolvedValueOnce({
        kind: "available",
        access: {
          accessToken: "oauth-access-token",
          ownerEmail: "person@example.com",
          scopes: ["builder:ai:invoke"],
          scope: "user",
          connectionId: "selected-builder-grant",
        },
      })
      .mockResolvedValueOnce({
        kind: "available",
        access: {
          accessToken: "refreshed-access-token",
          ownerEmail: "person@example.com",
          scopes: ["builder:ai:invoke"],
          scope: "user",
          connectionId: "selected-builder-grant",
        },
      });
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        jsonErrorResponse(401, { code: "unauthorized", message: "Expired" }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const dispatchError = new Error("run was interrupted");
    const beforeModelDispatch = vi.fn(async <T>(dispatch: () => T) => {
      if (beforeModelDispatch.mock.calls.length > 1) throw dispatchError;
      return { started: true as const, value: dispatch() };
    });

    await expect(
      collectEvents(
        createBuilderEngine().stream({ ...BASE_OPTS, beforeModelDispatch }),
      ),
    ).rejects.toBe(dispatchError);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(beforeModelDispatch).toHaveBeenCalledTimes(2);
  });

  it("classifies a failed forced OAuth refresh separately from gateway transport errors", async () => {
    oauthState.ownerEmail = "person@example.com";
    oauthState.accessToken = "oauth-access-token";
    oauthState.stored = true;
    oauthState.resolveAccessState
      .mockResolvedValueOnce({
        kind: "available",
        access: {
          accessToken: "oauth-access-token",
          ownerEmail: "person@example.com",
          scopes: ["builder:ai:invoke"],
          scope: "user",
          connectionId: "selected-builder-grant",
        },
      })
      .mockRejectedValueOnce(new Error("refresh response could not be read"));
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          jsonErrorResponse(401, { code: "unauthorized", message: "Expired" }),
        ),
    );

    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));

    expect(events).toContainEqual(
      expect.objectContaining({
        type: "stop",
        reason: "error",
        errorCode: "builder_oauth_refresh_failed",
        error: expect.stringContaining("Sign in to Builder.io again"),
      }),
    );
    expect(events).not.toContainEqual(
      expect.objectContaining({ errorCode: "builder_gateway_network_error" }),
    );
  });

  it("marks OAuth custody for reconnect on a bare gateway 403", async () => {
    oauthState.ownerEmail = "person@example.com";
    oauthState.accessToken = "oauth-access-token";
    oauthState.stored = true;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonErrorResponse(403, {
          message: "Forbidden",
        }),
      ),
    );

    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));

    expect(events.find((e) => e.type === "stop")?.errorCode).toBe(
      "builder_auth_error",
    );
    expect(
      credentialState.recordBuilderGatewayAuthFailure,
    ).not.toHaveBeenCalled();
    expect(oauthState.markReconnect).toHaveBeenCalledWith("person@example.com");
  });

  it("preserves an explicit OAuth gateway policy 403", async () => {
    oauthState.ownerEmail = "person@example.com";
    oauthState.accessToken = "oauth-access-token";
    oauthState.stored = true;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonErrorResponse(403, {
          code: "forbidden",
          message: "Not allowed",
        }),
      ),
    );

    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));
    const stop = events.find((event) => event.type === "stop");

    expect(stop?.errorCode).toBe("forbidden");
    expect(stop?.error).toBe("Not allowed");
    expect(oauthState.markReconnect).not.toHaveBeenCalled();
  });

  it("marks the OAuth grant in the request organization", async () => {
    oauthState.ownerEmail = "person@example.com";
    oauthState.orgId = "org-request";
    oauthState.scope = "org";
    oauthState.accessToken = "oauth-access-token";
    oauthState.stored = true;
    oauthState.resolveAccessState
      .mockResolvedValueOnce({
        kind: "available",
        access: {
          accessToken: "oauth-access-token",
          ownerEmail: "person@example.com",
          scopes: ["builder:ai:invoke"],
          scope: "org",
          connectionId: "selected-org-grant",
        },
      })
      .mockResolvedValueOnce({
        kind: "available",
        access: {
          accessToken: "refreshed-access-token",
          ownerEmail: "person@example.com",
          scopes: ["builder:ai:invoke"],
          scope: "org",
          connectionId: "selected-org-grant",
        },
      });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonErrorResponse(401, {
          code: "unauthorized",
          message: "Expired token",
        }),
      )
      .mockResolvedValueOnce(
        jsonErrorResponse(401, {
          code: "unauthorized",
          message: "Invalid refreshed token",
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1]?.[1]?.headers).toMatchObject({
      Authorization: "Bearer refreshed-access-token",
    });
    expect(oauthState.resolveAccessState).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        ownerEmail: "person@example.com",
        orgId: "org-request",
        forceRefresh: true,
        connectionId: "selected-org-grant",
      }),
    );
    expect(events.find((event) => event.type === "stop")?.errorCode).toBe(
      "builder_auth_error",
    );
    expect(oauthState.markReconnect).toHaveBeenCalledWith(
      "person@example.com",
      "org",
      "org-request",
    );
  });

  it("maps 403 invalid token to Builder auth stop-error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonErrorResponse(403, {
          message: "Invalid token",
        }),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("builder_auth_error");
    expect(stop?.error).toContain("Builder authentication failed");
    expect(
      credentialState.recordBuilderGatewayAuthFailure,
    ).toHaveBeenCalledWith({
      status: 403,
      code: "builder_auth_error",
      provider: "builder",
      message:
        "Builder authentication failed. Sign in to Builder.io again in Settings (free tier available).",
    });
  });

  it("treats a bare 403 on the legacy (non-OAuth) lane as a transient rejection, not a credential failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(jsonErrorResponse(403, { message: "Forbidden" })),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("provider_transient_rejection");
    expect(stop?.statusCode).toBe(403);
    expect(stop?.providerRetryable).toBe(true);
    expect(
      credentialState.recordBuilderGatewayAuthFailure,
    ).not.toHaveBeenCalled();
  });

  it("treats a bare '403 status code (no body)' SDK echo as a transient rejection", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          jsonErrorResponse(403, { message: "403 status code (no body)" }),
        ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.errorCode).toBe("provider_transient_rejection");
    expect(stop?.statusCode).toBe(403);
    expect(stop?.providerRetryable).toBe(true);
  });

  it("keeps a structured gateway 403 code unchanged instead of classifying it as transient", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonErrorResponse(403, {
          code: "gateway_suspended",
          message: "This space's Builder gateway access was suspended.",
        }),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.errorCode).toBe("gateway_suspended");
    expect(stop?.providerRetryable).toBeUndefined();
  });

  it("treats an in-stream bare '403 status code (no body)' as a transient rejection", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "error",
            error: "403 status code (no body)",
            requestId: "req_403",
          },
        ]),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("provider_transient_rejection");
    expect(stop?.statusCode).toBe(403);
    expect(stop?.providerRetryable).toBe(true);
    expect(
      credentialState.recordBuilderGatewayAuthFailure,
    ).not.toHaveBeenCalled();
  });

  it("treats an in-stream bare 403 carrying the gateway's own http_403 code as a transient rejection", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "error",
            error: "Forbidden",
            errorCode: "http_403",
            requestId: "req_403",
          },
        ]),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("provider_transient_rejection");
  });

  it("keeps an in-stream structured gateway code (e.g. gateway_suspended) unchanged even with a bare-looking body", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "error",
            error: "Forbidden",
            errorCode: "gateway_suspended",
            requestId: "req_403",
          },
        ]),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("gateway_suspended");
  });

  describe("tool-result images", () => {
    const PNG_1X1 =
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
    // Hydrated images are cached by URL, so each test needs its own.
    let urlCounter = 0;
    const ownedUrl = () =>
      `https://cdn.builder.io/api/v1/image/assets%2Fspace-test%2Fscreenshot-${++urlCounter}`;

    function screenshotMessages(url: string): EngineStreamOptions["messages"] {
      return [
        { role: "user", content: [{ type: "text", text: "Build a page" }] },
        {
          role: "assistant",
          content: [
            {
              type: "tool-call",
              id: "call_1",
              name: "take-design-screenshot",
              input: {},
            },
          ],
        },
        {
          role: "user",
          content: [
            {
              type: "tool-result",
              toolCallId: "call_1",
              toolName: "take-design-screenshot",
              toolInput: "{}",
              content: "Captured the page.",
              images: [{ url, label: "desktop" }],
            },
          ],
        },
      ];
    }

    function routedFetch(imageResponse: () => Response) {
      return vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input instanceof Request ? input.url : input);
        if (url.startsWith("https://cdn.builder.io/")) return imageResponse();
        return jsonlResponse([{ type: "stop", reason: "end_turn" }]);
      });
    }

    function gatewayToolResultContent(fetchSpy: ReturnType<typeof vi.fn>) {
      const gatewayCall = fetchSpy.mock.calls.find(
        ([input]) => !String(input).startsWith("https://cdn.builder.io/"),
      );
      const body = JSON.parse((gatewayCall![1] as RequestInit).body as string);
      return body.messages[2].content[0].content;
    }

    it("sends an image we host as bytes, not as a URL the provider would fetch", async () => {
      const fetchSpy = routedFetch(
        () =>
          new Response(Buffer.from(PNG_1X1, "base64"), {
            status: 200,
            headers: { "content-type": "image/png" },
          }),
      );
      vi.stubGlobal("fetch", fetchSpy);
      const OWNED_URL = ownedUrl();
      const messages = screenshotMessages(OWNED_URL);

      await collectEvents(
        createBuilderEngine().stream({ ...BASE_OPTS, messages }),
      );

      expect(gatewayToolResultContent(fetchSpy)).toEqual([
        { type: "text", text: "Captured the page." },
        {
          type: "image",
          source: { type: "base64", media_type: "image/png", data: PNG_1X1 },
        },
      ]);
      const stored = messages[2]!.content[0] as { images?: unknown[] };
      expect(stored.images).toEqual([{ url: OWNED_URL, label: "desktop" }]);
    });

    it("leaves an image URL we do not host as a URL and never fetches it", async () => {
      const fetchSpy = routedFetch(() => new Response(null, { status: 500 }));
      vi.stubGlobal("fetch", fetchSpy);
      const foreign = "https://images.example.com/photo.png";

      await collectEvents(
        createBuilderEngine().stream({
          ...BASE_OPTS,
          messages: screenshotMessages(foreign),
        }),
      );

      expect(gatewayToolResultContent(fetchSpy)[1]).toEqual({
        type: "image",
        source: { type: "url", url: foreign },
      });
      expect(
        fetchSpy.mock.calls.some(([input]) => String(input) === foreign),
      ).toBe(false);
    });

    it("keeps the URL when our image cannot be read, and still sends the request", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const fetchSpy = routedFetch(() => new Response(null, { status: 404 }));
      vi.stubGlobal("fetch", fetchSpy);
      const OWNED_URL = ownedUrl();

      await collectEvents(
        createBuilderEngine().stream({
          ...BASE_OPTS,
          messages: screenshotMessages(OWNED_URL),
        }),
      );

      expect(gatewayToolResultContent(fetchSpy)[1]).toEqual({
        type: "image",
        source: { type: "url", url: OWNED_URL },
      });
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining("tool-result image sent as a URL"),
      );
    });
  });

  describe("Builder-credits lane", () => {
    beforeEach(() => {
      credentialState.lane = "gateway-deploy";
      vi.stubEnv("BUILDER_GATEWAY_TOKEN", "btk-site-token");
      vi.stubEnv("FUSION_ENVIRONMENT", undefined);
      vi.stubEnv("FUSION_ENV_ORIGIN", undefined);
      vi.stubEnv("VITE_FUSION_ENV_ORIGIN", undefined);
    });

    const rejections: Array<{ label: string; response: () => Response }> = [
      {
        label: "credits-limit",
        response: () =>
          jsonErrorResponse(402, {
            code: "credits-limit-reached",
            message: "You have used all AI credits for this month",
          }),
      },
      {
        label: "gateway_not_enabled",
        response: () =>
          jsonErrorResponse(403, {
            code: "gateway_not_enabled",
            message: "Gateway is not enabled for this space",
          }),
      },
      {
        label: "unauthorized",
        response: () =>
          jsonErrorResponse(401, {
            code: "unauthorized",
            message: "Invalid key",
          }),
      },
      {
        label: "rate_limit_exceeded",
        response: () =>
          jsonErrorResponse(429, {
            code: "rate_limit_exceeded",
            message: "Daily cap reached for this creator",
          }),
      },
      {
        label: "too_many_concurrent_requests",
        response: () =>
          jsonErrorResponse(429, {
            code: "too_many_concurrent_requests",
            message: "Too many concurrent requests",
          }),
      },
      {
        label: "http_502",
        response: () =>
          new Response("<html>bad gateway</html>", {
            status: 502,
            headers: { "Content-Type": "text/html" },
          }),
      },
    ];

    for (const rejection of rejections) {
      it(`shows one visitor line for ${rejection.label}`, async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(rejection.response()));

        const engine = createBuilderEngine();
        const events = await collectEvents(engine.stream(BASE_OPTS));

        const stop = events.find((e) => e.type === "stop");
        expect(stop?.reason).toBe("error");
        expect(stop?.error).toBe(GATEWAY_UNAVAILABLE_VISITOR_MESSAGE);
        expect(stop?.errorCode).toBeTruthy();
        expect(stop?.upgradeUrl).toBe(
          rejection.label === "credits-limit"
            ? AGENT_NATIVE_UPGRADE_URL
            : undefined,
        );
      });
    }

    it("shows one visitor line when the site has no usable credentials", async () => {
      credentialState.builderPrivateKey = null;
      credentialState.lane = null;
      vi.stubEnv("BUILDER_GATEWAY_TOKEN", "btk-site-token");
      const fetchSpy = vi.fn();
      vi.stubGlobal("fetch", fetchSpy);

      const engine = createBuilderEngine();
      const events = await collectEvents(engine.stream(BASE_OPTS));

      const stop = events.find((e) => e.type === "stop");
      expect(stop?.errorCode).toBe("missing_credentials");
      expect(stop?.error).toBe(GATEWAY_UNAVAILABLE_VISITOR_MESSAGE);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("shows one visitor line for an in-stream gateway error", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          jsonlResponse([
            {
              type: "stop",
              reason: "error",
              error: "You have used all AI credits for this month",
              code: "credits-limit-reached",
            },
          ]),
        ),
      );

      const engine = createBuilderEngine();
      const events = await collectEvents(engine.stream(BASE_OPTS));

      const stop = events.find((e) => e.type === "stop");
      expect(stop?.reason).toBe("error");
      expect(stop?.error).toBe(GATEWAY_UNAVAILABLE_VISITOR_MESSAGE);
      expect(stop?.errorCode).toBe("credits-limit-reached");
      expect(stop?.upgradeUrl).toBe(AGENT_NATIVE_UPGRADE_URL);
    });

    it("preserves Retry-After on a credits-lane visitor stop", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          jsonErrorResponse(
            429,
            {
              code: "too_many_concurrent_requests",
              message: "Too many concurrent gateway requests.",
            },
            { "retry-after": "5" },
          ),
        ),
      );

      const events = await collectEvents(
        createBuilderEngine().stream(BASE_OPTS),
      );
      const stop = events.find((e) => e.type === "stop");

      expect(stop?.error).toBe(GATEWAY_UNAVAILABLE_VISITOR_MESSAGE);
      expect(stop?.retryAfterMs).toBe(5_000);
    });

    it("masks detail and retains the request ID at the invalid_request stream boundary for visitors", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          jsonlResponse([
            {
              type: "stop",
              reason: "invalid_request",
              requestId: "req_visitor_example",
              detail: "Invalid tool result",
            },
          ]),
        ),
      );

      const engine = createBuilderEngine();
      const events = await collectEvents(engine.stream(BASE_OPTS));

      const stop = events.find((e) => e.type === "stop");
      expect(stop?.error).toBe(GATEWAY_UNAVAILABLE_VISITOR_MESSAGE);
      expect(stop?.errorCode).toBe("invalid_request");
      expect(stop?.providerRetryable).toBe(false);
      expect(stop?.requestId).toBe("req_visitor_example");
    });

    it("shows one visitor line for an unknown in-stream stop reason", async () => {
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            jsonlResponse([{ type: "stop", reason: "provider_exploded" }]),
          ),
      );

      const engine = createBuilderEngine();
      const events = await collectEvents(engine.stream(BASE_OPTS));

      const stop = events.find((e) => e.type === "stop");
      expect(stop?.reason).toBe("error");
      expect(stop?.error).toBe(GATEWAY_UNAVAILABLE_VISITOR_MESSAGE);
    });

    it("keeps owner copy in the workspace preview runtime", async () => {
      vi.stubEnv("FUSION_ENVIRONMENT", "preview");
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          jsonErrorResponse(403, {
            code: "gateway_not_enabled",
            message: "Gateway is not enabled for this space",
          }),
        ),
      );

      const events = await collectEvents(
        createBuilderEngine().stream(BASE_OPTS),
      );

      const stop = events.find((e) => e.type === "stop");
      expect(stop?.errorCode).toBe("gateway_not_enabled");
      expect(stop?.error).toBe("Gateway is not enabled for this space");
    });
  });

  it("maps inactive personal access token errors to Builder auth stop-error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("Invalid or inactive personal access token", {
          status: 403,
          headers: { "Content-Type": "text/plain" },
        }),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("builder_auth_error");
    expect(stop?.error).toContain("Builder authentication failed");
    expect(
      credentialState.recordBuilderGatewayAuthFailure,
    ).toHaveBeenCalledWith({
      status: 403,
      code: "builder_auth_error",
      provider: "builder",
      message:
        "Builder authentication failed. Sign in to Builder.io again in Settings (free tier available).",
    });
  });

  it("maps streamed personal access token errors to Builder auth stop-error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "error",
            error: "Invalid or inactive personal access token",
            requestId: "req_1",
          },
        ]),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("builder_auth_error");
    expect(stop?.error).toBe(
      "Builder authentication failed. Sign in to Builder.io again in Settings (free tier available).",
    );
    expect(stop?.error).not.toContain(
      "Invalid or inactive personal access token",
    );
    expect(
      credentialState.recordBuilderGatewayAuthFailure,
    ).toHaveBeenCalledWith({
      code: "builder_auth_error",
      provider: "builder",
      message:
        "Builder authentication failed. Sign in to Builder.io again in Settings (free tier available).",
    });
  });

  it("treats a bare streamed 'Unauthorized' as a model rejection, not a broken connection", async () => {
    // The gateway authenticated the request before streaming, so this means
    // the account cannot use this model. Recording a credential failure here
    // disconnected Builder for every model, including working ones.
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "error",
            error: "Unauthorized",
            requestId: "req_1",
          },
        ]),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("builder_model_unauthorized");
    expect(
      credentialState.recordBuilderGatewayAuthFailure,
    ).not.toHaveBeenCalled();
  });

  it("surfaces a non-JSON 4xx body (e.g. proxy HTML) in the error message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("<html><body>Bad Gateway</body></html>", {
          status: 502,
          headers: { "Content-Type": "text/html" },
        }),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("http_502");
    expect(stop?.error).toContain("Bad Gateway");
  });

  it("treats bare 402 (no structured code) as a credits-limit with upgrade CTA", async () => {
    credentialState.builderOrgName = "acme";
    vi.stubEnv("BUILDER_ORG_NAME", "acme");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("Payment Required", {
          status: 402,
          headers: { "Content-Type": "text/plain" },
        }),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.upgradeUrl).toBe(AGENT_NATIVE_UPGRADE_URL);
    expect(credentialState.sendBuilderCreditLimitNotice).not.toHaveBeenCalled();
  });

  it("maps 429 concurrency to a retryable stop event, message unchanged", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonErrorResponse(429, {
          code: "too_many_concurrent_requests",
          message: "Too many concurrent gateway requests.",
        }),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("too_many_concurrent_requests");
    expect(stop?.error).toBe("Too many concurrent gateway requests.");
    expect(stop?.statusCode).toBe(429);
    expect(stop?.providerRetryable).toBe(true);
  });

  it("propagates the HTTP Retry-After delay on a 429 stop event", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonErrorResponse(
          429,
          {
            code: "too_many_concurrent_requests",
            message: "Too many concurrent gateway requests.",
          },
          { "Retry-After": "5" },
        ),
      ),
    );

    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));
    const stop = events.find((e) => e.type === "stop");

    expect(stop?.statusCode).toBe(429);
    expect(stop?.providerRetryable).toBe(true);
    expect(stop?.retryAfterMs).toBe(5_000);
  });

  it("propagates the HTTP Retry-After delay on an ordinary 503 stop event", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          jsonErrorResponse(
            503,
            { message: "Service temporarily unavailable." },
            { "retry-after": "7" },
          ),
        ),
    );

    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));
    const stop = events.find((e) => e.type === "stop");

    expect(stop?.errorCode).toBe("http_503");
    expect(stop?.statusCode).toBe(503);
    expect(stop?.providerRetryable).toBe(true);
    expect(stop?.retryAfterMs).toBe(7_000);
  });

  it("caps an oversized HTTP Retry-After delay at 60 seconds", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          jsonErrorResponse(
            503,
            { message: "Service temporarily unavailable." },
            { "retry-after": "600" },
          ),
        ),
    );

    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));
    const stop = events.find((e) => e.type === "stop");

    expect(stop?.retryAfterMs).toBe(60_000);
  });

  it("maps daily gateway caps to a non-retryable error message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonErrorResponse(429, {
          code: "rate_limit_exceeded",
          message:
            "Daily gateway request cap reached (cap: 5000). Please try again tomorrow.",
        }),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("rate_limit_exceeded");
    expect(stop?.error).toBe(
      "Daily gateway request cap reached (cap: 5000). Please try again tomorrow.",
    );
  });

  it("aborts hung gateway requests before the host function timeout", async () => {
    vi.stubEnv("AGENT_NATIVE_BUILDER_GATEWAY_TIMEOUT_MS", "1");
    const fetchSpy = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(init.signal?.reason ?? new Error("aborted"));
          });
        }),
    );
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("builder_gateway_timeout");
    expect(stop?.error).toContain("Builder gateway timed out");
  });

  it("marks socket hangups as retryable gateway network errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("socket hang up")),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("builder_gateway_network_error");
    expect(stop?.error).toContain("Builder gateway network error");
    expect(stop?.error).toContain("socket hang up");
  });

  it("observes a gateway rejection while the dispatch guard is still pending", async () => {
    let releaseGuard!: () => void;
    const beforeModelDispatch = async <T>(dispatch: () => T) => {
      const value = dispatch();
      await new Promise<void>((resolve) => {
        releaseGuard = resolve;
      });
      return { started: true as const, value };
    };
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockRejectedValue(new Error("socket hang up")),
    );
    const unhandledRejections: unknown[] = [];
    const onUnhandledRejection = (reason: unknown) => {
      unhandledRejections.push(reason);
    };
    process.on("unhandledRejection", onUnhandledRejection);

    try {
      const eventsPromise = collectEvents(
        createBuilderEngine().stream({ ...BASE_OPTS, beforeModelDispatch }),
      );
      await vi.waitFor(() => expect(fetch).toHaveBeenCalledOnce());
      await new Promise<void>((resolve) => setImmediate(resolve));
      expect(unhandledRejections).toEqual([]);

      releaseGuard();
      const events = await eventsPromise;
      const stop = events.find((event) => event.type === "stop");
      expect(stop?.errorCode).toBe("builder_gateway_network_error");
      expect(stop?.error).toContain("socket hang up");
    } finally {
      process.off("unhandledRejection", onUnhandledRejection);
    }
  });

  it("tags Anthropic bare Connection error. stop events as gateway network errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "error",
            error: "Connection error.",
          },
        ]),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.error).toBe("Connection error.");
    expect(stop?.errorCode).toBe("builder_gateway_network_error");
  });

  it("tags retry-wrapped OpenAI TLS connection failures as gateway network errors", async () => {
    const error =
      "Failed after 2 attempts. Last error: Cannot connect to API: " +
      "0029217D3D7F0000:error:0A000438:SSL routines:ssl3_read_bytes:" +
      "tlsv1 alert internal error";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "error",
            error,
          },
        ]),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(
      engine.stream({ ...BASE_OPTS, model: "gpt-5-6-terra" }),
    );

    const stop = events.find((event) => event.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.error).toBe(error);
    expect(stop?.errorCode).toBe("builder_gateway_network_error");
  });

  it("keeps the hard timeout active while reading the gateway stream", async () => {
    vi.stubEnv("AGENT_NATIVE_BUILDER_GATEWAY_TIMEOUT_MS", "1");
    const fetchSpy = vi.fn((_url: string, init?: RequestInit) => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          init?.signal?.addEventListener("abort", () => {
            controller.error(init.signal?.reason ?? new Error("aborted"));
          });
        },
      });
      return Promise.resolve(
        new Response(stream, {
          status: 200,
          headers: { "Content-Type": "application/jsonl" },
        }),
      );
    });
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("builder_gateway_timeout");
    expect(stop?.error).toContain("Builder gateway timed out");
  });

  it("times out keepalive streams that do not honor fetch abort", async () => {
    vi.stubEnv("AGENT_NATIVE_BUILDER_GATEWAY_TIMEOUT_MS", "25");
    vi.useFakeTimers();
    const fetchSpy = vi.fn(() => {
      let interval: ReturnType<typeof setInterval> | undefined;
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          interval = setInterval(() => {
            controller.enqueue(
              new TextEncoder().encode(
                `${JSON.stringify({ type: "heartbeat" })}\n`,
              ),
            );
          }, 5);
        },
        cancel() {
          if (interval) clearInterval(interval);
        },
      });
      return Promise.resolve(
        new Response(stream, {
          status: 200,
          headers: { "Content-Type": "application/jsonl" },
        }),
      );
    });
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine();
    const eventsPromise = collectEvents(engine.stream(BASE_OPTS));
    await vi.advanceTimersByTimeAsync(30);
    const events = await eventsPromise;

    const stop = events.find((e) => e.type === "stop");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(events.some((e) => e.type === "gateway-heartbeat")).toBe(true);
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("builder_gateway_timeout");
    expect(stop?.error).toContain("Builder gateway timed out");
  });

  it("aborts at the 120s first-event deadline when nothing ever streams, even under the long local timeout cap", async () => {
    vi.useFakeTimers();
    const fetchSpy = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(init.signal?.reason ?? new Error("aborted"));
          });
        }),
    );
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine();
    const eventsPromise = collectEvents(engine.stream(BASE_OPTS));

    let settledEarly = false;
    void eventsPromise.then(() => {
      settledEarly = true;
    });
    await vi.advanceTimersByTimeAsync(119_000);
    expect(settledEarly).toBe(false);

    await vi.advanceTimersByTimeAsync(1_000);
    const events = await eventsPromise;

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("builder_gateway_timeout");
    expect(stop?.error).toContain("120s");
  });

  it("still enforces the full local total deadline once the stream produces a real event", async () => {
    vi.useFakeTimers();
    const fetchSpy = vi.fn((_url: string, init?: RequestInit) => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(
            new TextEncoder().encode(
              `${JSON.stringify({ type: "text-delta", text: "hi" })}\n`,
            ),
          );
          init?.signal?.addEventListener("abort", () => {
            controller.error(init.signal?.reason ?? new Error("aborted"));
          });
        },
      });
      return Promise.resolve(
        new Response(stream, {
          status: 200,
          headers: { "Content-Type": "application/jsonl" },
        }),
      );
    });
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine();
    const eventsPromise = collectEvents(engine.stream(BASE_OPTS));

    let settledEarly = false;
    void eventsPromise.then(() => {
      settledEarly = true;
    });
    await vi.advanceTimersByTimeAsync(120_000);
    expect(settledEarly).toBe(false);

    await vi.advanceTimersByTimeAsync(720_000);
    const events = await eventsPromise;

    expect(events.some((e) => e.type === "text-delta")).toBe(true);
    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("builder_gateway_timeout");
    expect(stop?.error).toContain("840s");
  });

  it("keeps the pre-first-event deadline at the hosted foreground cap (45s) instead of extending it to 120s", async () => {
    vi.stubEnv("NETLIFY", "true");
    vi.useFakeTimers();
    const fetchSpy = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(init.signal?.reason ?? new Error("aborted"));
          });
        }),
    );
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine();
    const eventsPromise = collectEvents(engine.stream(BASE_OPTS));
    await vi.advanceTimersByTimeAsync(45_000);
    const events = await eventsPromise;

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("builder_gateway_timeout");
    expect(stop?.error).toContain("45s");
  });

  it.each<[string, () => void]>([
    ["Cloud Run", () => vi.stubEnv("K_SERVICE", "analytics-api")],
    ["Fly", () => vi.stubEnv("FLY_APP_NAME", "analytics")],
    ["Render", () => vi.stubEnv("RENDER", "true")],
  ])(
    "does not cut a slow first response at 45s on a streaming host (%s)",
    async (_host, markHost) => {
      markHost();
      vi.useFakeTimers();
      const fetchSpy = vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              reject(init.signal?.reason ?? new Error("aborted"));
            });
          }),
      );
      vi.stubGlobal("fetch", fetchSpy);

      const engine = createBuilderEngine();
      const eventsPromise = collectEvents(engine.stream(BASE_OPTS));
      let settledEarly = false;
      void eventsPromise.then(() => {
        settledEarly = true;
      });
      await vi.advanceTimersByTimeAsync(60_000);
      expect(settledEarly).toBe(false);

      await vi.advanceTimersByTimeAsync(60_000);
      const events = await eventsPromise;

      const stop = events.find((e) => e.type === "stop");
      expect(stop?.errorCode).toBe("builder_gateway_timeout");
      expect(stop?.error).toContain("120s");
    },
  );

  it("does not let heartbeat frames extend the first-event deadline past 120s", async () => {
    vi.useFakeTimers();
    const fetchSpy = vi.fn(() => {
      let interval: ReturnType<typeof setInterval> | undefined;
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          interval = setInterval(() => {
            controller.enqueue(
              new TextEncoder().encode(
                `${JSON.stringify({ type: "heartbeat" })}\n`,
              ),
            );
          }, 5_000);
        },
        cancel() {
          if (interval) clearInterval(interval);
        },
      });
      return Promise.resolve(
        new Response(stream, {
          status: 200,
          headers: { "Content-Type": "application/jsonl" },
        }),
      );
    });
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine();
    const eventsPromise = collectEvents(engine.stream(BASE_OPTS));
    await vi.advanceTimersByTimeAsync(120_000);
    const events = await eventsPromise;

    expect(events.some((e) => e.type === "gateway-heartbeat")).toBe(true);
    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("builder_gateway_timeout");
    expect(stop?.error).toContain("120s");
  });

  it("caps configured gateway timeouts with room before the 60s serverless function limit", async () => {
    vi.stubEnv("NETLIFY", "true");
    vi.stubEnv("AGENT_NATIVE_BUILDER_GATEWAY_TIMEOUT_MS", "60000");
    vi.useFakeTimers();
    const fetchSpy = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(init.signal?.reason ?? new Error("aborted"));
          });
        }),
    );
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine();
    const eventsPromise = collectEvents(engine.stream(BASE_OPTS));
    await vi.advanceTimersByTimeAsync(45_000);
    const events = await eventsPromise;

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("builder_gateway_timeout");
    expect(stop?.error).toContain("45s");
  });

  it("allows background function gateway timeouts above the foreground cap", async () => {
    vi.stubEnv("NETLIFY", "true");
    vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "server-agent-background");
    vi.stubEnv("AGENT_NATIVE_BUILDER_GATEWAY_TIMEOUT_MS", "60000");
    vi.useFakeTimers();
    const fetchSpy = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(init.signal?.reason ?? new Error("aborted"));
          });
        }),
    );
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine();
    const eventsPromise = collectEvents(engine.stream(BASE_OPTS));
    await vi.advanceTimersByTimeAsync(45_000);

    let settledEarly = false;
    void eventsPromise.then(() => {
      settledEarly = true;
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(settledEarly).toBe(false);

    await vi.advanceTimersByTimeAsync(15_000);
    const events = await eventsPromise;

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("builder_gateway_timeout");
    expect(stop?.error).toContain("60s");
  });

  it("maps mid-stream rate_limited into a retryable error stop", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          { type: "text-delta", text: "partial..." },
          {
            type: "stop",
            reason: "rate_limited",
            requestId: "req_1",
            error: "retries exhausted",
          },
        ]),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("rate_limited");
    expect(stop?.error?.toLowerCase()).toContain("rate_limit");
  });

  it("canonicalizes coded Builder internal-error envelopes", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "error",
            code: "provider_internal_error",
            error:
              "Sorry, we ran into an issue processing your request. ERROR ID: bebaeb5da13441539790834b63ff955a",
          },
        ]),
      ),
    );

    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.errorCode).toBe("builder_gateway_internal_error");
    expect(stop?.providerRetryable).toBe(true);
  });

  it("canonicalizes coded Builder internal-error HTTP responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonErrorResponse(500, {
          code: "provider_internal_error",
          message:
            "Sorry, we ran into an issue processing your request. ERROR ID: bebaeb5da13441539790834b63ff955a",
        }),
      ),
    );

    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.errorCode).toBe("builder_gateway_internal_error");
    expect(stop?.providerRetryable).toBe(true);
    expect(stop?.statusCode).toBe(500);
  });

  it("canonicalizes message-only Builder internal-error HTTP responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonErrorResponse(500, {
          message:
            "Sorry, we ran into an issue processing your request. ERROR ID: bebaeb5da13441539790834b63ff955a",
        }),
      ),
    );

    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.errorCode).toBe("builder_gateway_internal_error");
    expect(stop?.providerRetryable).toBe(true);
    expect(stop?.statusCode).toBe(500);
  });

  it("preserves provider_internal_error for non-envelope messages", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "error",
            code: "provider_internal_error",
            error: "upstream provider failed",
          },
        ]),
      ),
    );

    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.errorCode).toBe("provider_internal_error");
    expect(stop?.providerRetryable).toBeUndefined();
  });

  it.each([
    {
      name: "object detail",
      event: { detail: { message: "invalid" } },
      error: "Builder gateway returned an invalid error detail.",
    },
    {
      name: "array detail",
      event: { detail: ["invalid"] },
      error: "Builder gateway returned an invalid error detail.",
    },
    {
      name: "numeric detail",
      event: { detail: 42 },
      error: "Builder gateway returned an invalid error detail.",
    },
    {
      name: "invalid error with valid detail",
      event: { error: { toString: null }, detail: "Invalid request detail" },
      error: "Invalid request detail",
    },
  ])(
    "handles non-string invalid_request stream fields ($name)",
    async ({ event, error }) => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          jsonlResponse([
            {
              type: "stop",
              reason: "invalid_request",
              requestId: "req_untrusted_example",
              ...event,
            },
          ]),
        ),
      );

      const events = await collectEvents(
        createBuilderEngine().stream(BASE_OPTS),
      );
      expect(events.find((item) => item.type === "stop")).toMatchObject({
        reason: "error",
        error,
        errorCode: "invalid_request",
        providerRetryable: false,
        requestId: "req_untrusted_example",
      });
    },
  );

  it("retains the request ID at the invalid_request stream boundary", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "invalid_request",
            requestId: "req_example",
            error: "Invalid request",
          },
        ]),
      ),
    );

    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));
    expect(events.find((event) => event.type === "stop")).toMatchObject({
      reason: "error",
      error: "Invalid request",
      errorCode: "invalid_request",
      providerRetryable: false,
      requestId: "req_example",
    });
  });

  it.each([
    {
      name: "detail only",
      event: { detail: "Invalid tool result; temporarily unavailable" },
      error: "Invalid tool result; temporarily unavailable",
      errorCode: "invalid_request",
      providerRetryable: false,
    },
    {
      name: "message takes precedence over detail",
      event: { message: "Invalid message", detail: "Ignored detail" },
      error: "Invalid message",
      errorCode: "invalid_request",
      providerRetryable: false,
    },
    {
      name: "error takes precedence over message and detail",
      event: {
        error: "Invalid error",
        message: "Ignored message",
        detail: "Ignored detail",
      },
      error: "Invalid error",
      errorCode: "invalid_request",
      providerRetryable: false,
    },
    {
      name: "no detail",
      event: {},
      error: "Builder gateway rejected the request as malformed.",
      errorCode: "invalid_request",
      providerRetryable: false,
    },
    {
      name: "uncoded internal error detail",
      event: {
        detail:
          "Sorry, this was caused by an internal error. ERROR ID: 12345678",
      },
      error: "Sorry, this was caused by an internal error. ERROR ID: 12345678",
      errorCode: "builder_gateway_internal_error",
      providerRetryable: false,
    },
    {
      name: "coded internal error detail",
      event: {
        errorCode: "provider_internal_error",
        detail:
          "Sorry, this was caused by an internal error. ERROR ID: 12345678",
      },
      error: "Sorry, this was caused by an internal error. ERROR ID: 12345678",
      errorCode: "builder_gateway_internal_error",
      providerRetryable: true,
    },
  ])(
    "uses message fallback and preserves classification at the invalid_request stream boundary ($name)",
    async ({ event, error, errorCode, providerRetryable }) => {
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            jsonlResponse([
              { type: "stop", reason: "invalid_request", ...event },
            ]),
          ),
      );

      const events = await collectEvents(
        createBuilderEngine().stream(BASE_OPTS),
      );
      expect(events.find((item) => item.type === "stop")).toMatchObject({
        reason: "error",
        error,
        errorCode,
        providerRetryable,
      });
    },
  );

  it("keeps invalid_request stop reasons terminal when the message looks transient", async () => {
    const privateProviderMessage =
      "The request timed out while the upstream provider was temporarily unavailable.";
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "invalid_request",
            requestId: "req_bad_history",
            error: privateProviderMessage,
            errorCode: "tool_message_shape_invalid",
          },
        ]),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("tool_message_shape_invalid");
    expect(stop?.error).toContain("temporarily unavailable");
    expect(stop?.providerRetryable).toBe(false);
    expect(warning).toHaveBeenCalledWith(
      expect.stringContaining("requestId=req_bad_history"),
    );
    expect(warning.mock.calls.flat().join(" ")).not.toContain(
      privateProviderMessage,
    );
  });

  it.each([
    ["invalid_request", "errorCode"],
    ["error", "errorCode"],
    ["error", "code"],
  ] as const)(
    "keeps a request_not_read stop (reason %s, %s) terminal when the message looks transient",
    async (reason, codeField) => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      vi.spyOn(console, "error").mockImplementation(() => {});
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          jsonlResponse([
            {
              type: "stop",
              reason,
              requestId: "req_unread",
              error:
                'Model "gpt-6-luna" did not read the request; the upstream provider timed out.',
              [codeField]: "request_not_read",
            },
          ]),
        ),
      );

      const events = await collectEvents(
        createBuilderEngine().stream(BASE_OPTS),
      );

      const stop = events.find((e) => e.type === "stop");
      expect(stop?.reason).toBe("error");
      expect(stop?.errorCode).toBe("request_not_read");
      expect(stop?.providerRetryable).toBe(false);
    },
  );

  it("treats an uncoded masked envelope on invalid_request as a non-retryable internal error", async () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "invalid_request",
            requestId: "req_masked_envelope",
            error:
              "Sorry, this was caused by an internal error. ERROR ID: ee0d523bbb22473387d71fd97da220ea",
          },
        ]),
      ),
    );

    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.errorCode).toBe("builder_gateway_internal_error");
    expect(stop?.providerRetryable).toBe(false);
    const logged = warning.mock.calls.flat().join(" ");
    expect(logged).toContain("requestId=req_masked_envelope");
    expect(logged).toContain("providerMessagePresent=true");
    expect(logged).toContain("code=builder_gateway_internal_error");
    expect(logged).toContain(
      `requestShape=${JSON.stringify(stop?.requestShape)}`,
    );
    expect(stop?.requestShape).toMatchObject({
      payloadBytes: expect.any(Number),
      toolCount: 0,
      messageCount: 1,
      toolBytes: 0,
      systemBytes: expect.any(Number),
      maxOutputTokens: DEFAULT_BUILDER_MAX_OUTPUT_TOKENS,
      reasoningEffort: null,
    });
    expect(logged).not.toContain("Sorry, this was caused by an internal error");
  });

  it.each([
    {
      name: "only error",
      event: { error: "x" },
      expected: "providerMessagePresent=true",
    },
    {
      name: "only message",
      event: { message: "x" },
      expected: "providerMessagePresent=true",
    },
    {
      name: "only detail",
      event: { detail: "x" },
      expected: "providerMessagePresent=true",
    },
    {
      name: "none of them",
      event: {},
      expected: "providerMessagePresent=false",
    },
  ])(
    "logs whether the gateway sent a message ($name)",
    async ({ event, expected }) => {
      const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            jsonlResponse([
              { type: "stop", reason: "invalid_request", ...event },
            ]),
          ),
      );

      await collectEvents(createBuilderEngine().stream(BASE_OPTS));

      const logged = warning.mock.calls.flat().join(" ");
      expect(logged).toContain(expected);
      expect(logged).toContain("requestId=(none)");
    },
  );

  it("keeps a provider_internal_error envelope on invalid_request retryable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "invalid_request",
            requestId: "req_coded_envelope",
            errorCode: "provider_internal_error",
            error:
              "Sorry, we ran into an issue processing your request. ERROR ID: bebaeb5da13441539790834b63ff955a",
          },
        ]),
      ),
    );

    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.errorCode).toBe("builder_gateway_internal_error");
    expect(stop?.providerRetryable).toBe(true);
  });

  it("keeps an uncoded invalid_request terminal and carries its request ID", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "invalid_request",
            requestId: "req_plain_invalid",
            error:
              "messages.3: tool_use block must have a corresponding tool_result",
          },
        ]),
      ),
    );

    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.errorCode).toBe("invalid_request");
    expect(stop?.providerRetryable).toBe(false);
    expect(stop?.requestId).toBe("req_plain_invalid");
  });

  it.each([
    { reason: "refusal" },
    { reason: "content-filter" },
    { reason: "error", errorCode: "content_filter" },
  ])("preserves a typed gateway refusal ($reason)", async (stop) => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonlResponse([{ type: "stop", ...stop }])),
    );

    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));
    expect(events.at(-1)).toEqual({ type: "stop", reason: "refusal" });
  });

  it("keeps unclassified no-detail gateway stop errors as failures", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "error",
            requestId: "req_no_detail",
          },
        ]),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("builder_gateway_error");
    expect(stop?.error).toBe("Gateway error (no detail)");
  });

  it("marks no-detail transient gateway codes as retryable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "error",
            code: "overloaded_error",
            requestId: "req_overloaded",
            privateDiagnostic: "must not be surfaced",
          },
        ]),
      ),
    );

    const events = await collectEvents(createBuilderEngine().stream(BASE_OPTS));

    const stop = events.find((event) => event.type === "stop");
    expect(stop).toMatchObject({
      reason: "error",
      errorCode: "overloaded_error",
      error: "Gateway error (no detail)",
      providerRetryable: true,
    });
    expect(JSON.stringify(stop)).not.toContain("must not be surfaced");
  });

  it("keeps no-detail invalid_request gateway errors terminal", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "error",
            code: "invalid_request",
            requestId: "req_invalid_request",
            privateDiagnostic: "must not be surfaced",
          },
        ]),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop).toMatchObject({
      reason: "error",
      errorCode: "invalid_request",
      error: "Gateway error (no detail)",
      providerRetryable: false,
      requestId: "req_invalid_request",
    });
    expect(JSON.stringify(stop)).not.toContain("must not be surfaced");
  });

  it("omits named run errors from gateway transport Monitoring payloads", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "gateway-run-privacy",
      track: (event) => {
        events.push(event);
      },
    });
    const unregister = captureErrorModule.registerErrorCaptureProvider(
      "gateway-run-privacy",
      captureException,
    );
    const message = "Jane Doe's notes are locked";
    const error = new TypeError(`connection reset: ${message}`);
    error.stack = `TypeError: connection reset: ${message}\n    at streamNotes (/app/notes.ts:10:2)`;
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(error));
    try {
      await collectEvents(createBuilderEngine().stream(BASE_OPTS));
      const payload = events.find((event) => event.name === "$exception");
      expect(payload).toBeDefined();
      expect(JSON.stringify(payload)).not.toContain("Jane Doe");
      expect(payload?.properties).toMatchObject({
        exceptionType: "TypeError",
        exceptionTags: { errorCode: "builder_gateway_network_error" },
      });
      expect(payload?.properties?.exceptionStack).toContain("at streamNotes");
    } finally {
      unregister();
      unregisterTrackingProvider("gateway-run-privacy");
    }
  });

  it("omits ambiguous gateway stop payloads from Monitoring", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "gateway-run-privacy",
      track: (event) => {
        events.push(event);
      },
    });
    const unregister = captureErrorModule.registerErrorCaptureProvider(
      "gateway-run-privacy",
      captureException,
    );
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "error",
            requestId: "req_no_detail",
            providerNote: "Jane Doe's notes are locked",
          },
        ]),
      ),
    );
    try {
      await collectEvents(createBuilderEngine().stream(BASE_OPTS));
      const payload = events.find((event) => event.name === "$exception");
      expect(payload).toBeDefined();
      expect(JSON.stringify(payload)).not.toContain("Jane Doe");
      expect(payload?.properties).toMatchObject({
        exceptionTags: {
          errorCode: "builder_gateway_error",
          gatewayRequestId: "req_no_detail",
        },
      });
    } finally {
      unregister();
      unregisterTrackingProvider("gateway-run-privacy");
    }
  });

  it.each([
    { code: "overloaded_error", classification: "overloaded_error" },
    { code: "  OvErLoAdEd_ErRoR  ", classification: "overloaded_error" },
    { code: "rate_limited", classification: "rate_limited" },
    { code: "rate_limit_exceeded", classification: "rate_limit_exceeded" },
    {
      code: "too_many_concurrent_requests",
      classification: "too_many_concurrent_requests",
    },
    { code: "invalid_request", classification: "invalid_request" },
    { code: "invalid_request_error", classification: "invalid_request_error" },
    {
      code: "provider_internal_error",
      classification: "provider_internal_error",
    },
    {
      code: "builder_gateway_internal_error",
      classification: "builder_gateway_internal_error",
    },
    {
      code: "context_length_exceeded",
      classification: "context_length_exceeded",
    },
    { code: "input_too_long", classification: "input_too_long" },
    { code: undefined, classification: undefined },
    { code: "private_canary_code_4c7d1e", classification: undefined },
    { code: "  private_canary_Unknown_4c7d1e  ", classification: undefined },
    {
      code: "overloaded_error_private_canary_4c7d1e",
      classification: undefined,
    },
  ])(
    "captures only a known no-detail provider classification for $code",
    async ({ code, classification }) => {
      const events: TrackingEvent[] = [];
      const contexts: captureErrorModule.CaptureErrorContext[] = [];
      registerTrackingProvider({
        name: "gateway-no-detail-classification",
        track: (event) => events.push(event),
      });
      const unregister = captureErrorModule.registerErrorCaptureProvider(
        "gateway-no-detail-classification",
        (error, context) => {
          contexts.push(context);
          captureException(error, context);
        },
      );
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          jsonlResponse([
            {
              type: "stop",
              reason: "error",
              code,
              requestId: "req_no_detail",
              providerNote: "private_canary_note_4c7d1e",
            },
          ]),
        ),
      );
      try {
        const streamEvents = await collectEvents(
          createBuilderEngine().stream(BASE_OPTS),
        );
        expect(
          streamEvents.find((event) => event.type === "stop"),
        ).toMatchObject({
          reason: "error",
          error: "Gateway error (no detail)",
          errorCode: code ?? "builder_gateway_error",
        });
        expect(contexts).toHaveLength(1);
        expect(contexts[0].tags?.providerErrorCode).toBe(classification);
        expect(contexts[0].contexts?.builderGateway?.providerErrorCode).toBe(
          classification,
        );
        const exceptions = events.filter(
          (event) => event.name === "$exception",
        );
        expect(exceptions).toHaveLength(1);
        expect(exceptions[0].properties?.exceptionTags).toMatchObject({
          errorCode: "builder_gateway_error",
          ...(classification ? { providerErrorCode: classification } : {}),
        });
        if (!classification) {
          expect(exceptions[0].properties?.exceptionTags).not.toHaveProperty(
            "providerErrorCode",
          );
        }
        expect(JSON.stringify([contexts, exceptions])).not.toContain(
          "private_canary",
        );
      } finally {
        unregister();
        unregisterTrackingProvider("gateway-no-detail-classification");
      }
    },
  );

  it("captures no-detail gateway stop errors to Sentry with model + requestId tags", async () => {
    const captureSpy = vi
      .spyOn(captureErrorModule, "captureError")
      .mockReturnValue(undefined);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "error",
            requestId: "req_no_detail",
            privateDiagnostic: "must not be captured",
          },
        ]),
      ),
    );

    const engine = createBuilderEngine();
    await collectEvents(engine.stream(BASE_OPTS));

    expect(captureSpy).toHaveBeenCalledTimes(1);
    const [capturedErr, capturedCtx] = captureSpy.mock.calls[0];
    expect((capturedErr as Error).name).toBe("BuilderGatewayNoDetailError");
    expect((capturedErr as Error).message).toContain("req_no_detail");
    expect(capturedCtx?.tags?.errorCode).toBe("builder_gateway_error");
    expect(capturedCtx?.tags?.model).toBe(BASE_OPTS.model);
    expect(capturedCtx?.tags?.gatewayRequestId).toBe("req_no_detail");
    expect(capturedCtx?.tags?.source).toBe("builder-engine");
    expect(capturedCtx?.extra?.gatewayOrigin).toBe("https://test.example");
    expect(JSON.stringify(capturedCtx)).not.toContain("must not be captured");
    expect(capturedCtx?.contexts?.builderGateway?.requestId).toBe(
      "req_no_detail",
    );
  });

  it("carries the request shape on a gateway 500", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "error",
            requestId: "req_shape",
            error:
              "Sorry, we ran into an issue processing your request. ERROR ID: 044be17f44d546c7875a4df879e6749f",
          },
        ]),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(
      engine.stream({
        ...BASE_OPTS,
        tools: [
          {
            name: "list-dashboards",
            description: "List dashboards",
            inputSchema: { type: "object", properties: {}, required: [] },
          },
        ],
        messages: [
          { role: "user", content: [{ type: "text", text: "Hi" }] },
          { role: "assistant", content: [{ type: "text", text: "Hello" }] },
        ],
      }),
    );

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("builder_gateway_internal_error");
    expect(stop?.error).toBe(
      "Sorry, we ran into an issue processing your request. ERROR ID: 044be17f44d546c7875a4df879e6749f",
    );
    expect(stop?.requestShape).toMatchObject({
      model: BASE_OPTS.model,
      toolCount: 1,
      messageCount: 2,
    });
    const sentBody = (globalThis.fetch as any).mock.calls[0][1].body as string;
    expect(stop?.requestShape?.payloadBytes).toBe(
      new TextEncoder().encode(sentBody).length,
    );
    const body = JSON.parse(sentBody);
    expect(stop?.requestShape?.toolBytes).toBe(
      new TextEncoder().encode(JSON.stringify(body.tools)).length,
    );
    expect(stop?.requestShape?.systemBytes).toBe(
      new TextEncoder().encode(JSON.stringify(body.system)).length,
    );
  });

  it("diagnoses a reasoning-only stop without logging its content", async () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          { type: "thinking-delta", text: "Private reasoning content" },
          { type: "usage", inputTokens: 900, outputTokens: 64_000 },
          { type: "stop", reason: "max_tokens" },
        ]),
      ),
    );

    const events = await collectEvents(
      createBuilderEngine().stream({
        ...BASE_OPTS,
        model: "gpt-6-luna",
        maxOutputTokens: 64_000,
        reasoningEffort: "low",
      }),
    );

    expect(events.at(-1)).toEqual({ type: "stop", reason: "max_tokens" });
    const logged = warning.mock.calls.flat().join(" ");
    expect(logged).toContain("empty stop reason=max_tokens");
    expect(logged).toContain('"maxOutputTokens":64000');
    expect(logged).toContain('"reasoningEffort":"low"');
    expect(logged).toContain("outputTokens=64000");
    expect(logged).not.toContain("Private reasoning content");
  });

  it("caps Builder provider tools at 128 and keeps tool-search", async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValue(jsonlResponse([{ type: "stop", reason: "end_turn" }]));
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine();
    await collectEvents(
      engine.stream({
        ...BASE_OPTS,
        tools: Array.from({ length: 129 }, (_, index) =>
          makeTool(index === 128 ? "tool-search" : `tool-${index}`),
        ),
      }),
    );

    const body = JSON.parse(fetchSpy.mock.calls[0][1].body as string);
    expect(body.tools).toHaveLength(128);
    expect(body.tools.map((tool: { name: string }) => tool.name)).toContain(
      "tool-search",
    );
    expect(body.tools.map((tool: { name: string }) => tool.name)).not.toContain(
      "tool-127",
    );
  });

  it("omits the request shape when the run failed before the request", async () => {
    credentialState.builderPrivateKey = null;
    vi.unstubAllEnvs();
    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));
    const stop = events.find((e) => e.type === "stop");
    expect(stop?.errorCode).toBe("missing_credentials");
    expect(stop?.requestShape).toBeUndefined();
  });

  it("does not capture to Sentry when the gateway provides an explicit error detail", async () => {
    const captureSpy = vi
      .spyOn(captureErrorModule, "captureError")
      .mockReturnValue(undefined);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          {
            type: "stop",
            reason: "error",
            requestId: "req_with_detail",
            error: "upstream provider rejected the model",
          },
        ]),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.error).toContain("upstream provider rejected the model");
    expect(captureSpy).not.toHaveBeenCalled();
  });

  it("processes a final event without a trailing newline", async () => {
    const body =
      JSON.stringify({ type: "text-delta", text: "hi" }) +
      "\n" +
      JSON.stringify({ type: "stop", reason: "end_turn" });
    const encoded = new TextEncoder().encode(body);
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoded);
        controller.close();
      },
    });
    const response = new Response(stream, {
      status: 200,
      headers: { "Content-Type": "application/jsonl" },
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("end_turn");
    expect(stop?.error).toBeUndefined();
    expect(events.some((e) => e.type === "text-delta" && e.text === "hi")).toBe(
      true,
    );
  });

  it("normalizes gateway reasoning deltas into thinking events and final content", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonlResponse([
          { type: "reasoning-delta", text: "Check the schema. " },
          { type: "reasoning-delta", text: "Then answer.", signature: "sig-1" },
          { type: "text-delta", text: "Done." },
          { type: "stop", reason: "end_turn" },
        ]),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    expect(events.filter((e) => e.type === "thinking-delta")).toEqual([
      { type: "thinking-delta", text: "Check the schema. " },
      { type: "thinking-delta", text: "Then answer.", signature: "sig-1" },
    ]);
    expect(events).toContainEqual({
      type: "assistant-content",
      parts: [
        {
          type: "thinking",
          text: "Check the schema. Then answer.",
          signature: "sig-1",
        },
        { type: "text", text: "Done." },
      ],
    });
  });

  it("surfaces invalid JSONL lines as a stop-error", async () => {
    const body = "not a json\n";
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(body));
        controller.close();
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(stream, {
          status: 200,
          headers: { "Content-Type": "application/jsonl" },
        }),
      ),
    );

    const engine = createBuilderEngine();
    const events = await collectEvents(engine.stream(BASE_OPTS));

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.error).toContain("invalid JSONL");
  });

  it("forwards reasoning_effort mapped from Anthropic thinking.budgetTokens", async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValue(
        jsonlResponse([
          { type: "stop", reason: "end_turn", requestId: "req_1" },
        ]),
      );
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine();
    await collectEvents(
      engine.stream({
        ...BASE_OPTS,
        providerOptions: {
          anthropic: { thinking: { type: "enabled", budgetTokens: 10000 } },
        },
      }),
    );

    const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
    expect(body.reasoning_effort).toBe("high");
  });

  it("forwards explicit reasoning_effort without budget mapping", async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValue(
        jsonlResponse([
          { type: "stop", reason: "end_turn", requestId: "req_1" },
        ]),
      );
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine();
    await collectEvents(
      engine.stream({
        ...BASE_OPTS,
        model: "claude-opus-4-8",
        reasoningEffort: "xhigh",
      }),
    );

    const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
    expect(body.reasoning_effort).toBe("xhigh");
  });

  it("sends no reasoning_effort when none is chosen for an effort-capable Claude model", async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValue(
        jsonlResponse([
          { type: "stop", reason: "end_turn", requestId: "req_1" },
        ]),
      );
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine();
    await collectEvents(
      engine.stream({ ...BASE_OPTS, model: "claude-fable-5" }),
    );

    const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
    expect(body).not.toHaveProperty("reasoning_effort");
  });

  it("sends no reasoning_effort when none is chosen for Luna", async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValue(
        jsonlResponse([
          { type: "stop", reason: "end_turn", requestId: "req_1" },
        ]),
      );
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine();
    await collectEvents(engine.stream({ ...BASE_OPTS, model: "gpt-5-6-luna" }));

    const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
    expect(body).not.toHaveProperty("reasoning_effort");
  });

  it.each(["high", "low"] as const)(
    "sends %s GPT reasoning effort and includes the configured budget with tools",
    async (reasoningEffort) => {
      const fetchSpy = vi
        .fn()
        .mockResolvedValue(
          jsonlResponse([
            { type: "stop", reason: "end_turn", requestId: "req_1" },
          ]),
        );
      vi.stubGlobal("fetch", fetchSpy);

      const engine = createBuilderEngine();
      await collectEvents(
        engine.stream({
          ...BASE_OPTS,
          model: "gpt-6-2-sol",
          maxOutputTokens: 128_000,
          reasoningEffort,
          tools: [
            {
              name: "list_items",
              description: "List items",
              inputSchema: { type: "object", properties: {} },
            },
          ],
        }),
      );

      const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
      expect(body.max_tokens).toBe(128_000);
      expect(body.reasoning_effort).toBe(reasoningEffort);
      expect(body.tools).toHaveLength(1);
    },
  );

  it("omits unsupported reasoning_effort from tool requests", async () => {
    const requestBodies: Record<string, unknown>[] = [];
    const server = createServer((request, response) => {
      const chunks: Buffer[] = [];
      request.on("data", (chunk: Buffer) => chunks.push(chunk));
      request.on("end", () => {
        requestBodies.push(
          JSON.parse(Buffer.concat(chunks).toString()) as Record<
            string,
            unknown
          >,
        );
        response.writeHead(200, { "content-type": "application/jsonl" });
        response.end(
          '{"type":"stop","reason":"end_turn","requestId":"local"}\n',
        );
      });
    });
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });

    try {
      const address = server.address();
      if (!address || typeof address === "string") {
        throw new Error("Local gateway did not bind to a TCP port");
      }
      vi.stubEnv(
        "BUILDER_GATEWAY_BASE_URL",
        `http://127.0.0.1:${address.port}/v1`,
      );

      const engine = createBuilderEngine();
      await collectEvents(
        engine.stream({
          ...BASE_OPTS,
          model: "gpt-6-luna",
          reasoningEffort: "high",
          tools: [
            {
              name: "list_items",
              description: "List items",
              inputSchema: { type: "object", properties: {} },
            },
          ],
        }),
      );

      expect(requestBodies).toHaveLength(1);
      expect(requestBodies[0].tools).toHaveLength(1);
      expect(requestBodies[0]).not.toHaveProperty("reasoning_effort");
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  });

  it("omits reasoning_effort for a GPT model when explicit effort is none", async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValue(
        jsonlResponse([
          { type: "stop", reason: "end_turn", requestId: "req_1" },
        ]),
      );
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine();
    await collectEvents(
      engine.stream({
        ...BASE_OPTS,
        model: "gpt-5-6-luna",
        reasoningEffort: "none",
        tools: [
          {
            name: "list_items",
            description: "List items",
            inputSchema: { type: "object", properties: {} },
          },
        ],
      }),
    );

    const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
    expect(body.reasoning_effort).toBeUndefined();
  });

  it("keeps full reasoning_effort for a Claude model when tools are present", async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValue(
        jsonlResponse([
          { type: "stop", reason: "end_turn", requestId: "req_1" },
        ]),
      );
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine();
    await collectEvents(
      engine.stream({
        ...BASE_OPTS,
        reasoningEffort: "high",
        tools: [
          {
            name: "list_items",
            description: "List items",
            inputSchema: { type: "object", properties: {} },
          },
        ],
      }),
    );

    const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
    expect(body.reasoning_effort).toBe("high");
  });

  it("omits reasoning_effort by default for a non-reasoning model", async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValue(
        jsonlResponse([
          { type: "stop", reason: "end_turn", requestId: "req_1" },
        ]),
      );
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine();
    await collectEvents(
      engine.stream({ ...BASE_OPTS, model: "llama-3.3-70b-versatile" }),
    );

    const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
    expect(body.reasoning_effort).toBeUndefined();
  });

  it("omits reasoning_effort when explicit effort is none", async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValue(
        jsonlResponse([
          { type: "stop", reason: "end_turn", requestId: "req_1" },
        ]),
      );
    vi.stubGlobal("fetch", fetchSpy);

    const engine = createBuilderEngine();
    await collectEvents(
      engine.stream({ ...BASE_OPTS, reasoningEffort: "none" }),
    );

    const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
    expect(body.reasoning_effort).toBeUndefined();
  });
});
