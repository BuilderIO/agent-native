import { createApp } from "h3";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { defineAction } from "../action.js";
import type { ActionEntry } from "../agent/production-agent.js";
import batchAction from "./get-actions-batch.js";
import { getRequestContext } from "./request-context.js";

const { browserSession } = vi.hoisted(() => ({ browserSession: vi.fn() }));
vi.mock("./auth.js", async (original) => ({
  ...(await original<typeof import("./auth.js")>()),
  getBrowserCookieSession: browserSession,
}));
vi.mock("../org/context.js", async (original) => ({
  ...(await original<typeof import("../org/context.js")>()),
  resolveOrgIdForEmail: async () => "org-1",
  resolveOrgScopeForEmail: async () => ({ status: "resolved", orgId: "org-1" }),
}));
vi.mock("./framework-request-handler.js", () => ({
  getH3App: (app: unknown) => app,
}));
vi.mock("./ui-action-capability.js", () => ({
  hasUiActionCapability: () => true,
}));
vi.mock("./action-change.js", () => ({
  actionCallIsReadOnly: () => true,
  notifyActionChange: vi.fn(),
  notifyActionChangeForResponse: async () => true,
}));

import { mountActionRoutes } from "./action-routes.js";

const actions: Record<string, ActionEntry> = {
  "loopback-probe": defineAction({
    description: "Reports the loopback context its request ran with",
    http: { method: "GET" },
    readOnly: true,
    schema: z.object({}),
    run: async () => {
      const context = getRequestContext();
      return {
        loopback: context?.isLoopbackRequest === true,
        direct: context?.isDirectLoopbackRequest === true,
        origin: context?.requestOrigin,
      };
    },
  }),
  "get-actions-batch": batchAction,
};

function loopbackRequest(
  path: string,
  extraHeaders: Record<string, string>,
  body?: unknown,
): Request {
  const method = body === undefined ? "GET" : "POST";
  const headers: Record<string, string> = {
    host: "127.0.0.1:3107",
    "x-agent-native-frontend": "1",
    ...(body === undefined ? {} : { "content-type": "application/json" }),
    ...extraHeaders,
  };
  const request = new Request(`http://127.0.0.1:3107${path}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  Object.assign(request, {
    ip: "127.0.0.1",
    runtime: {
      node: {
        req: {
          url: path,
          method,
          headers,
          socket: {
            encrypted: false,
            localAddress: "127.0.0.1",
            localPort: 3107,
            remoteAddress: "127.0.0.1",
          },
        },
      },
    },
  });
  return request;
}

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

describe("get-actions-batch loopback context through mounted action routes", () => {
  it.each([
    [
      "production",
      {},
      { loopback: true, direct: true, origin: "https://127.0.0.1:3107" },
    ],
    [
      "development",
      {},
      { loopback: true, direct: true, origin: "http://127.0.0.1:3107" },
    ],
    [
      "production",
      { "x-forwarded-proto": "https" },
      { loopback: true, direct: false, origin: "https://127.0.0.1:3107" },
    ],
  ])(
    "gives a batched read the context of the same read alone in %s with headers %j",
    async (nodeEnv, extraHeaders, expected) => {
      vi.stubEnv("NODE_ENV", nodeEnv);
      browserSession.mockResolvedValue({
        email: "qa@example.test",
        orgId: "org-1",
      });
      const app = createApp();
      mountActionRoutes(
        app as Parameters<typeof mountActionRoutes>[0],
        actions,
        { appId: "test-app" },
      );

      const alone = await app.fetch(
        loopbackRequest("/_agent-native/actions/loopback-probe", extraHeaders),
      );
      expect(alone.status).toBe(200);
      expect(await alone.json()).toEqual(expected);

      const batched = await app.fetch(
        loopbackRequest(
          "/_agent-native/actions/get-actions-batch",
          extraHeaders,
          { requests: [{ action: "loopback-probe", query: "" }] },
        ),
      );
      expect(batched.status).toBe(200);
      const { results } = await batched.json();
      expect(results).toEqual([
        expect.objectContaining({ status: 200, body: expected }),
      ]);
    },
  );
});
