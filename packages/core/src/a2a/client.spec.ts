import * as jose from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { runWithRequestContext } from "../server/request-context.js";
import {
  SYNTHETIC_TRAFFIC_BETA_E2E,
  SYNTHETIC_TRAFFIC_HEADER,
} from "../shared/test-traffic.js";
import {
  A2AClient,
  A2AInsecureEndpointError,
  A2AMissingJsonRpcResponseError,
  A2ATaskTerminalError,
  A2ATaskTimeoutError,
  callAction,
  callAgent,
  clearA2ACardCache,
  signA2AOrgMemberDelegationToken,
  signA2AOrganizationToken,
  signA2AToken,
} from "./client.js";
import { a2aFilePartsToAttachments } from "./file-attachments.js";
import { A2A_ORG_MEMBER_DELEGATION_TYPE } from "./organization-identity.js";
import type { Part } from "./types.js";

vi.mock("../extensions/url-safety.js", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../extensions/url-safety.js")>();
  return {
    ...original,
    ssrfSafeFetch: async (
      url: string,
      init?: RequestInit,
      options?: { allowedPrivateOrigins?: readonly string[] },
    ) => {
      const allowed =
        options?.allowedPrivateOrigins?.includes(new URL(url).origin) ?? false;
      if (original.isBlockedExtensionUrl(url) && !allowed) {
        throw new Error(
          `SSRF blocked: refusing to fetch private/internal address (${url})`,
        );
      }
      return fetch(url, init);
    },
  };
});

describe("A2AClient", () => {
  const originalEnv = { ...process.env };
  const authenticatedJwt = [
    "eyJhbGciOiJIUzI1NiJ9",
    Buffer.from(JSON.stringify({ sub: "user@example.test" })).toString(
      "base64url",
    ),
    "signature",
  ].join(".");

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    clearA2ACardCache();
    process.env = originalEnv;
  });

  it("uses the A2A endpoint advertised by the agent card", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method !== "POST") {
        expect(url).toBe("https://agent.test/.well-known/agent-card.json");
        return new Response(
          JSON.stringify({
            name: "Standard Agent",
            description: "Uses the conventional A2A endpoint",
            url: "https://agent.test/a2a",
            version: "1.0.0",
            protocolVersion: "0.3",
            capabilities: {},
            skills: [],
          }),
          { status: 200 },
        );
      }

      expect(url).toBe("https://agent.test/a2a");
      const body = JSON.parse(String(init.body));
      return completedResponse(body, "hello from standard a2a");
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      callAgent("https://agent.test", "hello", { async: false }),
    ).resolves.toBe("hello from standard a2a");

    const postUrls = fetchMock.mock.calls
      .filter(([, init]) => init?.method === "POST")
      .map(([url]) => url);
    expect(postUrls).toEqual(["https://agent.test/a2a"]);
  });

  it("carries trusted transport headers on A2A requests", async () => {
    let requestHeaders: HeadersInit | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        requestHeaders = init?.headers;
        return completedResponse(
          JSON.parse(String(init?.body)),
          "transport header ok",
        );
      }),
    );

    await expect(
      callAgent("https://agent.test/_agent-native/a2a", "hello", {
        async: false,
        transportHeaders: {
          [SYNTHETIC_TRAFFIC_HEADER]: SYNTHETIC_TRAFFIC_BETA_E2E,
        },
      }),
    ).resolves.toBe("transport header ok");

    expect(new Headers(requestHeaders).get(SYNTHETIC_TRAFFIC_HEADER)).toBe(
      SYNTHETIC_TRAFFIC_BETA_E2E,
    );
  });

  it("carries the Vercel protection bypass on trusted A2A requests", async () => {
    vi.stubEnv("VERCEL_AUTOMATION_BYPASS_SECRET", "test-vercel-bypass");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_URL", "agent.test");
    const requestHeaders: Headers[] = [];
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      requestHeaders.push(new Headers(init?.headers));
      if (init?.method !== "POST") {
        return new Response(
          JSON.stringify({
            name: "Protected Agent",
            description: "A protected preview agent",
            url: "https://agent.test/_agent-native/a2a",
            version: "1.0.0",
            protocolVersion: "0.3",
            capabilities: {},
            skills: [],
          }),
          { status: 200 },
        );
      }
      return completedResponse(
        JSON.parse(String(init.body)),
        "protected preview ok",
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      callAgent("https://agent.test", "hello", { async: false }),
    ).resolves.toBe("protected preview ok");

    expect(requestHeaders).toHaveLength(2);
    for (const headers of requestHeaders) {
      expect(headers.get("x-vercel-protection-bypass")).toBe(
        "test-vercel-bypass",
      );
    }
  });

  it("does not send the Vercel protection bypass to an untrusted A2A target", async () => {
    vi.stubEnv("VERCEL_AUTOMATION_BYPASS_SECRET", "test-vercel-bypass");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_URL", "agent.test");
    let requestHeaders: Headers | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        requestHeaders = new Headers(init?.headers);
        return new Response("not found", { status: 404 });
      }),
    );

    await expect(
      new A2AClient("https://external.example.test").getAgentCard(),
    ).rejects.toThrow("Failed to fetch agent card (404)");

    expect(requestHeaders?.get("x-vercel-protection-bypass")).toBeNull();
  });

  it("does not send the Vercel bypass to generic allowed A2A origins", async () => {
    vi.stubEnv("VERCEL_AUTOMATION_BYPASS_SECRET", "test-vercel-bypass");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_URL", "agent.test");
    vi.stubEnv(
      "AGENT_NATIVE_A2A_ALLOWED_ORIGINS",
      "https://private-a2a.example.test",
    );
    let requestHeaders: Headers | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        requestHeaders = new Headers(init?.headers);
        return new Response("not found", { status: 404 });
      }),
    );

    await expect(
      new A2AClient("https://private-a2a.example.test").getAgentCard(),
    ).rejects.toThrow("Failed to fetch agent card (404)");

    expect(requestHeaders?.get("x-vercel-protection-bypass")).toBeNull();
  });

  it("inherits the synthetic marker for direct A2A clients", async () => {
    let requestHeaders: HeadersInit | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        requestHeaders = init?.headers;
        return completedResponse(
          JSON.parse(String(init?.body)),
          "request-context marker ok",
        );
      }),
    );

    await runWithRequestContext({ isSyntheticTraffic: true }, () =>
      new A2AClient("https://agent.test/_agent-native/a2a").sendAndWait(
        {
          role: "user",
          parts: [{ type: "text", text: "hello" }],
        },
        { timeoutMs: 1_000 },
      ),
    );

    expect(new Headers(requestHeaders).get(SYNTHETIC_TRAFFIC_HEADER)).toBe(
      SYNTHETIC_TRAFFIC_BETA_E2E,
    );
  });

  it("falls back to /a2a when the agent-native endpoint is absent", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method !== "POST")
        return new Response("not found", { status: 404 });
      if (url === "https://agent.test/_agent-native/a2a") {
        return new Response("not found", { status: 404 });
      }
      expect(url).toBe("https://agent.test/a2a");
      const body = JSON.parse(String(init.body));
      return completedResponse(body, "fallback ok");
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      callAgent("https://agent.test", "hello", { async: false }),
    ).resolves.toBe("fallback ok");

    const postUrls = fetchMock.mock.calls
      .filter(([, init]) => init?.method === "POST")
      .map(([url]) => url);
    expect(postUrls).toEqual([
      "https://agent.test/_agent-native/a2a",
      "https://agent.test/a2a",
    ]);
  });

  it("retries an idempotent initial submission after a transient connection failure", async () => {
    const submissions: Array<Record<string, unknown>> = [];
    let postAttempts = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST") {
          return new Response("not found", { status: 404 });
        }
        postAttempts += 1;
        const body = JSON.parse(String(init.body));
        submissions.push(body.params);
        if (postAttempts === 1) throw new Error("socket hang up");
        return completedResponse(body, "recovered once");
      }),
    );

    await expect(
      callAgent("https://agent.test/_agent-native/a2a", "hello", {
        async: true,
        apiKey: authenticatedJwt,
      }),
    ).resolves.toBe("recovered once");
    expect(postAttempts).toBe(2);
    expect(submissions[0]?.idempotencyKey).toMatch(/^auto:/);
    expect(submissions[1]?.idempotencyKey).toBe(submissions[0]?.idempotencyKey);
  });

  it("does not retry synchronous message submissions even with an idempotency key", async () => {
    let postAttempts = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST") {
          return new Response("not found", { status: 404 });
        }
        postAttempts += 1;
        throw new Error("socket hang up");
      }),
    );

    await expect(
      callAgent("https://agent.test/_agent-native/a2a", "hello", {
        async: false,
        apiKey: authenticatedJwt,
        idempotencyKey: "sync-key",
      }),
    ).rejects.toThrow("socket hang up");
    expect(postAttempts).toBe(1);
  });

  it("does not retry ownerless async message submissions", async () => {
    let postAttempts = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST") {
          return new Response("not found", { status: 404 });
        }
        postAttempts += 1;
        throw new Error("socket hang up");
      }),
    );

    await expect(
      callAgent("https://agent.test/_agent-native/a2a", "hello", {
        async: true,
      }),
    ).rejects.toThrow("socket hang up");
    expect(postAttempts).toBe(1);
  });

  it("retries an idempotent submission after a transient 429", async () => {
    let postAttempts = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST") {
          return new Response("not found", { status: 404 });
        }
        postAttempts += 1;
        const body = JSON.parse(String(init.body));
        if (postAttempts === 1) {
          return new Response("busy", { status: 429 });
        }
        return completedResponse(body, "recovered after rate limit");
      }),
    );

    await expect(
      callAgent("https://agent.test", "hello", {
        async: true,
        apiKey: authenticatedJwt,
      }),
    ).resolves.toBe("recovered after rate limit");
    expect(postAttempts).toBe(2);
  });

  it("throws structured timeout errors with the remote task id", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST")
          return new Response("not found", { status: 404 });
        const body = JSON.parse(String(init.body));
        if (body.method === "message/send") {
          return new Response(
            JSON.stringify({
              jsonrpc: "2.0",
              id: body.id,
              result: {
                id: "task-qa",
                status: { state: "working" },
                history: [],
                artifacts: [],
              },
            }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id: body.id,
            result: {
              id: "task-qa",
              status: { state: "working" },
              history: [],
              artifacts: [],
            },
          }),
          { status: 200 },
        );
      }),
    );

    const client = new A2AClient("https://agent.test");
    await expect(
      client.sendAndWait(
        { role: "user", parts: [{ type: "text", text: "hello" }] },
        { timeoutMs: 30, pollIntervalMs: 1 },
      ),
    ).rejects.toMatchObject({
      name: "A2ATaskTimeoutError",
      taskId: "task-qa",
      lastState: "working",
      timeoutMs: 30,
    });

    await expect(
      client.sendAndWait(
        { role: "user", parts: [{ type: "text", text: "hello" }] },
        { timeoutMs: 30, pollIntervalMs: 1 },
      ),
    ).rejects.toBeInstanceOf(A2ATaskTimeoutError);
  });

  it("includes initial submission in the end-to-end timeout budget", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST") {
          return new Response("not found", { status: 404 });
        }
        return new Promise<Response>((_resolve, reject) => {
          const rejectAborted = () =>
            reject(new DOMException("The operation was aborted", "AbortError"));
          if (init.signal?.aborted) {
            rejectAborted();
            return;
          }
          init.signal?.addEventListener("abort", rejectAborted, { once: true });
        });
      }),
    );

    const startedAt = Date.now();
    await expect(
      new A2AClient("https://agent.test").sendAndWait(
        { role: "user", parts: [{ type: "text", text: "hello" }] },
        { timeoutMs: 30, pollIntervalMs: 1 },
      ),
    ).rejects.toThrow(/aborted|deadline/i);
    expect(Date.now() - startedAt).toBeLessThan(500);
  });

  it("reserves a bounded deadline for submission when agent-card discovery hangs", async () => {
    let postAttempted = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method === "POST") {
          postAttempted = true;
          return completedResponse(
            JSON.parse(String(init.body)),
            "submitted after discovery timeout",
          );
        }
        return new Promise<Response>((_resolve, reject) => {
          const rejectAborted = () =>
            reject(new DOMException("The operation was aborted", "AbortError"));
          if (init?.signal?.aborted) {
            rejectAborted();
            return;
          }
          init?.signal?.addEventListener("abort", rejectAborted, {
            once: true,
          });
        });
      }),
    );

    await expect(
      callAgent("https://agent.test", "hello", {
        timeoutMs: 200,
        pollIntervalMs: 1,
      }),
    ).resolves.toBe("submitted after discovery timeout");
    expect(postAttempted).toBe(true);
  });

  it("surfaces permanent task-status errors without waiting for the deadline", async () => {
    let taskReads = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST") {
          return new Response("not found", { status: 404 });
        }
        const body = JSON.parse(String(init.body));
        if (body.method === "message/send") {
          return workingResponse(body, "task-gone");
        }
        taskReads += 1;
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id: body.id,
            error: { code: -32004, message: "Task not found" },
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      new A2AClient("https://agent.test").sendAndWait(
        { role: "user", parts: [{ type: "text", text: "hello" }] },
        { timeoutMs: 5_000, pollIntervalMs: 1 },
      ),
    ).rejects.toThrow(/Task not found/);
    expect(taskReads).toBe(1);
  });

  it("isolates progress callback errors from terminal task handling", async () => {
    let taskReads = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST") {
          return new Response("not found", { status: 404 });
        }
        const body = JSON.parse(String(init.body));
        if (body.method === "message/send") {
          return workingResponse(body, "task-callback");
        }
        taskReads += 1;
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id: body.id,
            result: {
              id: "task-callback",
              status: {
                state: "completed",
                message: {
                  role: "agent",
                  parts: [{ type: "text", text: "finished despite callback" }],
                },
              },
              artifacts: [],
            },
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      callAgent("https://agent.test", "hello", {
        timeoutMs: 1_000,
        pollIntervalMs: 1,
        onUpdate: () => {
          throw new Error("presentation failed");
        },
      }),
    ).resolves.toBe("finished despite callback");
    expect(taskReads).toBe(1);
  });

  it("notifies onUpdate with the submitted task before polling", async () => {
    const updates: Array<{ id: string; state: string }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST") {
          return new Response("not found", { status: 404 });
        }
        const body = JSON.parse(String(init.body));
        if (body.method === "message/send") {
          return workingResponse(body, "task-submitted");
        }
        return completedResponse(body, "done");
      }),
    );

    await expect(
      callAgent("https://agent.test", "hello", {
        timeoutMs: 1_000,
        pollIntervalMs: 1,
        onUpdate: (task) =>
          updates.push({ id: task.id, state: task.status.state }),
      }),
    ).resolves.toBe("done");
    expect(updates[0]).toEqual({ id: "task-submitted", state: "working" });
    expect(updates.length).toBeGreaterThanOrEqual(2);
  });

  it("notifies onUpdate once for a task already terminal at submission", async () => {
    const updates: Array<{ id: string; state: string }> = [];
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method !== "POST") {
        return new Response("not found", { status: 404 });
      }
      return completedResponse(JSON.parse(String(init.body)), "instant");
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      callAgent("https://agent.test", "hello", {
        onUpdate: (task) =>
          updates.push({ id: task.id, state: task.status.state }),
      }),
    ).resolves.toBe("instant");
    expect(updates).toEqual([{ id: "task-ok", state: "completed" }]);
    expect(
      fetchMock.mock.calls.filter(
        ([, init]) =>
          init?.method === "POST" && /tasks\/get/.test(String(init.body)),
      ),
    ).toHaveLength(0);
  });

  it("notifies onUpdate with the task from the synchronous send branch", async () => {
    const updates: Array<{ id: string; state: string }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST") {
          return new Response("not found", { status: 404 });
        }
        return completedResponse(JSON.parse(String(init.body)), "sync done");
      }),
    );

    await expect(
      callAgent("https://agent.test", "hello", {
        async: false,
        onUpdate: (task) =>
          updates.push({ id: task.id, state: task.status.state }),
      }),
    ).resolves.toBe("sync done");
    expect(updates).toEqual([{ id: "task-ok", state: "completed" }]);
  });

  it("still notifies the submitted task id when polling times out", async () => {
    const updates: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST") {
          return new Response("not found", { status: 404 });
        }
        const body = JSON.parse(String(init.body));
        return workingResponse(body, "task-timeout-update");
      }),
    );

    await expect(
      callAgent("https://agent.test", "hello", {
        timeoutMs: 30,
        pollIntervalMs: 1,
        returnRecoverableArtifactsOnTimeout: false,
        onUpdate: (task) => updates.push(task.id),
      }),
    ).rejects.toBeInstanceOf(A2ATaskTimeoutError);
    expect(updates[0]).toBe("task-timeout-update");
  });

  it("bounds a hung task-status request by the overall poll deadline", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(
      async (_url: string, init?: RequestInit): Promise<Response> => {
        if (init?.method !== "POST") {
          return new Response("not found", { status: 404 });
        }
        const body = JSON.parse(String(init.body));
        if (body.method === "message/send") {
          return workingResponse(body, "task-hung-poll");
        }

        return new Promise<Response>((_resolve, reject) => {
          const rejectAborted = () =>
            reject(new DOMException("The operation was aborted", "AbortError"));
          if (init.signal?.aborted) {
            rejectAborted();
            return;
          }
          init.signal?.addEventListener("abort", rejectAborted, {
            once: true,
          });
        });
      },
    );
    vi.stubGlobal("fetch", fetchMock);

    const client = new A2AClient("https://agent.test");
    const result = client.sendAndWait(
      { role: "user", parts: [{ type: "text", text: "hello" }] },
      { timeoutMs: 5_000, pollIntervalMs: 1_000 },
    );
    void result.catch(() => undefined);

    const hasTaskRead = () =>
      fetchMock.mock.calls.some(
        ([, init]) =>
          init?.method === "POST" &&
          JSON.parse(String(init.body)).method === "tasks/get",
      );
    await vi.waitFor(() => expect(hasTaskRead()).toBe(true), {
      interval: 100,
      timeout: 5_000,
    });
    await vi.runAllTimersAsync();
    await expect(result).rejects.toMatchObject({
      name: "A2ATaskTimeoutError",
      taskId: "task-hung-poll",
      lastState: "working",
      timeoutMs: 5_000,
    });
    expect(hasTaskRead()).toBe(true);
    expect(
      fetchMock.mock.calls.find(
        ([, init]) =>
          init?.method === "POST" &&
          JSON.parse(String(init.body)).method === "tasks/get",
      )?.[1]?.signal,
    ).toBeInstanceOf(AbortSignal);
  }, 30_000);

  it("recovers after one task-status request exceeds the per-request timeout", async () => {
    vi.useFakeTimers();
    let taskReads = 0;
    let firstPollSignal: AbortSignal | null = null;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit): Promise<Response> => {
        if (init?.method !== "POST") {
          return new Response("not found", { status: 404 });
        }
        const body = JSON.parse(String(init.body));
        if (body.method === "message/send") {
          return workingResponse(body, "task-transient-hung-poll");
        }

        taskReads += 1;
        if (taskReads === 1) {
          firstPollSignal = init.signal ?? null;
          return new Promise<Response>((_resolve, reject) => {
            const rejectAborted = () =>
              reject(
                new DOMException("The operation was aborted", "AbortError"),
              );
            if (init.signal?.aborted) {
              rejectAborted();
              return;
            }
            init.signal?.addEventListener("abort", rejectAborted, {
              once: true,
            });
          });
        }
        return completedResponse(body, "recovered after transient poll hang");
      }),
    );

    const client = new A2AClient("https://agent.test");
    const result = client.sendAndWait(
      { role: "user", parts: [{ type: "text", text: "hello" }] },
      { timeoutMs: 60_000, pollIntervalMs: 1_000 },
    );
    void result.catch(() => undefined);

    await vi.waitFor(() => expect(taskReads).toBeGreaterThan(0), {
      interval: 100,
      timeout: 5_000,
    });
    await vi.runAllTimersAsync();
    await expect(result).resolves.toMatchObject({
      status: {
        state: "completed",
        message: {
          parts: [
            { type: "text", text: "recovered after transient poll hang" },
          ],
        },
      },
    });
    expect(firstPollSignal?.aborted).toBe(true);
    expect(taskReads).toBe(2);
  }, 30_000);

  it("returns input-required without polling until timeout", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          id: body.id,
          result: {
            id: "task-approval",
            status: {
              state: "input-required",
              message: {
                role: "agent",
                parts: [{ type: "text", text: "Approval required" }],
              },
            },
            history: [],
            artifacts: [],
          },
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const client = new A2AClient("https://agent.test");
    await expect(
      client.sendAndWait({
        role: "user",
        parts: [{ type: "text", text: "send" }],
      }),
    ).resolves.toMatchObject({
      id: "task-approval",
      status: { state: "input-required" },
    });
    expect(
      fetchMock.mock.calls.filter(([, init]) => init?.method === "POST"),
    ).toHaveLength(1);
  });

  it.each(["failed", "canceled", "input-required"] as const)(
    "preserves a %s task as a typed terminal error",
    async (state) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async (_url: string, init?: RequestInit) => {
          const body = JSON.parse(String(init?.body));
          return new Response(
            JSON.stringify({
              jsonrpc: "2.0",
              id: body.id,
              result: {
                id: `task-${state}`,
                status: {
                  state,
                  message: {
                    role: "agent",
                    parts: [{ type: "text", text: `${state} details` }],
                  },
                },
                history: [],
                artifacts: [],
              },
            }),
            { status: 200 },
          );
        }),
      );

      await expect(
        callAgent("https://agent.test", "hello"),
      ).rejects.toMatchObject({
        name: "A2ATaskTerminalError",
        taskId: `task-${state}`,
        state,
        responseText: `${state} details`,
      });
      await expect(
        callAgent("https://agent.test", "hello"),
      ).rejects.toBeInstanceOf(A2ATaskTerminalError);
    },
  );

  it("reads a structured agent error code from failed task message metadata", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body));
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id: body.id,
            result: {
              id: "task-coded-failure",
              status: {
                state: "failed",
                message: {
                  role: "agent",
                  parts: [
                    {
                      type: "text",
                      text: "The provider connection is missing.",
                    },
                  ],
                  metadata: { agentNativeErrorCode: "missing_credentials" },
                },
              },
              history: [],
              artifacts: [],
            },
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      callAgent("https://agent.test", "read the provider data"),
    ).rejects.toMatchObject({
      name: "A2ATaskTerminalError",
      taskId: "task-coded-failure",
      state: "failed",
      errorCode: "missing_credentials",
      responseText: "The provider connection is missing.",
    });
  });

  it("rejects completed tasks with neither text nor a verified artifact", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body));
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id: body.id,
            result: {
              id: "task-empty",
              status: { state: "completed" },
              history: [],
              artifacts: [],
            },
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      callAgent("https://agent.test", "hello", { async: false }),
    ).rejects.toMatchObject({
      name: "A2ATaskTerminalError",
      state: "completed",
      errorCode: "empty_agent_response",
    });
  });

  it("accepts a verified artifact as completion evidence when text is empty", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body));
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id: body.id,
            result: {
              id: "task-artifact",
              status: { state: "completed" },
              history: [],
              artifacts: [
                {
                  name: "customer-deck.pptx",
                  parts: [
                    {
                      type: "file",
                      file: {
                        name: "customer-deck.pptx",
                        uri: "https://slides.agent.test/deck/customer-deck",
                      },
                    },
                  ],
                },
              ],
            },
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      callAgent("https://agent.test", "hello", { async: false }),
    ).resolves.toContain("customer-deck.pptx");
  });

  it("rejects a named artifact with no usable parts", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body));
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id: body.id,
            result: {
              id: "task-empty-artifact",
              status: { state: "completed" },
              artifacts: [{ name: "empty.pptx", parts: [] }],
            },
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      callAgent("https://agent.test", "hello", { async: false }),
    ).rejects.toMatchObject({ errorCode: "empty_agent_response" });
  });

  it("accepts an unnamed artifact with a usable data reference", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body));
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id: body.id,
            result: {
              id: "task-data-artifact",
              status: { state: "completed" },
              artifacts: [
                {
                  parts: [
                    {
                      type: "data",
                      data: {
                        artifactId: "deck-123",
                        url: "https://slides.agent.test/deck/deck-123",
                      },
                    },
                  ],
                },
              ],
            },
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      callAgent("https://agent.test", "hello", { async: false }),
    ).resolves.toContain("https://slides.agent.test/deck/deck-123");
  });

  it("rejects oversized completed text instead of treating a partial truncation as success", async () => {
    const sentinelTail = "https://analytics.agent.test/artifact/result";
    const oversized = "A".repeat(80_000) + sentinelTail;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body));
        return completedResponse(body, oversized);
      }),
    );

    await expect(
      callAgent("https://agent.test", "hello", { async: false }),
    ).rejects.toMatchObject({
      name: "A2ATaskTerminalError",
      state: "completed",
      errorCode: "a2a_response_too_large",
    });
  });

  it.each(["1.0", "0.3"])(
    "answers a paused %s task in the peer's context",
    async (version) => {
      const v1 = version === "1.0";
      const methods: string[] = [];
      const requests: unknown[] = [];
      const task = { id: "paused", contextId: "peer-context" };
      vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST") return new Response(null, { status: 404 });
        const { id, method, params } = JSON.parse(String(init.body));
        methods.push(method);
        requests.push(params);
        if (methods.length === 1) {
          return Response.json({
            jsonrpc: "2.0",
            id,
            result: {
              ...task,
              status: {
                state: v1 ? "TASK_STATE_INPUT_REQUIRED" : "input-required",
              },
            },
          });
        }
        if (methods.length === 2) {
          if (v1) throw new DOMException("Request timed out", "AbortError");
          return Response.json({
            jsonrpc: "2.0",
            id,
            result: { ...task, status: { state: "working" } },
          });
        }
        return Response.json({
          jsonrpc: "2.0",
          id,
          result: {
            ...task,
            status: {
              state: "completed",
              message: {
                role: "agent",
                parts: [{ type: "text", text: "saved" }],
              },
            },
          },
        });
      });
      await expect(
        callAgent("https://agent.test/a2a", "blue", {
          contextId: "caller-thread",
          taskId: task.id,
          protocolVersion: version,
          pollIntervalMs: 1,
          timeoutMs: 1000,
        }),
      ).resolves.toBe("saved");
      expect(requests).toMatchObject([
        { id: task.id },
        {
          message: {
            messageId: expect.any(String),
            taskId: task.id,
            contextId: task.contextId,
            role: v1 ? "ROLE_USER" : "user",
            parts: [v1 ? { text: "blue" } : { kind: "text", text: "blue" }],
          },
        },
        { id: task.id },
      ]);
      expect(methods).toEqual(
        v1
          ? ["GetTask", "SendMessage", "GetTask"]
          : ["tasks/get", "message/send", "tasks/get"],
      );
    },
  );

  it("recovers a lost answer response without answering the next question on retry", async () => {
    const task = { id: "paused", contextId: "peer-context" };
    const history: unknown[] = [];
    vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) => {
      if (init?.method !== "POST") return new Response(null, { status: 404 });
      const { id, method, params } = JSON.parse(String(init.body));
      if (method === "message/send") {
        history.push(params.message);
        if (history.length === 1)
          throw new DOMException("Request timed out", "AbortError");
      }
      const text = ["Save?", "Publish?", "Published"][history.length];
      return Response.json({
        jsonrpc: "2.0",
        id,
        result: {
          ...task,
          history,
          status: {
            state: history.length === 2 ? "completed" : "input-required",
            message: { role: "agent", parts: [{ type: "text", text }] },
          },
        },
      });
    });

    const answer = (idempotencyKey: string) =>
      callAgent("https://agent.test/a2a", "yes", {
        taskId: task.id,
        idempotencyKey,
      });
    const secondQuestion = {
      state: "input-required",
      responseText: "Publish?",
    };
    await expect(answer("save")).rejects.toMatchObject(secondQuestion);
    await expect(answer("save")).rejects.toMatchObject(secondQuestion);
    expect(history).toHaveLength(1);
    await expect(answer("publish")).resolves.toBe("Published");
    expect(history).toHaveLength(2);
  });

  it("keeps an unconfirmed reply's ID when the caller retries", async () => {
    const client = new A2AClient("https://agent.test/a2a");
    const task = { id: "paused", contextId: "ctx" };
    vi.spyOn(client, "getTask").mockResolvedValue({
      ...task,
      status: { state: "input-required", timestamp: new Date().toISOString() },
    });
    const timeout = new DOMException("Request timed out", "AbortError");
    const send = vi.spyOn(client, "send").mockRejectedValue(timeout);
    const reply = {
      role: "user" as const,
      taskId: task.id,
      parts: [{ type: "text" as const, text: "blue" }],
    };
    const submit = () => client.sendAndWait(reply, { idempotencyKey: "color" });
    await expect(submit()).rejects.toBe(timeout);
    await expect(submit()).rejects.toBe(timeout);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[0][0]).toMatchObject({
      messageId: expect.any(String),
    });
    expect(send.mock.calls[1][0]).toEqual(send.mock.calls[0][0]);
  });

  it.each([
    { state: "working" },
    { state: "completed" },
    { state: "TASK_STATE_AUTH_REQUIRED" },
    {
      state: "input-required",
      message: { metadata: { agentNativeApproval: {} } },
    },
    {
      state: "input-required",
      message: { metadata: { agentNativeConnectionRequest: {} } },
    },
  ])(
    "does not send text to a task in $state without a text prompt",
    async (status) => {
      const methods: string[] = [];
      vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST") return new Response(null, { status: 404 });
        const { id, method } = JSON.parse(String(init.body));
        methods.push(method);
        return Response.json({
          jsonrpc: "2.0",
          id,
          result: { id: "existing", contextId: "ctx", status },
        });
      });
      await expect(
        callAgent("https://agent.test/a2a", "answer", {
          taskId: "existing",
          timeoutMs: 1000,
        }),
      ).rejects.toThrow("not waiting for text input");
      expect(methods).toEqual(["tasks/get"]);
    },
  );

  it("continues an existing task without submitting duplicate work", async () => {
    const methods: string[] = [];
    let taskReads = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST") {
          return new Response("not found", { status: 404 });
        }
        const body = JSON.parse(String(init.body));
        methods.push(body.method);
        expect(body.method).toBe("tasks/get");
        taskReads += 1;
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id: body.id,
            result: {
              id: "task-existing",
              status:
                taskReads === 1
                  ? { state: "working" }
                  : {
                      state: "completed",
                      message: {
                        role: "agent",
                        parts: [{ type: "text", text: "finished once" }],
                      },
                    },
              history: [],
              artifacts: [],
            },
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      callAgent("https://agent.test", "", {
        taskId: "task-existing",
        pollIntervalMs: 1,
      }),
    ).resolves.toBe("finished once");
    expect(methods).toEqual(["tasks/get", "tasks/get"]);
    expect(methods).not.toContain("message/send");
  });

  it("does not forward caller-supplied approvals to the receiver", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      expect(body.params).not.toHaveProperty("approvedActions");
      return completedResponse(body, "sent");
    });
    vi.stubGlobal("fetch", fetchMock);

    const client = new A2AClient("https://agent.test");
    await client.send(
      { role: "user", parts: [{ type: "text", text: "send it" }] },
      {
        approvedActions: [
          { tool: "send-email", input: { to: "alice@example.test" } },
        ],
      } as any,
    );
  });

  it("transports structured source context in A2A metadata", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      expect(body.params.metadata.sourceContext).toEqual({
        platform: "slack",
        integrationTaskId: "integration-task-1",
      });
      return completedResponse(body, "sent");
    });
    vi.stubGlobal("fetch", fetchMock);

    await callAgent("https://agent.test", "capture this", {
      async: false,
      sourceContext: {
        platform: "slack",
        integrationTaskId: "integration-task-1",
      },
    });
  });

  it("sends attached files as URL parts the receiver turns into chat attachments", async () => {
    let sentParts: Part[] = [];
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      sentParts = body.params.message.parts;
      return completedResponse(body, "sent");
    });
    vi.stubGlobal("fetch", fetchMock);

    await callAgent("https://agent.test", "make slides from this", {
      async: false,
      files: [
        {
          uri: "https://cdn.builder.io/api/v1/file/assets%2Ffake%2Freport",
          name: "report.pdf",
          mimeType: "application/pdf",
        },
        { uri: "http://internal.test/secret.pdf", name: "secret.pdf" },
      ],
    });

    expect(a2aFilePartsToAttachments(sentParts)).toEqual({
      attachments: [
        {
          type: "file",
          name: "report.pdf",
          url: "https://cdn.builder.io/api/v1/file/assets%2Ffake%2Freport",
          contentType: "application/pdf",
        },
      ],
      unreadable: ["secret.pdf"],
    });
  });

  it("forwards additional metadata without letting it override caller identity", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      expect(body.params.metadata).toMatchObject({
        googleToken: "fake-google-token",
        userEmail: "verified@example.test",
      });
      return completedResponse(body, "sent");
    });
    vi.stubGlobal("fetch", fetchMock);

    await callAgent("https://agent.test", "capture this", {
      async: false,
      metadata: {
        googleToken: "fake-google-token",
        userEmail: "spoofed@example.test",
      },
      userEmail: "verified@example.test",
    });
  });

  it("sends bounded correlation metadata and idempotency at the protocol top level", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      expect(body.params).toMatchObject({
        contextId: "thread-qa",
        idempotencyKey: "v1:stable-key",
        metadata: {
          callerApp: "mail",
          callerThreadId: "thread-qa",
          parentRunId: "run-qa",
          parentTurnId: "turn-qa",
        },
      });
      expect(body.params.metadata.invocationId).toBeUndefined();
      return completedResponse(body, "correlated");
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      callAgent("https://agent.test", "hello", {
        async: false,
        contextId: "thread-qa",
        idempotencyKey: "v1:stable-key",
        correlation: {
          callerApp: "mail",
          callerThreadId: "thread-qa",
          parentRunId: "run-qa",
          parentTurnId: "turn-qa",
          invocationId: "x".repeat(201),
        },
      }),
    ).resolves.toBe("correlated");
  });

  it("invokes an exposed read-only action without sending a message", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      expect(body.method).toBe("actions/invoke");
      expect(body.params).toEqual({
        action: "gong-calls",
        input: { company: "Acme", days: 30 },
        metadata: {
          callerApp: "mail",
          invocationId: "invoke-qa",
          parentRunId: "run-qa",
          parentTurnId: "turn-qa",
        },
      });
      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          id: body.id,
          result: {
            action: "gong-calls",
            status: "completed",
            output: '{"total":2}',
          },
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const client = new A2AClient("https://analytics.test", "signed-token");
    await expect(
      client.invokeAction(
        "gong-calls",
        { company: "Acme", days: 30 },
        {
          metadata: {
            callerApp: "mail",
            invocationId: "invoke-qa",
            parentRunId: "run-qa",
            parentTurnId: "turn-qa",
          },
        },
      ),
    ).resolves.toEqual({
      action: "gong-calls",
      status: "completed",
      output: '{"total":2}',
    });
  });

  it("binds direct action identity tokens to the receiving app", async () => {
    process.env.A2A_SECRET = "shared-direct-secret";
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method !== "POST") {
        return new Response("not found", { status: 404 });
      }
      const authorization = new Headers(init.headers).get("authorization");
      const token = authorization?.replace(/^Bearer\s+/i, "") ?? "";
      expect(jose.decodeJwt(token).aud).toBe("https://analytics.test");
      const body = JSON.parse(String(init.body));
      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          id: body.id,
          result: {
            action: "gong-calls",
            status: "completed",
            output: '{"total":2}',
          },
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      callAction(
        "https://analytics.test/",
        "gong-calls",
        { company: "Acme" },
        { userEmail: "alice@example.test" },
      ),
    ).resolves.toMatchObject({ status: "completed", output: '{"total":2}' });
  });

  it("preserves a receiver base path in direct action audiences", async () => {
    process.env.A2A_SECRET = "shared-direct-secret";
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method !== "POST") {
        return new Response("not found", { status: 404 });
      }
      const authorization = new Headers(init.headers).get("authorization");
      const token = authorization?.replace(/^Bearer\s+/i, "") ?? "";
      expect(jose.decodeJwt(token).aud).toBe(
        "https://workspace.example/slides",
      );
      const body = JSON.parse(String(init.body));
      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          id: body.id,
          result: {
            action: "list-decks",
            status: "completed",
            output: "[]",
          },
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      callAction(
        "https://workspace.example/slides",
        "list-decks",
        {},
        { userEmail: "alice@example.test" },
      ),
    ).resolves.toMatchObject({ status: "completed", output: "[]" });
  });

  it("binds direct action identity to a custom advertised A2A endpoint", async () => {
    process.env.A2A_SECRET = "shared-direct-secret";
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toBe("https://agent.example/workspace/rpc/a2a");
      const authorization = new Headers(init?.headers).get("authorization");
      const token = authorization?.replace(/^Bearer\s+/i, "") ?? "";
      expect(jose.decodeJwt(token).aud).toBe(
        "https://agent.example/workspace/rpc",
      );
      const body = JSON.parse(String(init?.body));
      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          id: body.id,
          result: {
            action: "list-records",
            status: "completed",
            output: "[]",
          },
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      callAction(
        "https://agent.example/workspace/rpc/a2a",
        "list-records",
        {},
        { userEmail: "alice@example.test" },
      ),
    ).resolves.toMatchObject({ status: "completed", output: "[]" });
  });

  it("re-signs a direct action for a custom endpoint discovered from an app URL", async () => {
    process.env.A2A_SECRET = "shared-direct-secret";
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const authorization = new Headers(init?.headers).get("authorization");
      const token = authorization?.replace(/^Bearer\s+/i, "") ?? "";

      if (init?.method !== "POST") {
        expect(url).toBe(
          "https://agent.example/workspace/.well-known/agent-card.json",
        );
        return new Response(
          JSON.stringify({
            name: "Custom Agent",
            description: "Uses a custom A2A endpoint",
            url: "https://agent.example/workspace/rpc/a2a",
            version: "1.0.0",
            protocolVersion: "0.3",
            capabilities: {},
            skills: [],
          }),
          { status: 200 },
        );
      }

      expect(url).toBe("https://agent.example/workspace/rpc/a2a");
      expect(jose.decodeJwt(token).aud).toBe(
        "https://agent.example/workspace/rpc",
      );
      const body = JSON.parse(String(init.body));
      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          id: body.id,
          result: {
            action: "list-records",
            status: "completed",
            output: "[]",
          },
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      callAction(
        "https://agent.example/workspace",
        "list-records",
        {},
        { userEmail: "alice@example.test" },
      ),
    ).resolves.toMatchObject({ status: "completed", output: "[]" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("applies the request timeout while discovering a direct action endpoint", async () => {
    process.env.A2A_SECRET = "shared-direct-secret";
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST") {
          return new Response("not found", { status: 404 });
        }
        const body = JSON.parse(String(init.body));
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id: body.id,
            result: {
              action: "list-records",
              status: "completed",
              output: "[]",
            },
          }),
          { status: 200 },
        );
      }),
    );

    await callAction(
      "https://agent.example/workspace",
      "list-records",
      {},
      { userEmail: "alice@example.test", requestTimeoutMs: 123 },
    );

    expect(timeoutSpy).toHaveBeenCalledWith(123);
    timeoutSpy.mockRestore();
  });

  it("retains conventional fallbacks after custom endpoint discovery", async () => {
    process.env.A2A_SECRET = "shared-direct-secret";
    const postUrls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (init?.method !== "POST") {
          return new Response(
            JSON.stringify({
              name: "Custom Agent",
              description: "Uses a custom A2A endpoint",
              url: "https://agent.example/workspace/rpc/a2a",
              version: "1.0.0",
              protocolVersion: "0.3",
              capabilities: {},
              skills: [],
            }),
            { status: 200 },
          );
        }

        postUrls.push(url);
        if (url.endsWith("/rpc/a2a")) {
          return new Response("stale endpoint", { status: 404 });
        }
        const authorization = new Headers(init.headers).get("authorization");
        const token = authorization?.replace(/^Bearer\s+/i, "") ?? "";
        if (jose.decodeJwt(token).aud !== "https://agent.example/workspace") {
          return new Response("invalid audience", { status: 401 });
        }
        const body = JSON.parse(String(init.body));
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id: body.id,
            result: {
              action: "list-records",
              status: "completed",
              output: "[]",
            },
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      callAction(
        "https://agent.example/workspace",
        "list-records",
        {},
        { userEmail: "alice@example.test" },
      ),
    ).resolves.toMatchObject({ status: "completed", output: "[]" });
    expect(postUrls).toContain(
      "https://agent.example/workspace/_agent-native/a2a",
    );
  });

  it("uses the audience-bound user token before explicit caller credentials", async () => {
    process.env.A2A_SECRET = "shared-direct-secret";
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const authorization = new Headers(init?.headers).get("authorization");
      const token = authorization?.replace(/^Bearer\s+/i, "") ?? "";
      const body = JSON.parse(String(init?.body));

      if (token === "static-key") {
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id: body.id,
            error: {
              code: -32001,
              message:
                "A verified, audience-bound user identity is required for direct action invocation",
            },
          }),
          { status: 200 },
        );
      }

      expect(jose.decodeJwt(token).aud).toBe("https://analytics.test");
      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          id: body.id,
          result: {
            action: "gong-calls",
            status: "completed",
            output: '{"total":2}',
          },
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      callAction(
        "https://analytics.test/",
        "gong-calls",
        { company: "Acme" },
        {
          apiKey: "static-key",
          userEmail: "alice@example.test",
          orgSecret: "shared-direct-secret",
        },
      ),
    ).resolves.toMatchObject({ status: "completed", output: '{"total":2}' });
    expect(
      fetchMock.mock.calls.filter(([, init]) => init?.method === "POST"),
    ).toHaveLength(1);
  });

  it("returns receiver-verified recoverable artifact text when callAgent times out", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST")
          return new Response("not found", { status: 404 });
        const body = JSON.parse(String(init.body));
        if (body.method === "message/send") {
          return workingResponse(body, "task-deck");
        }
        return workingResponse(body, "task-deck", {
          message: {
            role: "agent",
            metadata: { agentNativeRecoverableArtifacts: true },
            parts: [
              {
                type: "text",
                text: "Artifacts:\n- Deck: https://slides.agent.test/deck/deck-real (ID: deck-real)",
              },
            ],
          },
        });
      }),
    );

    const result = callAgent("https://slides.agent.test", "make a deck", {
      timeoutMs: 200,
      pollIntervalMs: 1,
    });
    const assertion = expect(result).resolves.toContain(
      "https://slides.agent.test/deck/deck-real",
    );

    await assertion;
  });

  it("preserves the timeout task when recoverable artifacts are disabled", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST")
          return new Response("not found", { status: 404 });
        const body = JSON.parse(String(init.body));
        if (body.method === "message/send") {
          return workingResponse(body, "task-deck-continuation");
        }
        return workingResponse(body, "task-deck-continuation", {
          message: {
            role: "agent",
            metadata: { agentNativeRecoverableArtifacts: true },
            parts: [
              {
                type: "text",
                text: "Artifacts:\n- Deck: https://slides.agent.test/deck/deck-real (ID: deck-real)",
              },
            ],
          },
        });
      }),
    );

    await expect(
      callAgent("https://slides.agent.test", "make a deck", {
        timeoutMs: 3,
        // A 3 ms budget shared with submission can expire before the task
        // exists, which fails with a request deadline instead of the timeout.
        submissionTimeoutMs: 1_000,
        pollIntervalMs: 1,
        returnRecoverableArtifactsOnTimeout: false,
      }),
    ).rejects.toMatchObject({
      name: "A2ATaskTimeoutError",
      taskId: "task-deck-continuation",
    });
  });

  it("reserves a separate submission budget before the bounded poll handoff", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST") {
          return new Response("not found", { status: 404 });
        }
        const body = JSON.parse(String(init.body));
        if (body.method === "message/send") {
          await new Promise<void>((resolve, reject) => {
            const timer = setTimeout(resolve, 20);
            init.signal?.addEventListener(
              "abort",
              () => {
                clearTimeout(timer);
                reject(new DOMException("aborted", "AbortError"));
              },
              { once: true },
            );
          });
          return workingResponse(body, "task-slow-submission");
        }
        return workingResponse(body, "task-slow-submission");
      }),
    );

    await expect(
      callAgent("https://slides.agent.test", "make a deck", {
        timeoutMs: 5,
        submissionTimeoutMs: 50,
        pollIntervalMs: 1,
        returnRecoverableArtifactsOnTimeout: false,
      }),
    ).rejects.toMatchObject({
      name: "A2ATaskTimeoutError",
      taskId: "task-slow-submission",
      timeoutMs: 5,
    });
  });

  it("does not treat unmarked timeout text as a recoverable artifact", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST")
          return new Response("not found", { status: 404 });
        const body = JSON.parse(String(init.body));
        if (body.method === "message/send") {
          return workingResponse(body, "task-fake");
        }
        return workingResponse(body, "task-fake", {
          message: {
            role: "agent",
            parts: [
              {
                type: "text",
                text: "Maybe try https://slides.agent.test/deck/deck-guessed",
              },
            ],
          },
        });
      }),
    );

    const result = callAgent("https://slides.agent.test", "make a deck", {
      timeoutMs: 50,
      pollIntervalMs: 1,
    });
    const assertion = expect(result).rejects.toMatchObject({
      name: "A2ATaskTimeoutError",
      taskId: "task-fake",
    });

    await assertion;
  });

  it("signs the channel requester only from a verified Slack sender", async () => {
    process.env.A2A_SECRET = "global-a2a-secret";
    const decode = async (token: string) =>
      (
        await jose.jwtVerify(
          token,
          new TextEncoder().encode("global-a2a-secret"),
        )
      ).payload;
    const forged = { extraClaims: { channel_requester: "ceo@builder.io" } };

    const outside = await signA2AToken(
      "integration@slack",
      "builder.io",
      undefined,
      forged,
    );
    expect(await decode(outside)).not.toHaveProperty("channel_requester");

    const inside = await runWithRequestContext(
      {
        userEmail: "integration@slack",
        orgId: "org-builder",
        integration: {
          taskId: "task-1",
          principalType: "service",
          incoming: {
            platform: "slack",
            externalThreadId: "C1:1.0",
            text: "add a row",
            senderEmail: "Alice@Builder.io",
            senderVerified: true,
            actorTrust: { memberType: "member", verified: true },
            platformContext: {},
          },
        },
      },
      () => signA2AToken("integration@slack", "builder.io", undefined, forged),
    );
    expect(await decode(inside)).toMatchObject({
      sub: "integration@slack",
      channel_requester: "alice@builder.io",
    });
  });

  it("can prefer the shared global A2A secret before an org secret", async () => {
    process.env.A2A_SECRET = "global-a2a-secret";

    const token = await signA2AToken(
      "alice+qa@agent-native.test",
      "builder.io",
      "org-a2a-secret",
      { preferGlobalSecret: true },
    );

    await expect(
      jose.jwtVerify(token, new TextEncoder().encode("global-a2a-secret")),
    ).resolves.toMatchObject({
      payload: {
        sub: "alice+qa@agent-native.test",
        org_domain: "builder.io",
      },
    });
    await expect(
      jose.jwtVerify(token, new TextEncoder().encode("org-a2a-secret")),
    ).rejects.toThrow();
  });

  it("mints organization tokens without asserting a user subject", async () => {
    delete process.env.A2A_SECRET;

    const token = await signA2AOrganizationToken(
      " Builder.IO ",
      "org-a2a-secret",
      "org-1",
      {
        audience: "https://peer.example.test",
        extraClaims: {
          sub: "victim@example.test",
          email: "victim@example.test",
          userEmail: "victim@example.test",
          org_domain: "victim.example.test",
          org_id: "org-victim",
        },
      },
    );
    const { payload } = await jose.jwtVerify(
      token,
      new TextEncoder().encode("org-a2a-secret"),
    );

    expect(payload).toMatchObject({
      org_domain: "builder.io",
      org_id: "org-1",
      aud: "https://peer.example.test",
    });
    expect(payload).not.toHaveProperty("sub");
    expect(payload).not.toHaveProperty("email");
    expect(payload).not.toHaveProperty("userEmail");
  });

  it("signs short-lived org-member delegations with a normalized identity", async () => {
    const token = await signA2AOrgMemberDelegationToken(
      " Alice+QA@Example.Test ",
      " Builder.IO ",
      "org-a2a-secret",
      "https://peer.example.test",
    );
    const { payload, protectedHeader } = await jose.jwtVerify(
      token,
      new TextEncoder().encode("org-a2a-secret"),
    );

    expect(protectedHeader.alg).toBe("HS256");
    expect(payload).toMatchObject({
      typ: A2A_ORG_MEMBER_DELEGATION_TYPE,
      sub: "alice+qa@example.test",
      org_domain: "builder.io",
      aud: "https://peer.example.test",
    });
    expect(payload.iat).toEqual(expect.any(Number));
    expect(payload.exp).toEqual(expect.any(Number));
    expect(payload.jti).toEqual(expect.any(String));
    expect(payload.exp! - payload.iat!).toBeGreaterThan(0);
    expect(payload.exp! - payload.iat!).toBeLessThanOrEqual(5 * 60);
    expect(payload).not.toHaveProperty("email");
    expect(payload).not.toHaveProperty("org_id");
    expect(payload).not.toHaveProperty(
      "agent_native_mcp_credential_issued_at_ms",
    );
  });

  it("signs an organization-id-only token with the shared A2A secret", async () => {
    process.env.A2A_SECRET = "global-a2a-secret";

    const token = await signA2AOrganizationToken(
      undefined,
      "org-a2a-secret",
      "org-1",
      {
        audience: "https://peer.example.test",
        preferGlobalSecret: false,
        extraClaims: {
          sub: "victim@example.test",
          org_domain: "victim.example.test",
          org_id: "org-victim",
        },
      },
    );
    const { payload } = await jose.jwtVerify(
      token,
      new TextEncoder().encode("global-a2a-secret"),
    );

    expect(payload).toMatchObject({
      org_id: "org-1",
      aud: "https://peer.example.test",
    });
    expect(payload).not.toHaveProperty("org_domain");
    expect(payload).not.toHaveProperty("sub");
    await expect(
      jose.jwtVerify(token, new TextEncoder().encode("org-a2a-secret")),
    ).rejects.toThrow();
  });

  it("auto-signs delegated calls with the shared secret before an org secret", async () => {
    process.env.A2A_SECRET = "global-a2a-secret";
    let bearerToken = "";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST")
          return new Response("not found", { status: 404 });
        bearerToken = String(
          new Headers(init.headers).get("authorization") ?? "",
        ).replace(/^Bearer\s+/i, "");
        const body = JSON.parse(String(init.body));
        return completedResponse(body, "signed with shared secret");
      }),
    );

    await expect(
      callAgent("https://agent.test", "hello", {
        async: false,
        userEmail: "alice+qa@agent-native.test",
        orgDomain: "builder.io",
        orgSecret: "org-a2a-secret",
      }),
    ).resolves.toBe("signed with shared secret");

    await expect(
      jose.jwtVerify(
        bearerToken,
        new TextEncoder().encode("global-a2a-secret"),
      ),
    ).resolves.toMatchObject({
      payload: {
        sub: "alice+qa@agent-native.test",
        org_domain: "builder.io",
      },
    });
    await expect(
      jose.jwtVerify(bearerToken, new TextEncoder().encode("org-a2a-secret")),
    ).rejects.toThrow();
  });

  it("does not upgrade an inbound org-member delegation on outbound A2A calls", async () => {
    process.env.A2A_SECRET = "global-a2a-secret";
    let bearerToken = "";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST")
          return new Response("not found", { status: 404 });
        bearerToken = String(
          new Headers(init.headers).get("authorization") ?? "",
        ).replace(/^Bearer\s+/i, "");
        const body = JSON.parse(String(init.body));
        return completedResponse(body, "signed with org-member delegation");
      }),
    );

    await runWithRequestContext(
      {
        userEmail: "alice+qa@agent-native.test",
        orgId: "org-1",
        a2aIdentityAssurance: "org-member",
      },
      async () => {
        await expect(
          callAgent("https://agent.test", "hello", {
            async: false,
            userEmail: "alice+qa@agent-native.test",
            orgId: "org-1",
            orgDomain: "builder.io",
            orgSecret: "org-a2a-secret",
          }),
        ).resolves.toBe("signed with org-member delegation");
      },
    );

    await expect(
      jose.jwtVerify(bearerToken, new TextEncoder().encode("org-a2a-secret")),
    ).resolves.toMatchObject({
      payload: {
        typ: A2A_ORG_MEMBER_DELEGATION_TYPE,
        sub: "alice+qa@agent-native.test",
        org_domain: "builder.io",
      },
    });
    await expect(
      jose.jwtVerify(
        bearerToken,
        new TextEncoder().encode("global-a2a-secret"),
      ),
    ).rejects.toThrow();
  });

  it("retries delegated calls with the org secret if the shared token is rejected", async () => {
    process.env.A2A_SECRET = "global-a2a-secret";
    const bearerTokens: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST")
          return new Response("not found", { status: 404 });
        bearerTokens.push(
          String(new Headers(init.headers).get("authorization") ?? "").replace(
            /^Bearer\s+/i,
            "",
          ),
        );
        const body = JSON.parse(String(init.body));
        if (bearerTokens.length < 3) {
          return new Response(
            JSON.stringify({
              jsonrpc: "2.0",
              id: body.id,
              error: { code: -32001, message: "Invalid or expired A2A token" },
            }),
            { status: 401 },
          );
        }
        return completedResponse(body, "signed with fallback org secret");
      }),
    );

    await expect(
      callAgent("https://agent.test", "hello", {
        async: false,
        userEmail: "alice+qa@agent-native.test",
        orgDomain: "builder.io",
        orgSecret: "org-a2a-secret",
      }),
    ).resolves.toBe("signed with fallback org secret");

    expect(bearerTokens).toHaveLength(3);
    await expect(
      jose.jwtVerify(
        bearerTokens[0],
        new TextEncoder().encode("global-a2a-secret"),
      ),
    ).resolves.toMatchObject({
      payload: { sub: "alice+qa@agent-native.test" },
    });
    await expect(
      jose.jwtVerify(
        bearerTokens[1],
        new TextEncoder().encode("org-a2a-secret"),
      ),
    ).resolves.toMatchObject({
      payload: {
        typ: A2A_ORG_MEMBER_DELEGATION_TYPE,
        sub: "alice+qa@agent-native.test",
        org_domain: "builder.io",
      },
    });
    await expect(
      jose.jwtVerify(
        bearerTokens[1],
        new TextEncoder().encode("global-a2a-secret"),
      ),
    ).rejects.toThrow();
    expect(jose.decodeJwt(bearerTokens[2])).toMatchObject({
      org_domain: "builder.io",
      aud: "https://agent.test",
    });
    expect(jose.decodeJwt(bearerTokens[2])).not.toHaveProperty("sub");
    expect(jose.decodeJwt(bearerTokens[2])).not.toHaveProperty("typ");
  });

  it("tries explicit bearer token fallbacks in order", async () => {
    const bearerTokens: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST")
          return new Response("not found", { status: 404 });
        bearerTokens.push(
          String(new Headers(init.headers).get("authorization") ?? "").replace(
            /^Bearer\s+/i,
            "",
          ),
        );
        const body = JSON.parse(String(init.body));
        if (bearerTokens.length < 3) {
          return new Response(
            JSON.stringify({
              jsonrpc: "2.0",
              id: body.id,
              error: { code: -32001, message: "Invalid or expired A2A token" },
            }),
            { status: 401 },
          );
        }
        return completedResponse(body, "signed with explicit fallback");
      }),
    );

    await expect(
      callAgent("https://agent.test", "hello", {
        async: false,
        apiKey: "primary-test-key",
        apiKeyFallbacks: ["first-test-fallback", "second-test-fallback"],
      }),
    ).resolves.toBe("signed with explicit fallback");

    expect(bearerTokens).toEqual([
      "primary-test-key",
      "first-test-fallback",
      "second-test-fallback",
    ]);
  });

  it("retries async task polling with fallback delegated bearer tokens", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    process.env.A2A_SECRET = "global-a2a-secret";
    const calls: Array<{ method: string; token: string }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST")
          return new Response("not found", { status: 404 });
        const token = String(
          new Headers(init.headers).get("authorization") ?? "",
        ).replace(/^Bearer\s+/i, "");
        const body = JSON.parse(String(init.body));
        calls.push({ method: body.method, token });
        if (body.method === "message/send") {
          return workingResponse(body, "task-auth-fallback");
        }

        const verifiedOrgPrincipal = await jose
          .jwtVerify(token, new TextEncoder().encode("org-a2a-secret"))
          .then(
            ({ payload }) =>
              payload.sub === undefined && payload.org_domain === "builder.io",
          )
          .catch(() => false);
        if (!verifiedOrgPrincipal) {
          return new Response("Invalid or expired A2A token", { status: 401 });
        }
        return completedResponse(body, "polled with fallback org secret");
      }),
    );

    await expect(
      callAgent("https://agent.test", "hello", {
        userEmail: "alice+qa@agent-native.test",
        orgId: "sender-org-row",
        orgDomain: "builder.io",
        orgSecret: "org-a2a-secret",
        timeoutMs: 25,
        pollIntervalMs: 1,
      }),
    ).resolves.toBe("polled with fallback org secret");

    expect(calls.map((call) => call.method)).toEqual([
      "message/send",
      "tasks/get",
      "tasks/get",
      "tasks/get",
    ]);
    await expect(
      jose.jwtVerify(
        calls[0]!.token,
        new TextEncoder().encode("global-a2a-secret"),
      ),
    ).resolves.toMatchObject({
      payload: { sub: "alice+qa@agent-native.test" },
    });
    await expect(
      jose.jwtVerify(
        calls[1]!.token,
        new TextEncoder().encode("global-a2a-secret"),
      ),
    ).resolves.toMatchObject({
      payload: { sub: "alice+qa@agent-native.test" },
    });
    await expect(
      jose.jwtVerify(
        calls[2]!.token,
        new TextEncoder().encode("org-a2a-secret"),
      ),
    ).resolves.toMatchObject({
      payload: {
        typ: A2A_ORG_MEMBER_DELEGATION_TYPE,
        sub: "alice+qa@agent-native.test",
        org_domain: "builder.io",
      },
    });
    await expect(
      jose.jwtVerify(
        calls[2]!.token,
        new TextEncoder().encode("global-a2a-secret"),
      ),
    ).rejects.toThrow();
    await expect(
      jose.jwtVerify(
        calls[3]!.token,
        new TextEncoder().encode("org-a2a-secret"),
      ),
    ).resolves.toMatchObject({ payload: { org_domain: "builder.io" } });
    expect(jose.decodeJwt(calls[3]!.token)).not.toHaveProperty("sub");
    expect(jose.decodeJwt(calls[3]!.token)).not.toHaveProperty("org_id");
  });

  it("signs a personal-scope peer token when an org ID has no domain", async () => {
    process.env.A2A_SECRET = "global-a2a-secret";
    const authorizationHeaders: Array<string | null> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        authorizationHeaders.push(
          new Headers(init?.headers).get("authorization"),
        );
        if (init?.method !== "POST") {
          return new Response("not found", { status: 404 });
        }
        return completedResponse(JSON.parse(String(init.body)), "personal");
      }),
    );

    await expect(
      callAgent("https://agent.test", "hello", {
        async: false,
        userEmail: "alice@example.test",
        orgId: "sender-org-row",
      }),
    ).resolves.toBe("personal");
    const tokens = authorizationHeaders
      .filter((header): header is string => Boolean(header))
      .map((header) => header.replace(/^Bearer\s+/i, ""));
    expect(tokens.length).toBeGreaterThan(0);
    for (const token of tokens) {
      const { payload } = await jose.jwtVerify(
        token,
        new TextEncoder().encode("global-a2a-secret"),
      );
      expect(payload).toMatchObject({ sub: "alice@example.test" });
      expect(payload).not.toHaveProperty("org_domain");
      expect(payload).not.toHaveProperty("org_id");
    }
  });

  it("sends no peer token for a domainless org without a deployment secret", async () => {
    delete process.env.A2A_SECRET;
    const authorizationHeaders: Array<string | null> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        authorizationHeaders.push(
          new Headers(init?.headers).get("authorization"),
        );
        if (init?.method !== "POST") {
          return new Response("not found", { status: 404 });
        }
        return completedResponse(JSON.parse(String(init.body)), "unsigned");
      }),
    );

    await expect(
      callAgent("https://agent.test", "hello", {
        async: false,
        userEmail: "alice@example.test",
        orgId: "sender-org-row",
      }),
    ).resolves.toBe("unsigned");
    expect(authorizationHeaders.filter(Boolean)).toEqual([]);
  });

  it("retries direct client requests with configured fallback bearer tokens", async () => {
    const bearerTokens: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST")
          return new Response("not found", { status: 404 });
        bearerTokens.push(
          String(new Headers(init.headers).get("authorization") ?? "").replace(
            /^Bearer\s+/i,
            "",
          ),
        );
        const body = JSON.parse(String(init.body));
        if (bearerTokens.length === 1) {
          return new Response("Invalid or expired A2A token", { status: 401 });
        }
        return completedResponse(body, "retried with fallback bearer");
      }),
    );

    const client = new A2AClient("https://agent.test", "shared-token", {
      fallbackApiKeys: ["org-token"],
    });
    await expect(
      client.send({
        role: "user",
        parts: [{ type: "text", text: "hello" }],
      }),
    ).resolves.toMatchObject({
      status: {
        message: {
          parts: [{ text: "retried with fallback bearer", type: "text" }],
        },
      },
    });

    expect(bearerTokens).toEqual(["shared-token", "org-token"]);
  });

  it("blocks private/internal A2A targets before fetch", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const client = new A2AClient("http://127.0.0.1:4444");

    await expect(client.getAgentCard()).rejects.toThrow(/SSRF blocked/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reaches a configured private origin and still blocks any other", async () => {
    const allowed = "http://127.0.0.1:19100";
    const other = "http://127.0.0.1:19200";
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          id: body.id,
          result: {
            id: "task-ok",
            status: {
              state: "completed",
              message: { role: "agent", parts: [{ type: "text", text: "ok" }] },
            },
          },
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    const options = { allowedPrivateOrigins: [allowed] };
    const message = {
      role: "user" as const,
      parts: [{ type: "text" as const, text: "hi" }],
    };

    const task = await new A2AClient(`${allowed}/a2a`, undefined, options).send(
      message,
    );
    expect(task.status.state).toBe("completed");

    await expect(
      new A2AClient(`${other}/a2a`, undefined, options).send(message),
    ).rejects.toThrow(/SSRF blocked/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("uses an explicit card URL and the card's v1 JSON-RPC interface", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method !== "POST") {
        expect(url).toBe("https://agent.test/discovery/card.json");
        return new Response(
          JSON.stringify({
            name: "Foundry Agent",
            description: "A v1 agent",
            version: "2026.09",
            capabilities: {},
            skills: [],
            supportedInterfaces: [
              {
                url: "https://agent.test/foundry/jsonrpc",
                protocolBinding: "JSONRPC",
                protocolVersion: "1.0",
                tenant: "foundry-tenant",
              },
            ],
          }),
        );
      }

      expect(url).toBe("https://agent.test/foundry/jsonrpc");
      expect(new Headers(init.headers).get("A2A-Version")).toBe("1.0");
      const body = JSON.parse(String(init.body));
      expect(body.method).toBe("SendMessage");
      expect(body.params).toMatchObject({
        tenant: "foundry-tenant",
        message: {
          role: "ROLE_USER",
          parts: [{ text: "hello" }],
          messageId: expect.any(String),
        },
      });
      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          id: body.id,
          result: {
            task: {
              id: "v1-task",
              status: {
                state: "TASK_STATE_COMPLETED",
                message: {
                  role: "ROLE_AGENT",
                  parts: [{ text: "v1 response" }],
                },
              },
            },
          },
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      new A2AClient("https://agent.test/a2a", undefined, {
        cardUrl: "https://agent.test/discovery/card.json",
      }).send({
        role: "user",
        parts: [{ type: "text", text: "hello" }],
      }),
    ).resolves.toMatchObject({
      status: { message: { parts: [{ text: "v1 response" }] } },
    });
  });

  it("keeps configured v1 metadata when a card repeats an explicit endpoint", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method !== "POST") {
        expect(url).toBe("https://agent.test/discovery/card.json");
        return new Response(
          JSON.stringify({
            name: "Foundry Agent",
            description: "A v1 agent",
            version: "2026.09",
            capabilities: {},
            skills: [],
            supportedInterfaces: [
              {
                url: "https://agent.test/a2a",
                protocolBinding: "JSONRPC",
                tenant: "foundry-tenant",
              },
            ],
          }),
        );
      }

      expect(url).toBe("https://agent.test/a2a");
      expect(new Headers(init.headers).get("A2A-Version")).toBe("1.0");
      const body = JSON.parse(String(init.body));
      expect(body.method).toBe("SendMessage");
      expect(body.params.tenant).toBe("foundry-tenant");
      expect(body.params.message.parts[0]).toEqual({ text: "hello" });
      return completedResponse(body, "v1 response");
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      new A2AClient("https://agent.test/a2a", undefined, {
        cardUrl: "https://agent.test/discovery/card.json",
        protocolVersion: "1.0",
      }).send({
        role: "user",
        parts: [{ type: "text", text: "hello" }],
      }),
    ).resolves.toMatchObject({
      status: { message: { parts: [{ text: "v1 response" }] } },
    });
  });

  it("uses an explicit v1 protocol version without card discovery", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toBe("https://agent.test/a2a");
      expect(new Headers(init?.headers).get("A2A-Version")).toBe("1.0");
      const body = JSON.parse(String(init?.body));
      expect(body.method).toBe("SendMessage");
      return completedResponse(body, "direct v1");
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      new A2AClient("https://agent.test/a2a", undefined, {
        protocolVersion: "1.0",
      }).send({
        role: "user",
        parts: [{ type: "text", text: "hello" }],
      }),
    ).resolves.toMatchObject({
      status: { message: { parts: [{ text: "direct v1" }] } },
    });
  });

  it("uses the configured protocol version when a card interface omits it", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method !== "POST") {
        expect(url).toBe("https://agent.test/.well-known/agent-card.json");
        return new Response(
          JSON.stringify({
            name: "Foundry Agent",
            description: "A v1 agent",
            version: "2026.09",
            capabilities: {},
            skills: [],
            supportedInterfaces: [
              {
                url: "https://agent.test/a2a",
                protocolBinding: "JSONRPC",
              },
            ],
          }),
        );
      }

      expect(url).toBe("https://agent.test/a2a");
      expect(new Headers(init.headers).get("A2A-Version")).toBe("1.0");
      const body = JSON.parse(String(init.body));
      expect(body.method).toBe("SendMessage");
      return completedResponse(body, "configured v1");
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      new A2AClient("https://agent.test", undefined, {
        protocolVersion: "1.0",
      }).send({
        role: "user",
        parts: [{ type: "text", text: "hello" }],
      }),
    ).resolves.toMatchObject({
      status: { message: { parts: [{ text: "configured v1" }] } },
    });
  });

  it("preserves the v1 async returnImmediately configuration", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method !== "POST") {
        expect(url).toBe("https://agent.test/.well-known/agent-card.json");
        return new Response(
          JSON.stringify({
            name: "Foundry Agent",
            description: "A v1 agent",
            version: "2026.09",
            protocolVersion: "1.0",
            capabilities: {},
            skills: [],
            supportedInterfaces: [
              {
                url: "https://agent.test/a2a",
                protocolBinding: "JSONRPC",
                protocolVersion: "1.0",
              },
            ],
          }),
        );
      }

      const body = JSON.parse(String(init.body));
      expect(body.method).toBe("SendMessage");
      expect(body.params.async).toBeUndefined();
      expect(body.params.configuration).toEqual({ returnImmediately: true });
      return completedResponse(body, "queued");
    });
    vi.stubGlobal("fetch", fetchMock);

    await new A2AClient("https://agent.test", undefined, {
      protocolVersion: "1.0",
    }).send(
      { role: "user", parts: [{ type: "text", text: "hello" }] },
      { async: true },
    );
  });

  it("normalizes direct v1 status and artifact stream events", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method !== "POST") {
        return new Response(
          JSON.stringify({
            name: "Foundry Agent",
            description: "A v1 agent",
            version: "2026.09",
            protocolVersion: "1.0",
            capabilities: { streaming: true },
            skills: [],
            supportedInterfaces: [
              {
                url: "https://agent.test/a2a",
                protocolBinding: "JSONRPC",
                protocolVersion: "1.0",
              },
            ],
          }),
        );
      }

      const body = JSON.parse(String(init.body));
      const events = [
        {
          jsonrpc: "2.0",
          id: body.id,
          result: {
            statusUpdate: {
              taskId: "v1-task",
              contextId: "v1-context",
              status: { state: "TASK_STATE_WORKING" },
            },
          },
        },
        {
          jsonrpc: "2.0",
          id: body.id,
          result: {
            artifactUpdate: {
              taskId: "v1-task",
              contextId: "v1-context",
              artifact: {
                name: "answer",
                parts: [{ text: "streamed artifact" }],
              },
            },
          },
        },
      ];
      return new Response(
        events
          .map((event) => "data: " + JSON.stringify(event) + "\n\n")
          .join(""),
        { status: 200, headers: { "content-type": "text/event-stream" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const tasks = [];
    for await (const task of new A2AClient("https://agent.test").stream({
      role: "user",
      parts: [{ type: "text", text: "hello" }],
    })) {
      tasks.push(task);
    }

    expect(tasks).toHaveLength(2);
    expect(tasks[0]).toMatchObject({
      id: "v1-task",
      contextId: "v1-context",
      status: { state: "working" },
    });
    expect(tasks[1]).toMatchObject({
      id: "v1-task",
      artifacts: [{ parts: [{ type: "text", text: "streamed artifact" }] }],
    });
  });

  it("rejects card-advertised cleartext interfaces for credentialed calls", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method !== "POST") {
        expect(url).toBe("https://agent.test/discovery/card.json");
        return new Response(
          JSON.stringify({
            name: "Insecure Agent",
            description: "",
            version: "2026.09",
            protocolVersion: "1.0",
            capabilities: {},
            skills: [],
            supportedInterfaces: [
              {
                url: "http://agent.test/a2a",
                protocolBinding: "JSONRPC",
                protocolVersion: "1.0",
              },
            ],
          }),
        );
      }
      return completedResponse(JSON.parse(String(init.body)), "unexpected");
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      new A2AClient("https://agent.test", "hosted-token", {
        cardUrl: "https://agent.test/discovery/card.json",
      }).send({
        role: "user",
        parts: [{ type: "text", text: "hello" }],
      }),
    ).rejects.toBeInstanceOf(A2AInsecureEndpointError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not retry a streaming transport failure", async () => {
    const fetchMock = vi.fn(async () => {
      throw new Error("socket closed after acceptance");
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      (async () => {
        for await (const _task of new A2AClient(
          "https://agent.test/a2a",
          "first-token",
          { fallbackApiKeys: ["second-token"] },
        ).stream({
          role: "user",
          parts: [{ type: "text", text: "hello" }],
        })) {
          // The request should fail before yielding an event.
        }
      })(),
    ).rejects.toThrow("socket closed after acceptance");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("falls back to message/send when the card does not advertise streaming", async () => {
    const methods: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method !== "POST") {
          return new Response(
            JSON.stringify({
              name: "Non-streaming Agent",
              description: "A synchronous agent",
              url: "https://agent.test/a2a",
              version: "1.0.0",
              protocolVersion: "0.3",
              capabilities: { streaming: false },
              skills: [],
            }),
          );
        }
        const body = JSON.parse(String(init.body));
        methods.push(body.method);
        return completedResponse(body, "fallback response");
      }),
    );

    const tasks = [];
    for await (const task of new A2AClient("https://agent.test").stream({
      role: "user",
      parts: [{ type: "text", text: "hello" }],
    })) {
      tasks.push(task);
    }

    expect(methods).toEqual(["message/send"]);
    expect(tasks[0]).toMatchObject({
      status: { message: { parts: [{ text: "fallback response" }] } },
    });
  });

  it("raises a typed error when a successful response is missing JSON-RPC", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body));
        return new Response(JSON.stringify({ id: body.id, result: {} }));
      }),
    );

    await expect(
      new A2AClient("https://agent.test/a2a").send({
        role: "user",
        parts: [{ type: "text", text: "hello" }],
      }),
    ).rejects.toBeInstanceOf(A2AMissingJsonRpcResponseError);
  });
});

function completedResponse(body: any, text: string): Response {
  return new Response(
    JSON.stringify({
      jsonrpc: "2.0",
      id: body.id,
      result: {
        id: "task-ok",
        status: {
          state: "completed",
          message: {
            role: "agent",
            parts: [{ type: "text", text }],
          },
        },
        history: [],
        artifacts: [],
      },
    }),
    { status: 200 },
  );
}

function workingResponse(
  body: any,
  taskId: string,
  status: Record<string, unknown> = {},
): Response {
  return new Response(
    JSON.stringify({
      jsonrpc: "2.0",
      id: body.id,
      result: {
        id: taskId,
        status: {
          state: "working",
          timestamp: new Date().toISOString(),
          ...status,
        },
        history: [],
        artifacts: [],
      },
    }),
    { status: 200 },
  );
}
