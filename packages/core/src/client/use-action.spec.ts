// oracle-change: diagnostics now live in ActionError.cause; message is catalog copy.
import i18next from "i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const analyticsMocks = vi.hoisted(() => ({
  trackEvent: vi.fn(),
}));
vi.mock("./analytics.js", () => analyticsMocks);

const sessionMocks = vi.hoisted(() => ({
  recheckSessionAfterUnauthorized: vi.fn(),
}));
vi.mock("./use-session.js", () => sessionMocks);

import {
  ActionCircuitOpenError,
  recordActionFailure,
  resetActionFailureCircuits,
} from "./action-failure-circuit.js";
import {
  notifySessionIdentityPublished,
  recordSessionIdentity,
} from "./session-identity.js";
import {
  ACTION_KEEPALIVE_BODY_BUDGET_BYTES,
  actionErrorMessage,
  callAction,
  callActionBlob,
  callActionWithRetry,
  computePageHidden,
  forgetUiActionCapability,
  defaultActionQueryRetry,
  defaultActionQueryRetryDelay,
  guardActionQueryRefetchInterval,
  prepareUiActionCapability,
  serializeActionQueryParams,
  shouldRetryActionQueryForError,
  tryCallActionKeepalive,
} from "./use-action.js";

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

afterEach(() => {
  forgetUiActionCapability();
  recordSessionIdentity(undefined);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  delete (
    globalThis as typeof globalThis & {
      __AGENT_NATIVE_BUILD_ID__?: string;
      __AGENT_NATIVE_CLIENT_COMPATIBILITY_VERSION__?: string;
    }
  ).__AGENT_NATIVE_BUILD_ID__;
  delete (
    globalThis as typeof globalThis & {
      __AGENT_NATIVE_CLIENT_COMPATIBILITY_VERSION__?: string;
    }
  ).__AGENT_NATIVE_CLIENT_COMPATIBILITY_VERSION__;
});

describe("serializeActionQueryParams", () => {
  it("serializes array GET params with bracket keys so single values stay arrays", () => {
    const query = serializeActionQueryParams({
      libraryId: "lib-1",
      candidateRunIds: ["run-1", "run-2"],
      empty: undefined,
      none: null,
    });

    const params = new URLSearchParams(query);
    expect(params.get("libraryId")).toBe("lib-1");
    expect(params.getAll("candidateRunIds[]")).toEqual(["run-1", "run-2"]);
    expect(params.has("empty")).toBe(false);
    expect(params.has("none")).toBe(false);
  });

  it("serializes nested object GET params as JSON", () => {
    const tableQuery = {
      filters: [
        {
          propertyId: "status",
          operator: "equals",
          value: "published",
        },
      ],
      sorts: [{ propertyId: "date", direction: "desc" }],
    };

    const query = serializeActionQueryParams({
      documentId: "doc-1",
      tableQuery,
    });

    const params = new URLSearchParams(query);
    expect(params.get("documentId")).toBe("doc-1");
    expect(params.get("tableQuery")).toBe(JSON.stringify(tableQuery));
    expect(query).not.toContain("%5Bobject+Object%5D");
  });
});

describe("callAction", () => {
  it("sends a large write without encoding its body to check keepalive", async () => {
    const content = "x".repeat(700 * 1024);
    const body = JSON.stringify({ content });
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    const encode = vi.spyOn(TextEncoder.prototype, "encode");

    await expect(callAction("update-file", { content })).resolves.toEqual({
      ok: true,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/_agent-native/actions/update-file",
      expect.objectContaining({ body, keepalive: undefined }),
    );
    expect(encode).not.toHaveBeenCalledWith(body);
  });

  it.each([
    ["small", "😀", true],
    ["over budget in UTF-8", "界".repeat(32 * 1024), undefined],
  ])(
    "uses the byte budget for a %s Unicode write",
    async (_label, content, keepalive) => {
      const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
      vi.stubGlobal("fetch", fetchMock);

      await expect(callAction("update-file", { content })).resolves.toEqual({
        ok: true,
      });
      expect(fetchMock).toHaveBeenCalledWith(
        "/_agent-native/actions/update-file",
        expect.objectContaining({
          body: JSON.stringify({ content }),
          keepalive,
        }),
      );
    },
  );

  it("does not commit a response whose signal was aborted while its body was reading", async () => {
    let resolveBody!: (body: string) => void;
    const body = new Promise<string>((resolve) => {
      resolveBody = resolve;
    });
    const response = {
      headers: new Headers({ "Content-Type": "application/json" }),
      ok: true,
      status: 200,
      statusText: "OK",
      text: vi.fn(() => body),
    } as unknown as Response;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));

    const controller = new AbortController();
    const request = callAction(
      "read-thing",
      {},
      {
        method: "GET",
        signal: controller.signal,
      },
    );
    await vi.waitFor(() => expect(response.text).toHaveBeenCalled());

    controller.abort();
    resolveBody(JSON.stringify({ ok: true }));

    await expect(request).rejects.toMatchObject({ name: "AbortError" });
  });

  it("preserves safe structured action error metadata", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            error: "Verification timed out",
            errorCode: "workspace_feature_flag_verification_timeout",
            details: { phase: "verification-timeout" },
          },
          { status: 500 },
        ),
      ),
    );

    const error = await callAction("set-workspace-feature-flag", {}).catch(
      (caught) => caught,
    );

    expect(error).toMatchObject({
      status: 500,
      errorCode: "workspace_feature_flag_verification_timeout",
      details: { phase: "verification-timeout" },
    });
    expect(error.cause.message).toContain("Verification timed out");
  });

  it("logs a credential failure with its request id so the server log can be found", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const details = { reason: "unreadable", credential: "SLACK_BOT_TOKEN" };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            error:
              "SLACK_BOT_TOKEN is saved, but this deployment can't decrypt it.",
            errorCode: "app_secret_unreadable",
            details,
          },
          {
            status: 409,
            headers: {
              "Content-Type": "application/json",
              "X-Agent-Native-Action-Message": "1",
              "x-agent-native-request-id": "req_1",
            },
          },
        ),
      ),
    );

    await callAction("send-slack-message", {}).catch(() => {});

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("send-slack-message"),
      { errorCode: "app_secret_unreadable", details, requestId: "req_1" },
    );
    warn.mockRestore();
  });

  it("puts the server's request id and typed code on the error and on the tracked event", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            error: "Gmail is briefly busy.",
            errorCode: "gmail_quota_cooldown",
          },
          {
            status: 429,
            headers: {
              "Content-Type": "application/json",
              "X-Agent-Native-Request-Id": "req_abc",
            },
          },
        ),
      ),
    );

    const error = await callAction("list-emails", {}).catch((caught) => caught);

    expect(error).toMatchObject({
      requestId: "req_abc",
      errorCode: "gmail_quota_cooldown",
    });
    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith(
      "action.response",
      expect.objectContaining({
        request_id: "req_abc",
        error_code: "gmail_quota_cooldown",
      }),
    );
  });

  it("sends build compatibility and hard-refreshes once on a mismatch", async () => {
    Object.assign(globalThis, {
      __AGENT_NATIVE_BUILD_ID__: "client-build",
      __AGENT_NATIVE_CLIENT_COMPATIBILITY_VERSION__: "spaces-v1",
    });
    const replace = vi.fn();
    vi.stubGlobal("window", {
      location: { href: "https://content.example/page/one", replace },
      history: { state: null, replaceState: vi.fn() },
      sessionStorage: {
        getItem: vi.fn(() => null),
        setItem: vi.fn(),
      },
    });
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        { code: "client_build_mismatch" },
        {
          status: 409,
          headers: {
            "Content-Type": "application/json",
            "X-Agent-Native-Client-Mismatch": "1",
            "X-Agent-Native-Build-Id": "server-build",
            "X-Agent-Native-Client-Compatibility": "spaces-v2",
          },
        },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      callAction("list-files", {}, { method: "GET" }),
    ).rejects.toMatchObject({
      status: 409,
      code: "client_build_mismatch",
      serverBuildId: "server-build",
      requiredCompatibility: "spaces-v2",
    });
    expect(fetchMock.mock.calls[0]?.[1]?.headers).toMatchObject({
      "X-Agent-Native-Client-Compatibility": "spaces-v1",
      "X-Agent-Native-Build-Id": "client-build",
    });
    expect(replace).toHaveBeenCalledWith(
      "https://content.example/page/one?__an_build=server-build",
    );
  });

  it("sends the browser's locale with an action call", async () => {
    vi.stubGlobal("navigator", { languages: ["fr", "en-US"] });
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    await callAction("list-files", {}, { method: "GET" });

    expect(fetchMock.mock.calls[0]?.[1]?.headers).toMatchObject({
      "x-user-locale": "fr-FR",
    });
  });

  it("sends no locale header when the browser reports no language", async () => {
    vi.stubGlobal("navigator", { languages: [] });
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    await callAction("list-files", {}, { method: "GET" });

    expect(fetchMock.mock.calls[0]?.[1]?.headers).not.toHaveProperty(
      "x-user-locale",
    );
  });

  it("attributes the response to the route template the request started on", async () => {
    vi.stubEnv("VITE_AGENT_NATIVE_ACTION_TELEMETRY_SAMPLE_RATE", "1");
    const location = { pathname: "/sessions/rec_42", href: "" };
    vi.stubGlobal("window", {
      location,
      __reactRouterManifest: {
        routes: {
          root: { id: "root", path: "" },
          detail: { id: "detail", parentId: "root", path: "sessions/:id" },
        },
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        location.pathname = "/sessions";
        return jsonResponse({ ok: true }, { status: 200 });
      }),
    );

    await callAction("list-plans", {}, { method: "GET" });

    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith(
      "action.response",
      expect.objectContaining({ route: "/sessions/:id" }),
    );
  });

  it("correlates browser timing with server and database phases", async () => {
    vi.stubEnv("VITE_AGENT_NATIVE_ACTION_TELEMETRY_SAMPLE_RATE", "1");
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        { ok: true },
        {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "Content-Length": "11",
            "X-Agent-Native-Request-Id": "request-123",
            "Server-Timing":
              "app;dur=120, startup;dur=45, startup-db;dur=44, startup-db-connect;dur=30, db;dur=60, db-connect;dur=35, db-slowest;dur=40",
          },
        },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      callAction("list-plans", {}, { method: "GET" }),
    ).resolves.toEqual({ ok: true });

    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith(
      "action.response",
      expect.objectContaining({
        action: "list-plans",
        request_id: "request-123",
        sample_rate: 1,
        sample_weight: 1,
        sampled: false,
        status_code: 200,
        outcome: "success",
        server_duration_ms: 120,
        framework_ready_wait_ms: 45,
        db_operation_wall_ms: 60,
        db_connect_total_ms: 35,
        db_slowest_operation_ms: 40,
        startup_db_operation_wall_ms: 44,
        startup_db_connect_total_ms: 30,
        response_bytes: 11,
      }),
    );
  });

  it("reports cold-start boot/init timing and response_bytes only when the server sent them", async () => {
    vi.stubEnv("VITE_AGENT_NATIVE_ACTION_TELEMETRY_SAMPLE_RATE", "1");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          { ok: true },
          {
            status: 200,
            headers: {
              "Content-Type": "application/json",
              "Server-Timing": "app;dur=120, boot;dur=2400, init;dur=900",
              // No Content-Length header on this response.
            },
          },
        ),
      ),
    );

    await callAction("list-plans", {}, { method: "GET" });

    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith(
      "action.response",
      expect.objectContaining({
        server_boot_ms: 2400,
        server_init_ms: 900,
        cold_start: true,
        response_bytes: undefined,
        timeout_ms: 60_000,
      }),
    );
  });

  it("reports cold_start:false on a warm server-timing header, not just absence of boot", async () => {
    vi.stubEnv("VITE_AGENT_NATIVE_ACTION_TELEMETRY_SAMPLE_RATE", "1");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          { ok: true },
          {
            status: 200,
            headers: {
              "Content-Type": "application/json",
              "Server-Timing": "app;dur=45",
            },
          },
        ),
      ),
    );

    await callAction("list-plans", {}, { method: "GET" });

    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith(
      "action.response",
      expect.objectContaining({ cold_start: false }),
    );
  });

  it("leaves cold_start absent for a shared-cacheable response's origin-only Server-Timing, instead of guessing warm", async () => {
    vi.stubEnv("VITE_AGENT_NATIVE_ACTION_TELEMETRY_SAMPLE_RATE", "1");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          { ok: true },
          {
            status: 200,
            headers: {
              "Content-Type": "application/json",
              "Server-Timing": 'origin;dur=8,desc="2026-01-01T00:00:00.000Z"',
            },
          },
        ),
      ),
    );

    await callAction("list-plans", {}, { method: "GET" });

    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith(
      "action.response",
      expect.objectContaining({ cold_start: undefined }),
    );
  });

  it("leaves cold_start absent when no Server-Timing header ever arrived", async () => {
    vi.stubEnv("VITE_AGENT_NATIVE_ACTION_TELEMETRY_SAMPLE_RATE", "1");
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse({ ok: true }, { status: 200, headers: {} }),
        ),
    );

    await callAction("list-plans", {}, { method: "GET" });

    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith(
      "action.response",
      expect.objectContaining({ cold_start: undefined }),
    );
  });

  it("passes a custom timeoutMs through to timeout_ms", async () => {
    vi.stubEnv("VITE_AGENT_NATIVE_ACTION_TELEMETRY_SAMPLE_RATE", "1");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ ok: true }, { status: 200 })),
    );

    await callAction("list-plans", {}, { method: "GET", timeoutMs: 10_000 });

    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith(
      "action.response",
      expect.objectContaining({ timeout_ms: 10_000 }),
    );
  });

  it("reports page_hidden as undefined with no document to ask (SSR-safe)", async () => {
    vi.stubEnv("VITE_AGENT_NATIVE_ACTION_TELEMETRY_SAMPLE_RATE", "1");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ ok: true }, { status: 200 })),
    );

    await callAction("list-plans", {}, { method: "GET" });

    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith(
      "action.response",
      expect.objectContaining({ page_hidden: undefined }),
    );
  });

  it("always tracks 4xx action responses when success sampling is disabled", async () => {
    vi.stubEnv("VITE_AGENT_NATIVE_ACTION_TELEMETRY_SAMPLE_RATE", "0");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          { error: "Forbidden" },
          {
            status: 403,
            headers: {
              "Content-Type": "application/json",
              "X-Agent-Native-Request-Id": "request-forbidden",
            },
          },
        ),
      ),
    );

    await expect(
      callAction("get-visual-plan", {}, { method: "GET" }),
    ).rejects.toMatchObject({ status: 403 });

    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith(
      "action.response",
      expect.objectContaining({
        action: "get-visual-plan",
        request_id: "request-forbidden",
        sample_rate: 1,
        sample_weight: 1,
        sampled: false,
        status_code: 403,
        status_class: "4xx",
        outcome: "http-error",
      }),
    );
  });

  it("records the inclusion rate and weight for sampled fast successes", async () => {
    vi.stubEnv("VITE_AGENT_NATIVE_ACTION_TELEMETRY_SAMPLE_RATE", "0.25");
    const random = vi.spyOn(Math, "random").mockReturnValue(0);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ ok: true }, { status: 200 })),
    );

    try {
      await expect(
        callAction("list-plans", {}, { method: "GET" }),
      ).resolves.toEqual({ ok: true });

      expect(analyticsMocks.trackEvent).toHaveBeenCalledWith(
        "action.response",
        expect.objectContaining({
          action: "list-plans",
          sample_rate: 0.25,
          sample_weight: 4,
          sampled: true,
        }),
      );
    } finally {
      random.mockRestore();
    }
  });

  it("re-resolves the session when an action is refused as unauthenticated", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse({ error: "Unauthorized" }, { status: 401 }),
        ),
    );

    await expect(
      callAction("list-designs", {}, { method: "GET" }),
    ).rejects.toMatchObject({ status: 401 });

    expect(sessionMocks.recheckSessionAfterUnauthorized).toHaveBeenCalledTimes(
      1,
    );
  });

  it("leaves the session alone when an action is refused as forbidden", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse({ error: "Forbidden" }, { status: 403 }),
        ),
    );

    await expect(
      callAction("list-designs", {}, { method: "GET" }),
    ).rejects.toMatchObject({ status: 403 });

    expect(sessionMocks.recheckSessionAfterUnauthorized).not.toHaveBeenCalled();
  });

  it("calls mutating actions through the framework action transport", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ ok: true, id: "meal-1" }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(callAction("log-meal", { name: "Salad" })).resolves.toEqual({
      ok: true,
      id: "meal-1",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/_agent-native/actions/log-meal",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "Content-Type": "application/json",
        }),
        cache: "no-store",
        body: JSON.stringify({ name: "Salad" }),
        signal: expect.any(AbortSignal),
      }),
    );
    expect(fetchMock.mock.calls[0]?.[1]?.headers).not.toHaveProperty(
      "X-Request-Source",
    );
    expect(fetchMock.mock.calls[0]?.[1]?.headers).toMatchObject({
      "X-Agent-Native-Browser-Tab": expect.any(String),
    });
  });

  it("returns binary action responses through the shared action transport", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(new Blob(["png-bytes"], { type: "image/png" }), {
        headers: { "Content-Type": "image/png" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const blob = await callActionBlob("list-plans", {}, { method: "GET" });

    expect(blob.type).toBe("image/png");
    await expect(blob.text()).resolves.toBe("png-bytes");
    expect(fetchMock).toHaveBeenCalledWith(
      "/_agent-native/actions/list-plans",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({
          "X-Agent-Native-Frontend": "1",
          "X-Agent-Native-Browser-Tab": expect.any(String),
        }),
        cache: "no-store",
      }),
    );
  });

  it("mints the UI capability before the first request of a uiOnly action", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ ok: true }))
      .mockResolvedValueOnce(
        new Response(new Blob(["png-bytes"], { type: "image/png" })),
      );
    vi.stubGlobal("fetch", fetchMock);

    const beforeSend = vi.fn(async () => {});
    await callActionBlob("render-export-png", {}, { uiOnly: true, beforeSend });

    expect(beforeSend).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/_agent-native/ui-capability",
      "/_agent-native/actions/render-export-png",
    ]);
  });

  it("waits for a caller's send gate after minting a UI capability", async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ ok: true }))
      .mockResolvedValueOnce(jsonResponse({ done: true }));
    vi.stubGlobal("fetch", fetchMock);
    const beforeSend = vi.fn(() => gate);
    const request = callAction("read-thing", {}, { uiOnly: true, beforeSend });
    await vi.waitFor(() => expect(beforeSend).toHaveBeenCalledOnce());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    release();
    await expect(request).resolves.toEqual({ done: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not send after a gated action has timed out", async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    const beforeSend = vi.fn(() => gate);
    const request = callAction(
      "read-thing",
      {},
      { uiOnly: true, beforeSend, timeoutMs: 50 },
    );
    const settled = Promise.allSettled([request]);
    await vi.waitFor(() => expect(beforeSend).toHaveBeenCalledOnce());
    await expect(settled).resolves.toEqual([
      {
        status: "rejected",
        reason: expect.objectContaining({
          timedOut: true,
          cause: expect.objectContaining({
            message: expect.stringContaining("timed out"),
          }),
        }),
      },
    ]);
    release();
    await Promise.resolve();
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("cancels a gated action without waiting for the gate", async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    const beforeSend = vi.fn(() => gate);
    const controller = new AbortController();
    const request = callAction(
      "read-thing",
      {},
      { uiOnly: true, beforeSend, signal: controller.signal },
    );
    const rejected = expect(request).rejects.toBeDefined();
    await vi.waitFor(() => expect(beforeSend).toHaveBeenCalledOnce());
    controller.abort();
    try {
      await rejected;
    } finally {
      release();
    }
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects when the send gate throws", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      callAction(
        "read-thing",
        {},
        {
          beforeSend: () => {
            throw new Error("gate failed");
          },
        },
      ),
    ).rejects.toHaveProperty(
      "cause.message",
      expect.stringContaining("gate failed"),
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails loudly when the UI capability cannot be minted", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ error: "Authentication required" }, { status: 401 }),
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      callActionBlob("render-export-png", {}, { uiOnly: true }),
    ).rejects.toHaveProperty(
      "cause.message",
      expect.stringContaining("Could not establish the browser UI capability."),
    );
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("times out a uiOnly action whose UI capability mint hangs", async () => {
    vi.useFakeTimers();
    let settleMint = () => {};
    try {
      const fetchMock = vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            settleMint = () => resolve(jsonResponse({ ok: true }));
          }),
      );
      vi.stubGlobal("fetch", fetchMock);

      const promise = callActionBlob(
        "render-export-png",
        {},
        { timeoutMs: 1_000, uiOnly: true },
      );
      const assertion = expect(promise).rejects.toMatchObject({
        cause: expect.objectContaining({
          message: expect.stringContaining(
            "render-export-png timed out after 1s",
          ),
        }),
        timedOut: true,
      });
      await vi.advanceTimersByTimeAsync(1_001);
      await assertion;
      expect(fetchMock).toHaveBeenCalledOnce();
    } finally {
      settleMint();
      vi.useRealTimers();
    }
  });

  it("cancels a uiOnly action while its UI capability mint is pending", async () => {
    let settleMint = () => {};
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          settleMint = () => resolve(jsonResponse({ ok: true }));
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const controller = new AbortController();
    try {
      const promise = callActionBlob(
        "render-export-png",
        {},
        { signal: controller.signal, uiOnly: true },
      );
      controller.abort();
      await expect(promise).rejects.toMatchObject({ name: "AbortError" });
      expect(fetchMock).toHaveBeenCalledOnce();
    } finally {
      settleMint();
    }
  });

  it("mints and retries once when an action answers ui_capability_required", async () => {
    vi.stubGlobal("window", {});
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ errorCode: "ui_capability_required" }, { status: 403 }),
      )
      .mockResolvedValueOnce(jsonResponse({ ok: true }))
      .mockResolvedValueOnce(jsonResponse({ done: true }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(callAction("confirm-email")).resolves.toEqual({ done: true });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/_agent-native/actions/confirm-email",
      "/_agent-native/ui-capability",
      "/_agent-native/actions/confirm-email",
    ]);
  });

  it("times out a ui_capability_required retry whose mint hangs", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("window", {});
    let settleMint = () => {};
    try {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          jsonResponse(
            { errorCode: "ui_capability_required" },
            { status: 403 },
          ),
        )
        .mockImplementationOnce(
          () =>
            new Promise<Response>((resolve) => {
              settleMint = () => resolve(jsonResponse({ ok: true }));
            }),
        );
      vi.stubGlobal("fetch", fetchMock);

      const promise = callAction("confirm-email", {}, { timeoutMs: 1_000 });
      const assertion = expect(promise).rejects.toMatchObject({
        timedOut: true,
      });
      await vi.advanceTimersByTimeAsync(1_001);
      await assertion;
    } finally {
      settleMint();
      vi.useRealTimers();
    }
  });

  it("passes scoped capability headers through imperative action calls", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    await callAction(
      "open-visual-edit",
      { devServerUrl: "http://localhost:5173" },
      {
        headers: {
          Authorization: "Bearer capability-token",
          "X-Agent-Native-Embed-Target": "/visual-edit",
        },
      },
    );

    expect(fetchMock.mock.calls[0]?.[1]?.headers).toMatchObject({
      Authorization: "Bearer capability-token",
      "X-Agent-Native-Embed-Target": "/visual-edit",
    });
  });

  it("sends the browser session id so actions share the agent run's session", async () => {
    const store = new Map<string, string>([
      ["agent-native.session_id_pin", "run-42"],
    ]);
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        },
        removeItem: (key: string) => {
          store.delete(key);
        },
      },
    });
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    await callAction("log-meal", { name: "Salad" });

    expect(fetchMock.mock.calls[0]?.[1]?.headers).toMatchObject({
      "X-Agent-Native-Session-Id": "run-42",
    });
  });

  it("serializes GET params for imperative reads", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse([{ id: "meal-1" }]));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      callAction("list-meals", { tags: ["lunch", "fresh"] }, { method: "GET" }),
    ).resolves.toEqual([{ id: "meal-1" }]);

    expect(fetchMock).toHaveBeenCalledWith(
      "/_agent-native/actions/list-meals?tags%5B%5D=lunch&tags%5B%5D=fresh",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({
          "Content-Type": "application/json",
        }),
        cache: "no-store",
        signal: expect.any(AbortSignal),
      }),
    );
    expect(fetchMock.mock.calls[0]?.[1]?.headers).not.toHaveProperty(
      "X-Request-Source",
    );
    expect(fetchMock.mock.calls[0]?.[1]?.headers).toMatchObject({
      "X-Agent-Native-Browser-Tab": expect.any(String),
    });
  });

  it("times out hung requests with a typed, non-retryable error", async () => {
    vi.useFakeTimers();
    try {
      const fetchMock = vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () =>
              reject(
                new DOMException("The operation was aborted.", "AbortError"),
              ),
            );
          }),
      );
      vi.stubGlobal("fetch", fetchMock);

      const promise = callAction("slow-action", {}, { timeoutMs: 1_000 });
      const assertion = expect(promise).rejects.toMatchObject({
        cause: expect.objectContaining({
          message: expect.stringContaining("slow-action timed out after 1s"),
        }),
        timedOut: true,
        status: 408,
      });
      await vi.advanceTimersByTimeAsync(1_001);
      await assertion;
      const timeoutError = await promise.catch((err) => err);
      expect(defaultActionQueryRetry(0, timeoutError)).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("times out when the response body hangs after headers arrive", async () => {
    vi.useFakeTimers();
    try {
      const fetchMock = vi.fn((_url: string, init?: RequestInit) =>
        Promise.resolve({
          ok: true,
          status: 200,
          text: () =>
            new Promise<string>((_resolve, reject) => {
              init?.signal?.addEventListener("abort", () =>
                reject(
                  new DOMException("The operation was aborted.", "AbortError"),
                ),
              );
            }),
        } as unknown as Response),
      );
      vi.stubGlobal("fetch", fetchMock);

      const promise = callAction("slow-body", {}, { timeoutMs: 1_000 });
      const assertion = expect(promise).rejects.toMatchObject({
        timedOut: true,
        status: 408,
      });
      await vi.advanceTimersByTimeAsync(1_001);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
  });

  it("propagates caller aborts as cancellation, not an action failure", async () => {
    const controller = new AbortController();
    const fetchMock = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(
              new DOMException("The operation was aborted.", "AbortError"),
            ),
          );
          if (init?.signal?.aborted) {
            reject(
              new DOMException("The operation was aborted.", "AbortError"),
            );
          }
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const promise = callAction("any-action", {}, { signal: controller.signal });
    const assertion = expect(promise).rejects.toMatchObject({
      name: "AbortError",
    });
    controller.abort();
    await assertion;
    const error = await promise.catch((err) => err);
    expect(String(error.message)).not.toContain("Action any-action failed");
    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith(
      "action.response",
      expect.objectContaining({
        action: "any-action",
        outcome: "cancelled",
        sample_rate: 1,
        sample_weight: 1,
        sampled: false,
        success: false,
      }),
    );
  });

  it("surfaces a transport-level abort as a retryable error, not a cancellation", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.reject(
          new DOMException("The operation was aborted.", "AbortError"),
        ),
      ),
    );

    const error = await callAction("list-meetings").catch((err) => err);

    expect(String(error.cause.message)).toContain(
      "Action list-meetings failed",
    );
    expect(defaultActionQueryRetry(0, error)).toBe(true);
  });

  it("times out a transport that never settles and ignores the abort signal", async () => {
    vi.useFakeTimers();
    try {
      vi.stubGlobal(
        "fetch",
        vi.fn(() => new Promise<Response>(() => {})),
      );

      const promise = callAction("stuck-action", {}, { timeoutMs: 1_000 });
      const assertion = expect(promise).rejects.toMatchObject({
        timedOut: true,
        status: 408,
      });
      await vi.advanceTimersByTimeAsync(1_001);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
  });

  it("sends the caller's default POST even when the action declares DELETE, then fails loudly naming the fix", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        jsonResponse(
          { error: "Method not allowed. Use DELETE." },
          { status: 405 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const error = await callAction("delete-todo", { id: "1" }).catch(
      (err) => err,
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "/_agent-native/actions/delete-todo",
      expect.objectContaining({ method: "POST" }),
    );
    expect(error).toMatchObject({
      status: 405,
      code: "action_method_mismatch",
      sentMethod: "POST",
      requiredMethod: "DELETE",
    });
    expect(String(error.cause.message)).toContain("delete-todo");
    expect(String(error.cause.message)).toContain('{ method: "DELETE" }');
    expect(defaultActionQueryRetry(0, error)).toBe(false);
  });

  it("re-sends a GET read as POST once when the server vouches the action is read-only", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(
          { error: "Method not allowed. Use POST.", readOnly: true },
          { status: 405 },
        ),
      )
      .mockResolvedValueOnce(jsonResponse({ items: [1] }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await callAction(
      "list-meetings",
      { q: "a" },
      { method: "GET" },
    );

    expect(result).toEqual({ items: [1] });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ method: "GET" });
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({ method: "POST" });
  });

  it("never re-sends a GET as POST to an action the server does not vouch is read-only", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        jsonResponse(
          { error: "Method not allowed. Use POST." },
          { status: 405 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const error = await callAction(
      "delete-todo",
      { id: "1" },
      { method: "GET" },
    ).catch((err) => err);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ method: "GET" });
    expect(error).toMatchObject({
      status: 405,
      code: "action_method_mismatch",
      sentMethod: "GET",
      requiredMethod: "POST",
    });
  });

  it("times out an unabortable body stream after headers arrive", async () => {
    vi.useFakeTimers();
    try {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => ({
          ok: true,
          status: 200,
          text: () => new Promise<string>(() => {}),
        })),
      );

      const promise = callAction("stuck-body", {}, { timeoutMs: 1_000 });
      const assertion = expect(promise).rejects.toMatchObject({
        timedOut: true,
        status: 408,
      });
      await vi.advanceTimersByTimeAsync(1_001);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("callActionWithRetry", () => {
  it("spends the transient budget on a gateway failure instead of surfacing it", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    vi.useFakeTimers();
    try {
      const promise = callActionWithRetry("list-things", {}, { method: "GET" });
      await vi.advanceTimersByTimeAsync(600);
      await expect(promise).resolves.toEqual({ ok: true });
    } finally {
      vi.useRealTimers();
    }
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("surfaces a deterministic refusal on the first attempt", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ error: "Nope" }, { status: 404 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      callActionWithRetry("read-thing", {}, { method: "GET" }),
    ).rejects.toMatchObject({ status: 404 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("surfaces a gateway timeout without retrying", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response("", { status: 504 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      callActionWithRetry("read-thing", {}, { method: "GET" }),
    ).rejects.toMatchObject({ status: 504 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("preserves Retry-After milliseconds and the action error code", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            error: "Gmail is temporarily limiting requests.",
            errorCode: "gmail_quota_cooldown",
          },
          { status: 429, headers: { "Retry-After": "45" } },
        ),
      ),
    );

    await expect(
      callAction("mark-thread-read", { threadId: "thread-1" }),
    ).rejects.toMatchObject({
      status: 429,
      errorCode: "gmail_quota_cooldown",
      retryAfterMs: 45_000,
    });
  });

  it("refuses a write method instead of risking a duplicated mutation", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      callActionWithRetry("send-thing", {}, {
        method: "POST",
      } as Parameters<typeof callActionWithRetry>[2]),
    ).rejects.toThrow(/refuses POST/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends GET even when the caller passes no method", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    await callActionWithRetry("read-thing");

    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ method: "GET" });
  });

  it("stops the backoff as soon as the caller aborts", async () => {
    const controller = new AbortController();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response("", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);

    vi.useFakeTimers();
    try {
      const promise = callActionWithRetry(
        "read-thing",
        {},
        { method: "GET", signal: controller.signal },
      );
      const assertion = expect(promise).rejects.toMatchObject({ status: 503 });

      for (let tick = 0; tick < 10; tick++) {
        await vi.advanceTimersByTimeAsync(0);
      }
      expect(fetchMock).toHaveBeenCalledTimes(1);

      controller.abort();
      await assertion;

      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not retry an aborted call", async () => {
    const controller = new AbortController();
    const fetchMock = vi.fn(() => {
      controller.abort();
      const error = new Error("The operation was aborted.");
      error.name = "AbortError";
      return Promise.reject(error);
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      callActionWithRetry(
        "read-thing",
        {},
        { method: "GET", signal: controller.signal },
      ),
    ).rejects.toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("tryCallActionKeepalive", () => {
  it("forwards caller headers on a keepalive action", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    const attempt = tryCallActionKeepalive(
      "update-file",
      { id: "file-1" },
      {
        headers: { "X-Agent-Native-Interactive": "1" },
      },
    );
    if (!attempt.accepted) throw new Error("Expected keepalive to be accepted");
    await attempt.completion;
    expect(fetchMock).toHaveBeenCalledWith(
      "/_agent-native/actions/update-file",
      expect.objectContaining({
        headers: expect.objectContaining({ "X-Agent-Native-Interactive": "1" }),
      }),
    );
  });

  it("preserves an omitted body for a public keepalive call without inputs", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    const attempt = tryCallActionKeepalive<{ ok: boolean }>("empty-write");
    if (!attempt.accepted) throw new Error("Expected keepalive to be accepted");
    await expect(attempt.completion).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith(
      "/_agent-native/actions/empty-write",
      expect.objectContaining({ method: "POST", keepalive: true }),
    );
    expect(fetchMock.mock.calls[0]?.[1]).not.toHaveProperty("body");
  });

  it("uses the normal action transport and exposes response completion", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ ok: true, version: 3 }));
    vi.stubGlobal("fetch", fetchMock);

    const attempt = tryCallActionKeepalive<{ ok: boolean; version: number }>(
      "update-file",
      { id: "file-1", content: "updated" },
    );

    expect(attempt.accepted).toBe(true);
    if (!attempt.accepted) throw new Error("Expected keepalive to be accepted");
    await expect(attempt.completion).resolves.toEqual({ ok: true, version: 3 });
    expect(fetchMock).toHaveBeenCalledWith(
      "/_agent-native/actions/update-file",
      expect.objectContaining({
        method: "POST",
        keepalive: true,
        cache: "no-store",
        headers: expect.objectContaining({
          "Content-Type": "application/json",
          "X-Agent-Native-Frontend": "1",
        }),
        body: JSON.stringify({ id: "file-1", content: "updated" }),
      }),
    );
  });

  it("uses PUT for full-deck keepalive actions", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    const attempt = tryCallActionKeepalive(
      "save-deck",
      {
        deckId: "deck-1",
        deck: { id: "deck-1", slides: [] },
      },
      { method: "PUT" },
    );

    expect(attempt.accepted).toBe(true);
    if (!attempt.accepted) throw new Error("Expected keepalive to be accepted");
    await expect(attempt.completion).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith(
      "/_agent-native/actions/save-deck",
      expect.objectContaining({ method: "PUT", keepalive: true }),
    );
  });

  it("holds the aggregate reservation until the response body completes", async () => {
    let resolveFirst: ((response: Response) => void) | undefined;
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    const payload = { content: "x".repeat(30_000) };

    const first = tryCallActionKeepalive("save-one", payload);
    const blocked = tryCallActionKeepalive("save-two", payload);
    expect(first.accepted).toBe(true);
    expect(blocked).toMatchObject({
      accepted: false,
      reason: "budget-exhausted",
    });

    resolveFirst?.(jsonResponse({ ok: true }));
    if (!first.accepted)
      throw new Error("Expected first request to be accepted");
    await first.completion;

    const afterCompletion = tryCallActionKeepalive("save-three", payload);
    expect(afterCompletion.accepted).toBe(true);
    if (!afterCompletion.accepted) {
      throw new Error("Expected released reservation to be reusable");
    }
    await afterCompletion.completion;
  });

  it("releases the aggregate reservation after a rejected fetch", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("network unavailable"))
      .mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    const payload = { content: "x".repeat(30_000) };

    const failed = tryCallActionKeepalive("save-one", payload);
    expect(failed.accepted).toBe(true);
    if (!failed.accepted) throw new Error("Expected request to be accepted");
    await expect(failed.completion).rejects.toHaveProperty(
      "cause.message",
      expect.stringContaining("network unavailable"),
    );

    const retry = tryCallActionKeepalive("save-two", payload);
    expect(retry.accepted).toBe(true);
    if (!retry.accepted) {
      throw new Error("Expected rejected request to release its reservation");
    }
    await retry.completion;
  });

  it("releases the aggregate reservation after caller abort", async () => {
    const controller = new AbortController();
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(
        (_url: string, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () =>
              reject(new DOMException("aborted", "AbortError")),
            );
          }),
      )
      .mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    const payload = { content: "x".repeat(30_000) };

    const aborted = tryCallActionKeepalive("save-one", payload, {
      signal: controller.signal,
    });
    expect(aborted.accepted).toBe(true);
    if (!aborted.accepted) throw new Error("Expected request to be accepted");
    controller.abort();
    await expect(aborted.completion).rejects.toMatchObject({
      name: "AbortError",
    });

    const retry = tryCallActionKeepalive("save-two", payload);
    expect(retry.accepted).toBe(true);
    if (!retry.accepted) {
      throw new Error("Expected aborted request to release its reservation");
    }
    await retry.completion;
  });

  it("rejects a body larger than the conservative keepalive budget", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const attempt = tryCallActionKeepalive("update-file", {
      content: "x".repeat(ACTION_KEEPALIVE_BODY_BUDGET_BYTES),
    });

    expect(attempt).toMatchObject({
      accepted: false,
      reason: "body-too-large",
      completion: null,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("actionErrorMessage", () => {
  async function catalogInstance(codes: Record<string, string>) {
    const instance = i18next.createInstance();
    await instance.init({
      lng: "en",
      initAsync: false,
      resources: {
        en: { translation: { actionErrors: { failed: "Generic.", codes } } },
      },
    });
    return instance;
  }

  const unmarkedActionHeaders = {
    "Content-Type": "application/json",
    "X-Agent-Native-Request-Id": "req_action",
  };
  const actionServerHeaders = {
    ...unmarkedActionHeaders,
    "X-Agent-Native-Action-Message": "1",
  };

  it("returns authored 4xx text while preserving the diagnostic cause", async () => {
    vi.stubGlobal("fetch", async () =>
      jsonResponse(
        { error: "No such meeting", errorCode: "not_found" },
        { status: 404, headers: actionServerHeaders },
      ),
    );

    const error: any = await callAction("get-meeting").catch((err) => err);

    expect(error.cause.message).toBe(
      "Action get-meeting failed: No such meeting",
    );
    expect(error.message).toBe("Something went wrong. Try again.");
    expect(actionErrorMessage(error)).toBe("No such meeting");
    expect(error.errorCode).toBe("not_found");
  });

  it("returns the authored text of a 4xx refusal", async () => {
    vi.stubGlobal("fetch", async () =>
      jsonResponse(
        {
          error: "A room with that name already exists.",
          errorCode: "name_taken",
        },
        { status: 409, headers: actionServerHeaders },
      ),
    );

    const error: any = await callAction("create-room").catch((err) => err);

    expect(actionErrorMessage(error)).toBe(
      "A room with that name already exists.",
    );
    expect(actionErrorMessage(error, "fallback")).toBe(
      "A room with that name already exists.",
    );
    expect(error.message).toBe("Something went wrong. Try again.");
  });

  it.each([403, 405])(
    "returns marked %i text without an error code or request ID",
    async (status) => {
      vi.stubGlobal("fetch", async () =>
        jsonResponse(
          { error: "No access to this resource." },
          { status, headers: { "X-Agent-Native-Action-Message": "1" } },
        ),
      );

      const error = await callAction("get-meeting").catch((err) => err);

      expect(actionErrorMessage(error, "fallback")).toBe(
        "No access to this resource.",
      );
    },
  );

  it("prefers trusted authored 4xx text over a mapped catalog message", async () => {
    const errorI18n = await catalogInstance({
      name_taken: "Name unavailable.",
    });
    vi.stubGlobal("fetch", async () =>
      jsonResponse(
        {
          error: "A room with that name already exists.",
          errorCode: "name_taken",
        },
        { status: 409, headers: actionServerHeaders },
      ),
    );

    const error: any = await callAction("create-room", undefined, {
      errorI18n,
    }).catch((err) => err);

    expect(error.catalogMessage).toBe("Name unavailable.");
    expect(actionErrorMessage(error, "fallback")).toBe(
      "A room with that name already exists.",
    );
  });

  it("returns the catalog message for an unmarked 4xx with a request id", async () => {
    const errorI18n = await catalogInstance({
      name_taken: "Name unavailable.",
    });
    vi.stubGlobal("fetch", async () =>
      jsonResponse(
        {
          error: "A room with that name already exists.",
          errorCode: "name_taken",
        },
        { status: 409, headers: unmarkedActionHeaders },
      ),
    );

    const error: any = await callAction("create-room", undefined, {
      errorI18n,
    }).catch((err) => err);

    expect(error.cause.actionMessage).toBeUndefined();
    expect(actionErrorMessage(error, "fallback")).toBe("Name unavailable.");
  });

  it("falls back for an unmarked 4xx refusal with no catalog entry", async () => {
    vi.stubGlobal("fetch", async () =>
      jsonResponse(
        { error: "Rejected by upstream", errorCode: "upstream_rejected" },
        { status: 400, headers: unmarkedActionHeaders },
      ),
    );

    const error: any = await callAction("create-room").catch((err) => err);

    expect(actionErrorMessage(error, "fallback")).toBe("fallback");
    expect(actionErrorMessage(error)).toBeUndefined();
  });

  it("returns the authored 4xx text through a circuit-open error", async () => {
    const errorI18n = await catalogInstance({
      name_taken: "Name unavailable.",
    });
    vi.stubGlobal("fetch", async () =>
      jsonResponse(
        {
          error: "A room with that name already exists.",
          errorCode: "name_taken",
        },
        { status: 409, headers: actionServerHeaders },
      ),
    );

    const last: any = await callAction("create-room", undefined, {
      errorI18n,
    }).catch((err) => err);
    const error = new ActionCircuitOpenError(last);

    expect(error.actionMessage).toBe("Name unavailable.");
    expect(actionErrorMessage(error, "fallback")).toBe(
      "A room with that name already exists.",
    );
    expect(actionErrorMessage(error)).toBe(
      "A room with that name already exists.",
    );
  });

  it("falls back through a circuit-open error wrapping an unmarked 4xx with no catalog entry", async () => {
    vi.stubGlobal("fetch", async () =>
      jsonResponse(
        { error: "Rejected by upstream", errorCode: "upstream_rejected" },
        { status: 400, headers: unmarkedActionHeaders },
      ),
    );

    const last: any = await callAction("create-room").catch((err) => err);
    const error = new ActionCircuitOpenError(last);

    expect(actionErrorMessage(error, "fallback")).toBe("fallback");
    expect(actionErrorMessage(error)).toBeUndefined();
  });

  it("falls back for an unexpected server failure", async () => {
    vi.stubGlobal("fetch", async () =>
      jsonResponse(
        {
          error: "Internal server error",
          errorCode: "action_execution_failed",
        },
        { status: 500, headers: unmarkedActionHeaders },
      ),
    );

    const error: any = await callAction("create-room").catch((err) => err);

    expect(actionErrorMessage(error)).toBeUndefined();
    expect(actionErrorMessage(error, "fallback")).toBe("fallback");
  });

  it("withholds a framework-style 4xx body that is not an action refusal", async () => {
    vi.stubGlobal("fetch", async () =>
      jsonResponse(
        { statusCode: 400, message: "Invalid payload for upstream route" },
        { status: 400, headers: unmarkedActionHeaders },
      ),
    );

    const error: any = await callAction("create-room").catch((err) => err);

    expect(actionErrorMessage(error, "fallback")).toBe("fallback");
    expect(actionErrorMessage(error)).toBeUndefined();
  });

  it("returns undefined for a non-JSON proxy error", async () => {
    vi.stubGlobal(
      "fetch",
      async () =>
        new Response("<html><body>502 Bad Gateway</body></html>", {
          status: 502,
          headers: { "Content-Type": "text/html" },
        }),
    );

    const error: any = await callAction("get-meeting").catch((err) => err);

    expect(actionErrorMessage(error)).toBeUndefined();
    expect(error.status).toBe(502);
  });

  it("returns undefined for a network failure and a non-error value", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Failed to fetch");
    });

    const error = await callAction("get-meeting").catch((err) => err);

    expect(actionErrorMessage(error)).toBeUndefined();
    expect(actionErrorMessage(undefined)).toBeUndefined();
    expect(actionErrorMessage("boom")).toBeUndefined();
  });
});

describe("action query retry defaults", () => {
  it("does not retry auth failures or timeouts, retries other errors up to 3 times", () => {
    const authError = Object.assign(new Error("nope"), { status: 401 });
    const timeoutError = Object.assign(new Error("slow"), { timedOut: true });
    const flakyError = new Error("ECONNRESET");

    expect(defaultActionQueryRetry(0, authError)).toBe(false);
    expect(defaultActionQueryRetry(0, timeoutError)).toBe(false);
    expect(defaultActionQueryRetry(0, flakyError)).toBe(true);
    expect(defaultActionQueryRetry(2, flakyError)).toBe(true);
    expect(defaultActionQueryRetry(3, flakyError)).toBe(false);
  });

  it("does not retry deterministic failures, 500 included", () => {
    for (const status of [400, 404, 405, 409, 422, 500, 501]) {
      const refusal = Object.assign(new Error("nope"), { status });
      expect(defaultActionQueryRetry(0, refusal)).toBe(false);
    }
  });

  it("retries only statuses a second identical request can resolve", () => {
    const rateLimited = Object.assign(new Error("slow down"), { status: 429 });

    expect(defaultActionQueryRetry(0, rateLimited)).toBe(true);
    expect(defaultActionQueryRetry(2, rateLimited)).toBe(true);
    expect(defaultActionQueryRetry(3, rateLimited)).toBe(false);

    for (const status of [502, 503]) {
      const transient = Object.assign(new Error("down"), { status });
      expect(defaultActionQueryRetry(0, transient)).toBe(true);
      expect(defaultActionQueryRetry(2, transient)).toBe(true);
      expect(defaultActionQueryRetry(3, transient)).toBe(false);
    }

    const gatewayTimeout = Object.assign(new Error("timed out"), {
      status: 504,
    });
    expect(defaultActionQueryRetry(0, gatewayTimeout)).toBe(false);
  });

  it("caps retry backoff at 2s so real failures surface fast", () => {
    const random = vi.spyOn(Math, "random").mockReturnValue(1);
    try {
      expect(defaultActionQueryRetryDelay(0)).toBe(500);
      expect(defaultActionQueryRetryDelay(1)).toBe(1_000);
      expect(defaultActionQueryRetryDelay(2)).toBe(2_000);
      expect(defaultActionQueryRetryDelay(5)).toBe(2_000);
    } finally {
      random.mockRestore();
    }
  });

  it("jitters each retry delay into the upper half of its step", () => {
    const random = vi.spyOn(Math, "random");
    try {
      random.mockReturnValue(0);
      expect(defaultActionQueryRetryDelay(0)).toBe(250);
      expect(defaultActionQueryRetryDelay(5)).toBe(1_000);
      random.mockReturnValue(0.999);
      expect(defaultActionQueryRetryDelay(0)).toBeLessThanOrEqual(500);
      expect(defaultActionQueryRetryDelay(0)).toBeGreaterThanOrEqual(499);
    } finally {
      random.mockRestore();
    }
  });

  it("does not retry typed non-retryable codes or a named Retry-After", () => {
    for (const errorCode of [
      "not_found",
      "forbidden",
      "unauthorized",
      "gmail_quota_cooldown",
      "llm_provider_missing",
      "conflict",
    ]) {
      const typed = Object.assign(new Error("nope"), { errorCode });
      expect(defaultActionQueryRetry(0, typed)).toBe(false);
    }

    const cooldown = Object.assign(new Error("busy"), {
      status: 429,
      retryAfterMs: 45_000,
    });
    expect(defaultActionQueryRetry(0, cooldown)).toBe(false);
  });
});

describe("shouldRetryActionQueryForError", () => {
  it("does not retry browser resource-exhaustion failures", () => {
    expect(
      shouldRetryActionQueryForError(
        0,
        new Error(
          "Action list-documents failed: net::ERR_INSUFFICIENT_RESOURCES",
        ),
      ),
    ).toBe(false);
  });

  it("allows a single retry for network-level failures (Chrome reports pool exhaustion as a generic fetch failure)", () => {
    const networkError = new Error(
      "Action list-documents failed: Failed to fetch",
    );
    expect(shouldRetryActionQueryForError(0, networkError)).toBe(true);
    expect(shouldRetryActionQueryForError(1, networkError)).toBe(false);
  });

  it("keeps three retries for transient errors that reached the server", () => {
    const gatewayError = Object.assign(
      new Error("Action list-documents failed: HTTP 503"),
      { status: 503 },
    );
    expect(shouldRetryActionQueryForError(2, gatewayError)).toBe(true);
    expect(shouldRetryActionQueryForError(3, gatewayError)).toBe(false);

    const appError = Object.assign(
      new Error("Action list-documents failed: HTTP 500"),
      { status: 500 },
    );
    expect(shouldRetryActionQueryForError(0, appError)).toBe(false);
  });

  it("does not retry auth failures", () => {
    expect(shouldRetryActionQueryForError(0, { status: 401 })).toBe(false);
    expect(shouldRetryActionQueryForError(0, { status: 403 })).toBe(false);
  });
});

describe("guardActionQueryRefetchInterval", () => {
  function queryWithError(error: unknown) {
    return { state: { error } } as any;
  }

  it("stops polling once the query's last error is a terminal auth failure", () => {
    const guarded = guardActionQueryRefetchInterval<unknown>(5_000);

    expect(guarded(queryWithError({ status: 401 }))).toBe(false);
    expect(guarded(queryWithError({ status: 403 }))).toBe(false);
  });

  it("keeps polling at the caller's interval for a non-auth error or no error", () => {
    const guarded = guardActionQueryRefetchInterval<unknown>(5_000);

    expect(guarded(queryWithError(undefined))).toBe(5_000);
    expect(guarded(queryWithError({ status: 500 }))).toBe(5_000);
  });

  it("still calls a function-form refetchInterval when there is no terminal auth failure", () => {
    const intervalFn = vi.fn().mockReturnValue(2_000);
    const guarded = guardActionQueryRefetchInterval<unknown>(intervalFn);
    const query = queryWithError(undefined);

    expect(guarded(query)).toBe(2_000);
    expect(intervalFn).toHaveBeenCalledWith(query);
  });

  it("does not call a function-form refetchInterval on a terminal auth failure", () => {
    const intervalFn = vi.fn().mockReturnValue(2_000);
    const guarded = guardActionQueryRefetchInterval<unknown>(intervalFn);

    expect(guarded(queryWithError({ status: 401 }))).toBe(false);
    expect(intervalFn).not.toHaveBeenCalled();
  });

  it("stops polling on lost access, a gone resource, or a non-retryable typed code", () => {
    const guarded = guardActionQueryRefetchInterval<unknown>(5_000);

    for (const error of [
      { status: 401 },
      { status: 403 },
      { status: 410 },
      { status: 424, errorCode: "llm_provider_missing" },
      { status: 404, errorCode: "not_found" },
      { errorCode: "not_found" },
    ]) {
      expect(guarded(queryWithError(error))).toBe(false);
    }
  });

  it("keeps polling through an untyped 404 or other client error", () => {
    const guarded = guardActionQueryRefetchInterval<unknown>(5_000);

    for (const error of [
      { status: 404 },
      { status: 404, errorCode: "action_failed" },
      { status: 409 },
      { status: 422 },
    ]) {
      expect(guarded(queryWithError(error))).toBe(5_000);
    }
  });

  it("keeps polling through timeouts, rate limits without a named cooldown, and server errors", () => {
    const guarded = guardActionQueryRefetchInterval<unknown>(5_000);

    for (const status of [408, 429, 500, 503]) {
      expect(guarded(queryWithError({ status }))).toBe(5_000);
    }
  });

  it("waits out a named Retry-After instead of stopping, then resumes", () => {
    const guarded = guardActionQueryRefetchInterval<unknown>(5_000);
    const cooldown = {
      status: 429,
      errorCode: "gmail_quota_cooldown",
      retryAfterMs: 45_000,
    };
    recordActionFailure("hash-1", cooldown);

    const query = {
      queryHash: "hash-1",
      state: { error: cooldown },
    } as any;
    const wait = guarded(query);
    expect(typeof wait).toBe("number");
    expect(wait as number).toBeGreaterThan(44_000);
    expect(wait as number).toBeLessThanOrEqual(45_001);

    resetActionFailureCircuits();
    expect(guarded(query)).toBe(5_000);
  });
});

describe("computePageHidden", () => {
  it("is undefined with no document to ask (SSR, no DOM)", () => {
    expect(computePageHidden(false, 0, 0, undefined)).toBeUndefined();
  });

  it("is true when the hidden epoch changed during the call", () => {
    expect(computePageHidden(false, 0, 1, "visible")).toBe(true);
  });

  it("is true when the document is still hidden at completion", () => {
    expect(computePageHidden(false, 2, 2, "hidden")).toBe(true);
  });

  it("is false for a call that stayed visible with no hidden transition", () => {
    expect(computePageHidden(false, 3, 3, "visible")).toBe(false);
  });

  it("is true when the call started already hidden even if no transition fires and it is visible again by completion", () => {
    expect(computePageHidden(true, 4, 4, "visible")).toBe(true);
  });
});

describe("the UI capability on writes from the signed-in app", () => {
  const MINT = "/_agent-native/ui-capability";

  function routeFetch(mint: () => Promise<Response> | Response) {
    const fetchMock = vi.fn(async (url: string) =>
      url === MINT ? mint() : jsonResponse({ ok: true }),
    );
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  function signIn(identity = "user-1") {
    vi.stubGlobal("window", {});
    recordSessionIdentity(identity);
  }

  it.each([
    ["ok", 200],
    ["error", 500],
  ])(
    "reads the mint response body to the end on an %s response",
    async (_name, status) => {
      signIn();
      const mintResponse = new Response("{}", { status });
      const cancel = vi.spyOn(ReadableStream.prototype, "cancel");
      routeFetch(() => mintResponse);

      await callAction("delete-file", { id: "file-1" }).catch(() => {});

      expect(mintResponse.bodyUsed).toBe(true);
      expect(cancel).not.toHaveBeenCalled();
    },
  );

  it("mints from a response that has no body", async () => {
    signIn();
    const fetchMock = routeFetch(() => new Response(null, { status: 204 }));

    await callAction("delete-file", { id: "file-1" });
    await callAction("delete-file", { id: "file-2" });

    expect(fetchMock.mock.calls.filter(([url]) => url === MINT)).toHaveLength(
      1,
    );
  });

  it("presents the capability on the first write", async () => {
    signIn();
    const fetchMock = routeFetch(() => jsonResponse({ ok: true }));

    await callAction("delete-file", { id: "file-1" });

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      MINT,
      "/_agent-native/actions/delete-file",
    ]);
  });

  it("shares one mint across concurrent writes and reuses it", async () => {
    signIn();
    let settleMint: (response: Response) => void = () => {};
    const fetchMock = routeFetch(
      () => new Promise<Response>((resolve) => (settleMint = resolve)),
    );

    const first = callAction("delete-file", { id: "file-1" });
    const second = callAction("rename-file", { id: "file-2" });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    settleMint(jsonResponse({ ok: true }));
    await Promise.all([first, second]);
    await callAction("delete-file", { id: "file-3" });

    expect(fetchMock.mock.calls.filter(([url]) => url === MINT)).toHaveLength(
      1,
    );
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("mints again once the capability is about to expire", async () => {
    signIn();
    const now = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    const fetchMock = routeFetch(() => jsonResponse({ ok: true }));

    await callAction("delete-file", { id: "file-1" });
    now.mockReturnValue(1_000_000 + 8 * 60_000);
    await callAction("delete-file", { id: "file-2" });
    now.mockReturnValue(1_000_000 + 9 * 60_000);
    await callAction("delete-file", { id: "file-3" });

    expect(fetchMock.mock.calls.filter(([url]) => url === MINT)).toHaveLength(
      2,
    );
  });

  it("mints again for a different signed-in user", async () => {
    signIn("user-1");
    const fetchMock = routeFetch(() => jsonResponse({ ok: true }));

    await callAction("delete-file", { id: "file-1" });
    recordSessionIdentity("user-2");
    await callAction("delete-file", { id: "file-2" });

    expect(fetchMock.mock.calls.filter(([url]) => url === MINT)).toHaveLength(
      2,
    );
  });

  it("still sends the write when the mint fails", async () => {
    signIn();
    const fetchMock = routeFetch(() =>
      jsonResponse({ error: "Authentication required" }, { status: 401 }),
    );

    await expect(callAction("rename-file", { id: "file-1" })).resolves.toEqual({
      ok: true,
    });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      MINT,
      "/_agent-native/actions/rename-file",
    ]);
  });

  it("never mints for a read, or without a signed-in session", async () => {
    vi.stubGlobal("window", {});
    const fetchMock = routeFetch(() => jsonResponse({ ok: true }));

    recordSessionIdentity("user-1");
    await callAction("list-files", {}, { method: "GET" });
    recordSessionIdentity(null);
    await callAction("submit-form", { id: "form-1" });
    recordSessionIdentity(undefined);
    await callAction("submit-form", { id: "form-1" });

    expect(fetchMock.mock.calls.some(([url]) => url === MINT)).toBe(false);
  });

  it("stops waiting on a mint that never answers", async () => {
    signIn();
    vi.useFakeTimers();
    let mints = 0;
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (url !== MINT) return Promise.resolve(jsonResponse({ ok: true }));
      mints += 1;
      if (mints > 1) return Promise.resolve(jsonResponse({ ok: true }));
      return new Promise<Response>((_resolve, reject) =>
        init?.signal?.addEventListener("abort", () =>
          reject(new DOMException("Aborted", "AbortError")),
        ),
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const stalled = callAction("delete-file", { id: "file-1" });
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(stalled).resolves.toEqual({ ok: true });
    await callAction("delete-file", { id: "file-2" });

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      MINT,
      "/_agent-native/actions/delete-file",
      MINT,
      "/_agent-native/actions/delete-file",
    ]);
    expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true);
  });

  it("sends a keepalive write at once instead of waiting on a mint", async () => {
    signIn();
    const fetchMock = routeFetch(() => new Promise<Response>(() => {}));

    const attempt = tryCallActionKeepalive("save-draft", { id: "draft-1" });

    expect(attempt.accepted).toBe(true);
    await vi.waitFor(() =>
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
        "/_agent-native/actions/save-draft",
      ]),
    );
    await expect(attempt.completion).resolves.toEqual({ ok: true });
  });

  it("drops a write when the signed-in user changes during its mint", async () => {
    signIn("user-1");
    let settleMint: (response: Response) => void = () => {};
    const fetchMock = routeFetch(
      () => new Promise<Response>((resolve) => (settleMint = resolve)),
    );

    const write = callAction("delete-file", { id: "file-1" });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    recordSessionIdentity(null);
    recordSessionIdentity("user-2");
    settleMint(jsonResponse({ ok: true }));

    await expect(write).rejects.toHaveProperty(
      "cause.message",
      expect.stringContaining("signed-in user changed"),
    );
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([MINT]);
  });

  function stubSessionStorage() {
    const values = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    });
    return values;
  }

  async function reloadModules() {
    vi.stubGlobal("window", {
      addEventListener: () => {},
      removeEventListener: () => {},
      location: new URL("http://localhost/"),
    });
    vi.resetModules();
    const [actions, identity] = await Promise.all([
      import("./use-action.js"),
      import("./session-identity.js"),
    ]);
    return {
      callAction: actions.callAction,
      prepareUiActionCapability: actions.prepareUiActionCapability,
      identity,
    };
  }

  it("skips the mint after a reload inside the reuse window", async () => {
    stubSessionStorage();
    signIn();
    const fetchMock = routeFetch(() => jsonResponse({ ok: true }));
    await callAction("delete-file", { id: "file-1" });

    const reloaded = await reloadModules();
    reloaded.identity.recordSessionIdentity("user-1");
    await reloaded.callAction("delete-file", { id: "file-2" });

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      MINT,
      "/_agent-native/actions/delete-file",
      "/_agent-native/actions/delete-file",
    ]);
  });

  it("mints after a reload for another user or once the window has passed", async () => {
    stubSessionStorage();
    signIn("user-1");
    const now = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    const fetchMock = routeFetch(() => jsonResponse({ ok: true }));
    await callAction("delete-file", { id: "file-1" });

    const asOtherUser = await reloadModules();
    asOtherUser.identity.recordSessionIdentity("user-2");
    await asOtherUser.callAction("delete-file", { id: "file-2" });
    now.mockReturnValue(1_000_000 + 9 * 60_000);
    const later = await reloadModules();
    later.identity.recordSessionIdentity("user-2");
    await later.callAction("delete-file", { id: "file-3" });

    expect(fetchMock.mock.calls.filter(([url]) => url === MINT)).toHaveLength(
      3,
    );
  });

  it("leaves the mint to the first write unless the page asks for it early", async () => {
    signIn();
    const fetchMock = routeFetch(() => jsonResponse({ ok: true }));

    notifySessionIdentityPublished("user-1");
    await Promise.resolve();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("mints as soon as a signed-in session is known on a page that asks", async () => {
    const reloaded = await reloadModules();
    const fetchMock = routeFetch(() => jsonResponse({ ok: true }));

    reloaded.prepareUiActionCapability();
    expect(fetchMock).not.toHaveBeenCalled();
    reloaded.identity.recordSessionIdentity("user-1");
    reloaded.identity.notifySessionIdentityPublished("user-1");
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await reloaded.callAction("delete-file", { id: "file-1" });

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      MINT,
      "/_agent-native/actions/delete-file",
    ]);
  });

  it("mints at once when a page asks after the session is known", async () => {
    signIn();
    const fetchMock = routeFetch(() => jsonResponse({ ok: true }));
    notifySessionIdentityPublished("user-1");

    prepareUiActionCapability();

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock.mock.calls[0]?.[0]).toBe(MINT);
  });

  it("does not mint when a published session is signed out", async () => {
    vi.stubGlobal("window", {});
    const fetchMock = routeFetch(() => jsonResponse({ ok: true }));

    recordSessionIdentity(null);
    notifySessionIdentityPublished(null);
    recordSessionIdentity(undefined);
    notifySessionIdentityPublished(null);
    await Promise.resolve();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("forgets the capability, remembered one included, on sign-out", async () => {
    const stored = stubSessionStorage();
    signIn("user-1");
    const fetchMock = routeFetch(() => jsonResponse({ ok: true }));
    notifySessionIdentityPublished("user-1");
    await callAction("delete-file", { id: "file-1" });
    expect(stored.size).toBe(1);

    recordSessionIdentity(null);
    notifySessionIdentityPublished(null);
    expect(stored.size).toBe(0);
    recordSessionIdentity("user-1");
    notifySessionIdentityPublished("user-1");
    await callAction("delete-file", { id: "file-2" });

    expect(fetchMock.mock.calls.filter(([url]) => url === MINT)).toHaveLength(
      2,
    );
  });

  it("forgets the capability when the account or org changes", async () => {
    stubSessionStorage();
    signIn("user-1");
    const fetchMock = routeFetch(() => jsonResponse({ ok: true }));
    notifySessionIdentityPublished("user-1\nauth-1\norg-1");
    await callAction("delete-file", { id: "file-1" });

    notifySessionIdentityPublished("user-1\nauth-1\norg-2");
    await callAction("delete-file", { id: "file-2" });

    expect(fetchMock.mock.calls.filter(([url]) => url === MINT)).toHaveLength(
      2,
    );
  });

  it("aborts and keeps nothing from a mint the account changed under", async () => {
    const stored = stubSessionStorage();
    const remembered = () =>
      [...stored.keys()].filter((key) =>
        key.startsWith("agent-native:ui-capability:"),
      );
    const mints: Array<(response: Response) => void> = [];
    const mintSignals: Array<AbortSignal | null | undefined> = [];
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (url !== MINT) return Promise.resolve(jsonResponse({ ok: true }));
      mintSignals.push(init?.signal);
      return new Promise<Response>((resolve) => mints.push(resolve));
    });
    vi.stubGlobal("fetch", fetchMock);
    signIn("user-1");
    notifySessionIdentityPublished("user-1\nauth-1\norg-1");
    prepareUiActionCapability();
    await vi.waitFor(() => expect(mints).toHaveLength(1));

    recordSessionIdentity("user-2");
    notifySessionIdentityPublished("user-2\nauth-2\norg-1");
    const write = callAction("delete-file", { id: "file-1" });
    await vi.waitFor(() => expect(mints).toHaveLength(2));
    expect(mintSignals.map((signal) => signal?.aborted)).toEqual([true, false]);
    mints[0]?.(jsonResponse({ ok: true }));
    // Microtasks, not a timer: an earlier test in this block leaves fake
    // timers on.
    for (let tick = 0; tick < 10; tick += 1) await Promise.resolve();

    expect(remembered()).toHaveLength(0);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([MINT, MINT]);
    mints[1]?.(jsonResponse({ ok: true }));
    await write;

    expect(remembered()).toHaveLength(1);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      MINT,
      MINT,
      "/_agent-native/actions/delete-file",
    ]);
  });

  it("shares one mint between writes the server refuses together", async () => {
    signIn();
    let refusals = 0;
    let mints = 0;
    let releaseMint: () => void = () => {};
    const fetchMock = vi.fn(async (url: string) => {
      if (url === MINT) {
        mints += 1;
        if (mints > 1) {
          await new Promise<void>((resolve) => (releaseMint = resolve));
        }
        return jsonResponse({ ok: true });
      }
      if (refusals > 0) {
        refusals -= 1;
        return jsonResponse(
          { errorCode: "ui_capability_required" },
          { status: 403 },
        );
      }
      return jsonResponse({ ok: true });
    });
    vi.stubGlobal("fetch", fetchMock);
    await callAction("delete-file", { id: "file-1" });

    refusals = 2;
    const writes = Promise.all([
      callAction("delete-file", { id: "file-2" }),
      callAction("delete-file", { id: "file-3" }),
    ]);
    await vi.waitFor(() => expect(refusals).toBe(0));
    for (let tick = 0; tick < 10; tick += 1) await Promise.resolve();
    expect(mints).toBe(2);
    releaseMint();
    await writes;

    expect(mints).toBe(2);
  });

  it("re-mints when the server rejects a remembered capability", async () => {
    signIn();
    let actionCalls = 0;
    const fetchMock = vi.fn(async (url: string) => {
      if (url === MINT) return jsonResponse({ ok: true });
      actionCalls += 1;
      return actionCalls === 2
        ? jsonResponse({ errorCode: "ui_capability_required" }, { status: 403 })
        : jsonResponse({ ok: true });
    });
    vi.stubGlobal("fetch", fetchMock);

    await callAction("delete-file", { id: "file-1" });
    await callAction("delete-file", { id: "file-2" });

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      MINT,
      "/_agent-native/actions/delete-file",
      "/_agent-native/actions/delete-file",
      MINT,
      "/_agent-native/actions/delete-file",
    ]);
  });
});

describe("waiting on another identity's UI capability mint", () => {
  const MINT = "/_agent-native/ui-capability";
  const ACTION = "/_agent-native/actions/read-private-record";
  const json = jsonResponse;

  beforeEach(() => {
    vi.stubGlobal("window", {});
  });
  function startForeignMint() {
    forgetUiActionCapability();
    recordSessionIdentity(undefined);
    let releaseFirstMint!: () => void;
    const firstMint = new Promise<void>((r) => (releaseFirstMint = r));
    let mints = 0;
    const calls: string[] = [];
    const fetchMock = vi.fn(async (url: string) => {
      calls.push(url);
      if (url === MINT) {
        mints += 1;
        if (mints === 1) await firstMint;
      }
      return json({ ok: true });
    });
    vi.stubGlobal("fetch", fetchMock);
    const early = callAction("read-private-record", undefined, {
      method: "GET",
      uiOnly: true,
    });
    early.catch(() => undefined);
    return {
      calls,
      releaseFirstMint,
      mints: () => mints,
      started: () => vi.waitFor(() => expect(mints).toBe(1)),
    };
  }

  function trackAbortControllers() {
    const created: AbortController[] = [];
    const added: Array<Parameters<AbortSignal["addEventListener"]>> = [];
    const removed: Array<Parameters<AbortSignal["removeEventListener"]>> = [];
    class TrackedAbortController extends AbortController {
      constructor() {
        super();
        created.push(this);
        const add = this.signal.addEventListener.bind(this.signal);
        const remove = this.signal.removeEventListener.bind(this.signal);
        this.signal.addEventListener = (...args: Parameters<typeof add>) => {
          added.push(args);
          add(...args);
        };
        this.signal.removeEventListener = (
          ...args: Parameters<typeof remove>
        ) => {
          removed.push(args);
          remove(...args);
        };
      }
    }
    vi.stubGlobal("AbortController", TrackedAbortController);
    return { created, added, removed };
  }

  it("rejects with the abort reason when the caller aborts while waiting on another identity's mint", async () => {
    const mint = startForeignMint();
    await mint.started();
    recordSessionIdentity("synthetic-user-a");
    const { created, added, removed } = trackAbortControllers();
    const late = callAction("read-private-record", undefined, {
      method: "GET",
      uiOnly: true,
    });
    const waiting = created.at(0);
    if (!waiting) throw new Error("callAction created no controller");
    const rejection = late.then(
      () => undefined,
      (error: unknown) => error,
    );
    await Promise.resolve();
    waiting.abort("synthetic-abort-reason");
    expect(await rejection).toMatchObject({
      cause: { cause: "synthetic-abort-reason" },
    });

    mint.releaseFirstMint();
    for (let i = 0; i < 10; i += 1) await Promise.resolve();
    expect(mint.calls.filter((url) => url === ACTION)).toEqual([]);
    expect(mint.mints()).toBe(1);
  });

  it("registers one abort listener while waiting and removes it once the mint settles", async () => {
    const mint = startForeignMint();
    await mint.started();
    recordSessionIdentity("synthetic-user-a");
    const { created, added, removed } = trackAbortControllers();
    const late = callAction("read-private-record", undefined, {
      method: "GET",
      uiOnly: true,
    });
    expect(created).not.toHaveLength(0);
    expect(added.map(([type]) => type)).toEqual(["abort"]);
    const [, onAbort, options] = added[0] ?? [];
    expect(options).toEqual({ once: true });
    expect(removed).toEqual([]);

    mint.releaseFirstMint();
    await expect(late).resolves.toEqual({ ok: true });
    expect(removed).toContainEqual(["abort", onAbort]);
  });

  it("still mints for its own identity when the mint it waited on fails", async () => {
    forgetUiActionCapability();
    recordSessionIdentity(undefined);
    let rejectFirstMint!: (error: Error) => void;
    const firstMint = new Promise<void>((_, rej) => (rejectFirstMint = rej));
    let mints = 0;
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        calls.push(url);
        if (url === MINT) {
          mints += 1;
          if (mints === 1) await firstMint;
        }
        return json({ ok: true });
      }),
    );
    const early = callAction("read-private-record", undefined, {
      method: "GET",
      uiOnly: true,
    });
    early.catch(() => undefined);
    await vi.waitFor(() => expect(mints).toBe(1));
    recordSessionIdentity("synthetic-user-a");
    const late = callAction("read-private-record", undefined, {
      method: "GET",
      uiOnly: true,
    });
    await Promise.resolve();
    rejectFirstMint(new Error("synthetic mint failure"));
    await expect(late).resolves.toEqual({ ok: true });
    expect(mints).toBe(2);
  });

  it("rethrows an abort while minting for a signed-in write, but sends it when the mint merely fails", async () => {
    forgetUiActionCapability();
    recordSessionIdentity("synthetic-user-a");
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        calls.push(url);
        if (url === MINT) return new Response("nope", { status: 500 });
        return json({ ok: true });
      }),
    );
    await expect(
      callAction("read-private-record", {}, { method: "POST" }),
    ).resolves.toEqual({ ok: true });
    expect(calls).toContain(ACTION);

    forgetUiActionCapability();
    calls.length = 0;
    const controller = new AbortController();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push(url);
        if (url === MINT) {
          await new Promise((_, reject) =>
            init?.signal?.addEventListener("abort", () =>
              reject(controller.signal.reason),
            ),
          );
        }
        return json({ ok: true });
      }),
    );
    const write = callAction(
      "read-private-record",
      {},
      { method: "POST", signal: controller.signal },
    );
    const rejection = write.then(
      () => undefined,
      (error: unknown) => error,
    );
    await vi.waitFor(() => expect(calls).toContain(MINT));
    controller.abort("synthetic-write-abort");
    expect(await rejection).toMatchObject({ name: "AbortError" });
    expect(calls).not.toContain(ACTION);
  });
});
