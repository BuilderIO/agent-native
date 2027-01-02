import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

import { createMCPServerForRequest } from "@agent-native/core/mcp";
import {
  attachToolSearch,
  loadActionsFromStaticRegistry,
} from "@agent-native/core/server";
import { runWithRequestContext } from "@agent-native/core/server/request-context";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import {
  callContainerTool,
  commitContainerTurn,
} from "../server/lib/container-tools.js";

const flag = vi.hoisted(() => ({ on: false }));

vi.mock("@agent-native/core/launchdarkly", () => ({
  isLaunchDarklyFlagEnabled: vi.fn(async () => flag.on),
}));

const sockets = vi.hoisted(() => ({
  open: vi.fn(),
  call: vi.fn(),
}));

vi.mock("@agent-native/core/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/server")>()),
  openFusionToolSocket: sockets.open,
}));

vi.mock("@agent-native/core/sharing", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/sharing")>()),
  assertAccess: async () => ({
    resource: {
      data: JSON.stringify({
        fusionApp: { projectId: "proj_1", branchName: "design-branch" },
      }),
    },
  }),
}));

const runs = vi.hoisted(() => ({ markRunFinished: vi.fn() }));

vi.mock("../server/lib/app-runs.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../server/lib/app-runs.js")>()),
  markRunFinished: runs.markRunFinished,
}));

vi.mock("../server/lib/an-studio.js", () => ({
  getAnStudioOwner: async () => null,
}));

import containerBash from "./container-bash.js";
import containerCommit from "./container-commit.js";
import containerEdit from "./container-edit.js";
import containerLogs from "./container-logs.js";
import containerRead from "./container-read.js";
import containerScreenshot from "./container-screenshot.js";
import containerWrite from "./container-write.js";

const CONTAINER_ACTIONS = {
  "container-read": containerRead,
  "container-write": containerWrite,
  "container-edit": containerEdit,
  "container-bash": containerBash,
  "container-logs": containerLogs,
  "container-screenshot": containerScreenshot,
  "container-commit": containerCommit,
};
const WRITES = [
  "container-write",
  "container-edit",
  "container-bash",
  "container-commit",
];

// The MCP SDK is a dependency of core, not of this template.
const requireFromCore = createRequire(
  createRequire(import.meta.url).resolve("@agent-native/core"),
);
const { createMcpHandler } = await import(
  pathToFileURL(requireFromCore.resolve("@modelcontextprotocol/server")).href
);

async function rpc(
  method: string,
  params: Record<string, unknown> = {},
  oauthScopes: string[] = ["mcp:read", "mcp:write"],
) {
  const registry = attachToolSearch(
    loadActionsFromStaticRegistry(
      Object.fromEntries(
        Object.entries(CONTAINER_ACTIONS).map(([name, action]) => [
          name,
          { default: action },
        ]),
      ),
    ),
  );
  const config = {
    name: "Design",
    appId: "design",
    description: "Design",
    actions: registry,
    productionActions: registry,
    externalAgents: { writes: "allowlisted" },
  } as Parameters<typeof createMCPServerForRequest>[0];
  const handler = createMcpHandler(
    () =>
      createMCPServerForRequest(
        config,
        {
          userEmail: "container@example.com",
          orgDomain: undefined,
          orgId: null,
          oauthScopes,
        },
        {},
      ),
    { legacy: "stateless", responseMode: "auto" },
  );
  const body = { jsonrpc: "2.0", id: 1, method, params };
  const res = await handler.fetch(
    new Request("https://design.example.test/_agent-native/mcp", {
      method: "POST",
      headers: {
        accept: "application/json, text/event-stream",
        "content-type": "application/json",
        "mcp-protocol-version": "2025-06-18",
      },
      body: JSON.stringify(body),
    }),
    { parsedBody: body },
  );
  const text = await res.text();
  const dataLine = text
    .split("\n")
    .find((line: string) => line.startsWith("data:"));
  const payload = text.includes("data:") ? (dataLine ?? "").slice(5) : text;
  return JSON.parse(payload).result;
}

describe("container tools over MCP", () => {
  beforeEach(() => {
    flag.on = false;
  });

  it("serves all seven in tools/list while the flag is on, writes included", async () => {
    flag.on = true;
    const { tools } = await rpc("tools/list");
    const names = (tools as Array<{ name: string }>).map((tool) => tool.name);
    for (const name of Object.keys(CONTAINER_ACTIONS)) {
      expect(names).toContain(name);
    }
    for (const name of WRITES) expect(names).toContain(name);
  });

  it("leaves all seven out of tools/list while the flag is off", async () => {
    const { tools } = await rpc("tools/list");
    const names = (tools as Array<{ name: string }>).map((tool) => tool.name);
    for (const name of Object.keys(CONTAINER_ACTIONS)) {
      expect(names).not.toContain(name);
    }
  });

  it("refuses a call as an unknown tool while the flag is off", async () => {
    for (const [name, args] of [
      ["container-write", { designId: "d", path: "a.ts", content: "x" }],
      ["container-commit", { designId: "d", summary: "x" }],
    ] as const) {
      const result = await rpc("tools/call", { name, arguments: args });
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain(`Unknown tool: ${name}`);
    }
  });

  it("serves only the read tools to a read-only scope while the flag is on", async () => {
    flag.on = true;
    const { tools } = await rpc("tools/list", {}, ["mcp:read"]);
    const names = (tools as Array<{ name: string }>).map((tool) => tool.name);
    for (const name of [
      "container-read",
      "container-logs",
      "container-screenshot",
    ]) {
      expect(names).toContain(name);
    }
    for (const name of WRITES) expect(names).not.toContain(name);
  });
});

describe("container sessions", () => {
  beforeEach(() => {
    flag.on = true;
    vi.useFakeTimers();
    sockets.call.mockReset();
    sockets.call.mockImplementation(async (method: string) => ({
      isError: false,
      toolResult: method === "context" ? "project rules" : "ok",
    }));
    sockets.open.mockReset();
    sockets.open.mockImplementation(() => ({
      call: sockets.call,
      close: vi.fn(),
    }));
  });
  afterEach(() => vi.useRealTimers());

  const asUser = <T>(work: () => Promise<T>) =>
    runWithRequestContext({ userEmail: "container@example.com" }, work);
  const read = (designId: string, turnId?: string) =>
    asUser(() =>
      callContainerTool(
        designId,
        "read",
        {},
        z.unknown(),
        turnId ? { turnId } : undefined,
      ),
    );
  const closeOf = (opened: number) => {
    const result = sockets.open.mock.results.at(opened);
    if (!result) throw new Error(`socket ${opened} was never opened`);
    return result.value.close;
  };
  async function holdCall(designId: string, turnId: string) {
    let finish = () => {};
    sockets.call.mockImplementation(async (method: string) =>
      method === "read"
        ? new Promise((resolve) => {
            finish = () => resolve({ isError: false, toolResult: "ok" });
          })
        : { isError: false, toolResult: "project rules" },
    );
    const done = read(designId, turnId);
    await vi.advanceTimersByTimeAsync(0);
    return () => {
      finish();
      return done;
    };
  }
  const commit = (designId: string) => {
    sockets.call.mockImplementation(async (method: string) =>
      method === "commit"
        ? { status: "committed", sha: "abc" }
        : { isError: false, toolResult: "ok" },
    );
    return asUser(() =>
      commitContainerTurn(designId, "change", { turnId: "t1" }),
    );
  };

  it("closes a replaced session only after its running calls finish", async () => {
    const finishFirst = await holdCall("replaced", "t1");
    const finishSecond = await holdCall("replaced", "t2");
    expect(sockets.open).toHaveBeenCalledTimes(2);
    expect(closeOf(0)).not.toHaveBeenCalled();

    await finishFirst();
    expect(closeOf(0)).toHaveBeenCalled();
    await finishSecond();
    expect(closeOf(1)).not.toHaveBeenCalled();
  });

  it("closes only the committing session, not a newer one still running", async () => {
    let finishNewer = async (): Promise<unknown> => undefined;
    runs.markRunFinished.mockImplementationOnce(async () => {
      finishNewer = await holdCall("committing", "t2");
    });

    await commit("committing");

    expect(closeOf(0)).toHaveBeenCalled();
    expect(closeOf(1)).not.toHaveBeenCalled();
    await finishNewer();
  });

  it("sends a commit only after the session's earlier calls finish", async () => {
    const finishEdit = await holdCall("ordered", "t1");
    const committed = commit("ordered");
    await vi.advanceTimersByTimeAsync(0);
    expect(sockets.call).not.toHaveBeenCalledWith("commit", expect.anything());

    await finishEdit();
    await expect(committed).resolves.toMatchObject({ status: "committed" });
    expect(sockets.call.mock.calls.map(([method]) => method)).toEqual([
      "context",
      "read",
      "commit",
    ]);
  });

  it("reports a commit that landed even if access changes right after", async () => {
    runs.markRunFinished.mockImplementationOnce(async () => {
      flag.on = false;
    });

    await expect(commit("revoked")).resolves.toMatchObject({
      status: "committed",
    });
    expect(closeOf(0)).toHaveBeenCalled();
  });

  it("reuses the session for close calls and reloads instructions after an idle gap", async () => {
    expect((await read("idle")).projectInstructions).toBe("project rules");
    await vi.advanceTimersByTimeAsync(60_000);
    expect((await read("idle")).projectInstructions).toBeUndefined();
    expect(sockets.open).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(6 * 60_000);
    expect((await read("idle")).projectInstructions).toBe("project rules");
    expect(sockets.open).toHaveBeenCalledTimes(2);
  });

  it("does not replace a session while one of its calls is still running", async () => {
    await read("busy");
    let finish = () => {};
    sockets.call.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = () => resolve({ isError: false, toolResult: "ok" });
        }),
    );
    const slow = read("busy");
    await vi.advanceTimersByTimeAsync(6 * 60_000);
    await read("busy");
    finish();
    await slow;
    expect(sockets.open).toHaveBeenCalledTimes(1);
  });
});
