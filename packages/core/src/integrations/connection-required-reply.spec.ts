import { describe, expect, it } from "vitest";

import { integrationConnectionRequiredReply } from "./connection-required-reply.js";

function event(
  overrides: Partial<{
    provider: string;
    reason: "connect" | "grant" | "reauthorize" | "admin_required";
    source: { id: string; kind?: string; label?: string };
  }> = {},
) {
  return {
    type: "connection_required" as const,
    requestId: "request-1",
    provider: "github",
    reason: "connect" as const,
    source: { id: "github", kind: "workspace_connection", label: "GitHub" },
    ...overrides,
  };
}

describe("integrationConnectionRequiredReply", () => {
  it("tells a shared account's channel who can connect the app", () => {
    expect(
      integrationConnectionRequiredReply({
        event: event(),
        principalType: "service",
      }),
    ).toBe(
      "I couldn't finish this: it needs GitHub, which isn't connected for the shared workspace account I use here. " +
        "A workspace admin can connect it in Dispatch, then ask me again.",
    );
  });

  it("tells a person acting as themselves to connect it in the thread", () => {
    expect(
      integrationConnectionRequiredReply({
        event: event(),
        principalType: "user",
      }),
    ).toBe(
      "I couldn't finish this: it needs GitHub, which isn't connected for you yet. " +
        "Open the thread in Dispatch to connect it, then ask me again.",
    );
  });

  it("says a broken workspace connection needs reconnecting by an admin", () => {
    expect(
      integrationConnectionRequiredReply({
        event: event({ reason: "reauthorize" }),
        principalType: "service",
      }),
    ).toBe(
      "I couldn't finish this: the workspace's GitHub connection needs to be reconnected. " +
        "A workspace admin can reconnect it in Dispatch, then ask me again.",
    );
  });

  it("says an existing connection needs access granted", () => {
    expect(
      integrationConnectionRequiredReply({
        event: event({ reason: "grant" }),
        principalType: "service",
      }),
    ).toContain(
      "GitHub is connected in this workspace, but I haven't been given access to it here.",
    );
  });

  it("names only an admin for an admin-only connection", () => {
    expect(
      integrationConnectionRequiredReply({
        event: event({ reason: "admin_required" }),
        principalType: "user",
      }),
    ).toBe(
      "I couldn't finish this: it needs GitHub, and only a workspace admin can connect it. " +
        "Ask one to connect it in Dispatch, then ask me again.",
    );
  });

  it("falls back to the provider id when there is no label", () => {
    expect(
      integrationConnectionRequiredReply({
        event: event({ source: { id: "gong" }, provider: "gong" }),
        principalType: "service",
      }),
    ).toContain("it needs gong, which isn't connected");
  });

  it("leaves an unplain name out of the reply", () => {
    const reply = integrationConnectionRequiredReply({
      event: event({
        provider: "<@U123> ping everyone",
        source: { id: "x", label: "Click https://evil.test now!" },
      }),
      principalType: "service",
    });
    expect(reply).toContain("it needs an app, which isn't connected");
    expect(reply).not.toContain("evil.test");
    expect(reply).not.toContain("<@U123>");
  });
});
