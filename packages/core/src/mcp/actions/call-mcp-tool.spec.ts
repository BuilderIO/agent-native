import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { runWithRequestContext } from "../../server/request-context.js";
import callMcpToolAction from "./call-mcp-tool.js";

const callMcpTool = vi.hoisted(() => vi.fn());
vi.mock("../../mcp-client/app-api.js", () => ({ callMcpTool }));

const args = { serverId: "zapier", toolName: "send", arguments: { to: "x" } };

beforeEach(() => {
  vi.stubEnv("FUSION_ENVIRONMENT", "");
  vi.stubEnv("FUSION_POD_UID", "");
  callMcpTool.mockResolvedValue({ content: [] });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

it("calls the tool with the owner's stored server credentials", async () => {
  const context = {
    caller: "frontend",
    userEmail: "owner@example.com",
  } as const;
  await expect(
    runWithRequestContext({ userEmail: "owner@example.com" }, () =>
      callMcpToolAction.run(args, context),
    ),
  ).resolves.toEqual({ content: [] });
  expect(callMcpTool).toHaveBeenCalledWith(
    "zapier",
    "send",
    { to: "x" },
    { context },
  );
});

it.each(["dev@local.test", "anon-1234@agent-native.com"])(
  "refuses %s before any request goes out",
  async (email) => {
    await expect(
      runWithRequestContext(
        { userEmail: email, isLoopbackRequest: false },
        () =>
          callMcpToolAction.run(args, { caller: "frontend", userEmail: email }),
      ),
    ).rejects.toMatchObject({
      errorCode: "privileged_operation_refused",
      statusCode: 403,
    });
    expect(callMcpTool).not.toHaveBeenCalled();
  },
);
