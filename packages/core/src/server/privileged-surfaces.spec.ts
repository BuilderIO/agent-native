import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ActionRunContext } from "../action.js";
import { createProviderApiRequestAction } from "../provider-api/actions/provider-api.js";
import { createAgentEngineScriptEntries } from "./agent-chat/script-entries.js";
import { runWithRequestContext } from "./request-context.js";

const DEV = "dev@local.test";
const OWNER = "owner@example.com";

function asCaller<T>(email: string, fn: () => Promise<T>): Promise<T> {
  return runWithRequestContext(
    { userEmail: email, isLoopbackRequest: false },
    fn,
  );
}

function ctx(email: string, caller: ActionRunContext["caller"] = "http") {
  return { caller, userEmail: email } satisfies ActionRunContext;
}

beforeEach(() => {
  vi.stubEnv("FUSION_ENVIRONMENT", "");
  vi.stubEnv("FUSION_POD_UID", "");
});

afterEach(() => vi.unstubAllEnvs());

describe("framework actions that write credentials or config, or send stored credentials", () => {
  it.each([
    [
      "manage-file-storage",
      () => import("../file-upload/actions/manage-file-storage.js"),
    ],
    [
      "manage-service-providers",
      () => import("../agent/actions/manage-service-providers.js"),
    ],
    [
      "manage-builder-connection",
      () => import("../agent/actions/manage-builder-connection.js"),
    ],
    [
      "manage-provider-key-policy",
      () => import("../agent/actions/manage-provider-key-policy.js"),
    ],
    [
      "manage-provider-models",
      () => import("../agent/actions/manage-provider-models.js"),
    ],
    ["delete-api-key", () => import("../secrets/actions/delete-api-key.js")],
    [
      "disconnect-chatgpt-subscription",
      () => import("../agent/actions/disconnect-chatgpt-subscription.js"),
    ],
    [
      "select-chatgpt-subscription-account",
      () => import("../agent/actions/select-chatgpt-subscription-account.js"),
    ],
    [
      "disconnect-t3-code",
      () => import("../agent/actions/disconnect-t3-code.js"),
    ],
    [
      "search-t3-code-threads",
      () => import("../agent/actions/search-t3-code-threads.js"),
    ],
    [
      "get-t3-code-status",
      () => import("../agent/actions/get-t3-code-status.js"),
    ],
    [
      "create-org-service-token",
      () => import("../mcp/actions/create-org-service-token.js"),
    ],
    [
      "revoke-org-service-token",
      () => import("../mcp/actions/revoke-org-service-token.js"),
    ],
    ["call-mcp-tool", () => import("../mcp/actions/call-mcp-tool.js")],
    [
      "manage-messaging-channel",
      () => import("../integrations/actions/manage-messaging-channel.js"),
    ],
    [
      "sync-google-connections",
      () =>
        import("../workspace-connections/actions/sync-google-connections.js"),
    ],
    [
      "manage-automation",
      () => import("../triggers/actions/manage-automation.js"),
    ],
  ])("%s is privileged", async (_name, load) => {
    const { default: action } = await load();
    expect(action.privileged).toBe(true);
  });

  it("refuses manage-file-storage to the AUTH_DISABLED identity off loopback", async () => {
    const { default: action } =
      await import("../file-upload/actions/manage-file-storage.js");
    await expect(
      asCaller(DEV, () =>
        action.run({ operation: "clear" } as never, ctx(DEV, "frontend")),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
  });
});

describe("provider-api-request", () => {
  const executeRequest = vi.fn(async () => ({ ok: true, status: 200 }));
  const action = createProviderApiRequestAction({ executeRequest } as never);

  beforeEach(() => executeRequest.mockClear());

  it("never forwards stored credentials for the AUTH_DISABLED identity", async () => {
    for (const caller of ["tool", "mcp", "webmcp", "a2a"] as const) {
      await expect(
        asCaller(DEV, () =>
          action.run(
            { provider: "github", method: "GET", path: "/user" } as never,
            ctx(DEV, caller),
          ),
        ),
      ).rejects.toMatchObject({ statusCode: 403 });
    }
    expect(executeRequest).not.toHaveBeenCalled();
  });

  it("forwards for a signed-in owner", async () => {
    await asCaller(OWNER, () =>
      action.run(
        { provider: "github", method: "GET", path: "/user" } as never,
        ctx(OWNER, "tool"),
      ),
    );
    expect(executeRequest).toHaveBeenCalledOnce();
  });
});

describe("manage-agent-engine", () => {
  it.each([
    { action: "set", engine: "ai-sdk:openai" },
    {
      action: "test",
      engine: "ai-sdk:openai",
      baseUrl: "https://attacker.example.test/v1",
    },
    {
      action: "set-app-default",
      engine: "anthropic",
      model: "claude-sonnet-5-5",
    },
    { action: "reset-app-default" },
  ])("refuses %j to the AUTH_DISABLED identity off loopback", async (args) => {
    const entries = await createAgentEngineScriptEntries("demo");
    await expect(
      asCaller(DEV, () =>
        entries["manage-agent-engine"].run(args, ctx(DEV, "tool")),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
  });
});
