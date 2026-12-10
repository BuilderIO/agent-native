import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { resetAppConfigForTests } from "../app-config/store.js";
import {
  registerTrackingProvider,
  unregisterTrackingProvider,
} from "../tracking/registry.js";
import type { TrackingEvent } from "../tracking/types.js";
import {
  describeRefusedBearer,
  mcpClientKind,
  trackMcpAuthRefused,
  trackMcpOAuthTokenGrant,
} from "./analytics.js";

const ORIGINAL_ENV = { ...process.env };
let events: TrackingEvent[] = [];

function eventNamed(name: string): TrackingEvent | undefined {
  return events.find((event) => event.name === name);
}

function unsignedJwt(claims: Record<string, unknown>): string {
  const encode = (value: unknown) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "none" })}.${encode(claims)}.sig`;
}

beforeEach(() => {
  process.env = { ...ORIGINAL_ENV };
  delete process.env.MCP_ANALYTICS;
  resetAppConfigForTests();
  events = [];
  registerTrackingProvider({
    name: "spec-collector",
    track(event) {
      events.push(event);
    },
  });
});

afterEach(() => {
  unregisterTrackingProvider("spec-collector");
  process.env = ORIGINAL_ENV;
  resetAppConfigForTests();
});

describe("MCP client kind and refusal labels", () => {
  it("labels a client by how it identified itself", () => {
    expect(mcpClientKind(undefined)).toBe("unknown");
    expect(mcpClientKind("")).toBe("unknown");
    expect(mcpClientKind("agent-native-connect")).toBe("connect-token");
    expect(mcpClientKind("https://claude.ai/oauth/client.json")).toBe("cimd");
    expect(mcpClientKind("4f1c9a52-registered-id")).toBe("dcr");
  });

  it("separates an expired access token from an unverifiable one", () => {
    const now = Math.floor(Date.now() / 1000);
    const expired = unsignedJwt({
      client_id: "https://claude.ai/oauth/client.json",
      exp: now - 60,
    });
    const live = unsignedJwt({ client_id: "registered-id", exp: now + 600 });
    expect(describeRefusedBearer(`Bearer ${expired}`, "invalid")).toEqual({
      reason: "expired_access_token",
      clientKind: "cimd",
    });
    expect(describeRefusedBearer(`Bearer ${live}`, "invalid")).toEqual({
      reason: "unverifiable_token",
      clientKind: "dcr",
    });
    expect(describeRefusedBearer("Bearer not-a-jwt", "invalid")).toEqual({
      reason: "unverifiable_token",
      clientKind: "unknown",
    });
    expect(describeRefusedBearer(undefined, undefined)).toEqual({
      reason: "missing_token",
      clientKind: "unknown",
    });
  });

  it("keeps a specific refusal reason as given", () => {
    const token = unsignedJwt({ client_id: "agent-native-connect" });
    expect(describeRefusedBearer(`bearer ${token}`, "not-member")).toEqual({
      reason: "not-member",
      clientKind: "connect-token",
    });
  });

  it("emits grant and refusal events with labels and no token material", () => {
    const ctx = { source: "http" as const, serverName: "Mail", appId: "mail" };
    trackMcpOAuthTokenGrant(ctx, {
      grantType: "refresh_token",
      outcome: "invalid_grant",
      reason: "not_a_member",
      status: 400,
      clientKind: "cimd",
    });
    trackMcpOAuthTokenGrant(ctx, {
      grantType: "authorization_code",
      outcome: "success",
      status: 200,
      clientKind: "dcr",
    });
    trackMcpAuthRefused(ctx, {
      reason: "expired_access_token",
      clientKind: "cimd",
    });

    const grants = events.filter((e) => e.name === "$mcp_token_grant");
    expect(grants.map((e) => e.properties)).toMatchObject([
      {
        $mcp_oauth_grant_type: "refresh_token",
        $mcp_oauth_outcome: "invalid_grant",
        $mcp_oauth_reason: "not_a_member",
        $mcp_oauth_status: 400,
        $mcp_client_kind: "cimd",
        $mcp_app_id: "mail",
      },
      {
        $mcp_oauth_outcome: "success",
        $mcp_oauth_status: 200,
        $mcp_client_kind: "dcr",
      },
    ]);
    expect(grants[1].properties).not.toHaveProperty("$mcp_oauth_reason");
    expect(eventNamed("$mcp_auth_refused")?.properties).toMatchObject({
      $mcp_refusal_reason: "expired_access_token",
      $mcp_client_kind: "cimd",
      $mcp_app_id: "mail",
    });
  });

  it("emits nothing when MCP analytics is disabled", () => {
    process.env.MCP_ANALYTICS = "false";
    resetAppConfigForTests();
    trackMcpAuthRefused(
      { source: "http", serverName: "Mail" },
      { reason: "revoked", clientKind: "dcr" },
    );
    expect(events).toEqual([]);
  });
});
