import { createApp } from "h3";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { defineAction } from "../action.js";
import type { ActionEntry } from "../agent/production-agent.js";

const { browserSession } = vi.hoisted(() => ({ browserSession: vi.fn() }));
vi.mock("./auth.js", async (original) => ({
  ...(await original<typeof import("./auth.js")>()),
  getBrowserCookieSession: browserSession,
}));
vi.mock("../org/context.js", async (original) => ({
  ...(await original<typeof import("./org/context.js")>()),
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
  actionCallIsReadOnly: () => false,
  notifyActionChange: vi.fn(),
  notifyActionChangeForResponse: async () => true,
}));

import { mountActionRoutes } from "./action-routes.js";
import { getRequestLocale } from "./request-context.js";

afterEach(() => {
  vi.clearAllMocks();
});

function mountApp(actions: Record<string, ActionEntry>) {
  browserSession.mockResolvedValue({
    email: "qa@example.test",
    orgId: "org-1",
  });
  const app = createApp();
  mountActionRoutes(app as Parameters<typeof mountActionRoutes>[0], actions, {
    appId: "test-app",
  });
  return app;
}

describe("action-routes UI locale", () => {
  it("carries the UI locale header into request context and drops unsupported values", async () => {
    const app = mountApp({
      ping: defineAction({
        description: "Report the request locale",
        schema: z.object({}),
        run: async () => ({ locale: getRequestLocale() ?? null }),
      }),
    });
    const call = async (locale: string) =>
      (
        await app.fetch(
          new Request("http://localhost/_agent-native/actions/ping", {
            method: "POST",
            headers: {
              "content-type": "application/json",
              "X-Agent-Native-Frontend": "1",
              "x-user-locale": locale,
            },
            body: "{}",
          }),
        )
      ).json();

    expect(await call("de-DE")).toEqual({ locale: "de-DE" });
    expect(await call("es")).toEqual({ locale: "es-ES" });
    expect(await call("xx-YY")).toEqual({ locale: null });
  });

  it("allows the UI locale header on credentialed action preflights", async () => {
    const app = mountApp({
      ping: defineAction({
        description: "Ping",
        schema: z.object({}),
        run: async () => ({ ok: true }),
      }),
    });

    const response = await app.fetch(
      new Request("http://localhost/_agent-native/actions/ping", {
        method: "OPTIONS",
        headers: {
          origin: "tauri://localhost",
          "access-control-request-method": "POST",
          "access-control-request-headers": "content-type",
        },
      }),
    );

    expect(response.headers.get("access-control-allow-credentials")).toBe(
      "true",
    );
    expect(
      response.headers
        .get("access-control-allow-headers")
        ?.toLowerCase()
        .split(","),
    ).toContain("x-user-locale");
  });
});
