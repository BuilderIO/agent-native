import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport } from "@modelcontextprotocol/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { defineAction, type ActionRunContext } from "../action.js";
import {
  createMCPServerForRequest,
  type MCPCallerIdentity,
  type MCPConfig,
} from "./build-server.js";

vi.mock("../labs/store.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../labs/store.js")>()),
  getUserLabEnabled: vi.fn(async () => false),
}));

vi.mock("../audit/record.js", () => ({
  recordActionAudit: vi.fn(async () => {}),
}));

vi.mock("./analytics.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./analytics.js")>()),
  trackMcpToolCall: () => {},
}));

vi.mock("../server/better-auth-instance.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../server/better-auth-instance.js")
  >()),
  findBetterAuthUserIdForEmail: vi.fn(async () => undefined),
}));

const alice: MCPCallerIdentity = {
  userEmail: "alice@example.com",
  identityAssurance: "user",
  orgId: null,
  orgDomain: undefined,
};

function gated(
  agentDiscoveryAvailable?: (
    ctx?: ActionRunContext,
  ) => boolean | Promise<boolean>,
) {
  return defineAction({
    description: "Edit the app's code.",
    http: false,
    mcpTool: true,
    ...(agentDiscoveryAvailable ? { agentDiscoveryAvailable } : {}),
    run: async () => ({ ran: true }),
  });
}

async function clientFor(
  agentDiscoveryAvailable?: (
    ctx?: ActionRunContext,
  ) => boolean | Promise<boolean>,
  extra: Record<string, { default: ReturnType<typeof defineAction> }> = {},
  requestMeta: { fullCatalog?: boolean } = {},
) {
  const actions = {
    ...extra,
    "gated-edit": { default: gated(agentDiscoveryAvailable) },
    "plain-read": {
      default: defineAction({
        description: "Read a note.",
        http: false,
        mcpTool: true,
        readOnly: true,
        run: async () => ({ ran: true }),
      }),
    },
  };
  const entries = Object.fromEntries(
    Object.entries(actions).map(([name, mod]) => [name, mod.default]),
  );
  const config = {
    name: "Gated",
    appId: "gated",
    description: "Gated tools",
    askAgent: async () => "agent reply",
    actions: entries,
    productionActions: entries,
  } as unknown as MCPConfig;
  const server = await createMCPServerForRequest(config, alice, {
    origin: "http://localhost:8100",
    transport: "http",
    ...requestMeta,
  });
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "test-client", version: "1.0.0" });
  await Promise.all([
    client.connect(clientTransport),
    server.connect(serverTransport),
  ]);
  return client;
}

async function listed(client: Client): Promise<string[]> {
  return (await client.listTools()).tools.map((tool) => tool.name);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("agentDiscoveryAvailable over MCP", () => {
  it("leaves out a tool whose predicate says false and refuses a call to it", async () => {
    const client = await clientFor(async () => false);
    const names = await listed(client);
    expect(names).not.toContain("gated-edit");
    expect(names).toContain("plain-read");
    await expect(
      client.callTool({ name: "gated-edit", arguments: {} }),
    ).resolves.toMatchObject({ isError: true });
  });

  it("refuses a gated tool on the full catalog too", async () => {
    const run = vi.fn(async () => ({ ran: true }));
    const client = await clientFor(
      undefined,
      {
        "gated-write": {
          default: defineAction({
            description: "Write the app's code.",
            http: false,
            mcpTool: true,
            agentDiscoveryAvailable: async () => false,
            run,
          }),
        },
      },
      { fullCatalog: true },
    );
    const names = await listed(client);
    expect(names).not.toContain("gated-write");
    expect(names).toContain("plain-read");
    await expect(
      client.callTool({ name: "gated-write", arguments: {} }),
    ).resolves.toMatchObject({
      isError: true,
      content: [{ text: expect.stringContaining("Unknown tool: gated-write") }],
    });
    expect(run).not.toHaveBeenCalled();
  });

  it("lists and runs a tool whose predicate says true, asking for this caller", async () => {
    const available = vi.fn(async () => true);
    const client = await clientFor(available);
    expect(await listed(client)).toContain("gated-edit");
    expect(available).toHaveBeenCalledWith(
      expect.objectContaining({
        caller: "mcp",
        userEmail: "alice@example.com",
      }),
    );
    const result = await client.callTool({ name: "gated-edit", arguments: {} });
    expect(result.isError).toBeFalsy();
  });
});

describe("ctx.reportProgress over MCP", () => {
  it("reaches the client as a progress notification before the result", async () => {
    const client = await clientFor(undefined, {
      "slow-edit": {
        default: defineAction({
          description: "Edit slowly.",
          http: false,
          mcpTool: true,
          run: async (_args, ctx) => {
            ctx?.reportProgress?.({ message: "x" });
            return { ran: true };
          },
        }),
      },
    });
    const events: string[] = [];
    await client
      .callTool(
        { name: "slow-edit", arguments: {} },
        { onprogress: ({ message }) => events.push(`progress:${message}`) },
      )
      .then(() => events.push("result"));
    expect(events).toEqual(["progress:x", "result"]);
  });
});
