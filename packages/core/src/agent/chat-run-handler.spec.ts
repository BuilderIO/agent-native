import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  calls: [] as string[],
  resolveRunContext: vi.fn(),
  handler: vi.fn(),
}));

vi.mock("./run-context.js", () => ({
  resolveRunContext: mocks.resolveRunContext,
}));
vi.mock("./production-agent.js", () => ({
  createProductionAgentHandler: () => mocks.handler,
}));

import { createChatRunHandler } from "./chat-run-handler.js";

const event = { marker: "event" };

async function callHandler(): Promise<unknown> {
  const handler = createChatRunHandler({ appId: "mail" } as never) as unknown;
  return (handler as (event: unknown) => Promise<unknown>)(event);
}

beforeEach(() => {
  mocks.calls = [];
  mocks.resolveRunContext.mockReset().mockImplementation(async () => {
    mocks.calls.push("resolve");
  });
  mocks.handler.mockReset().mockImplementation(async () => {
    mocks.calls.push("handler");
    return "reply";
  });
});

describe("createChatRunHandler", () => {
  it("resolves the run context before the handler", async () => {
    await expect(callHandler()).resolves.toBe("reply");

    expect(mocks.calls).toEqual(["resolve", "handler"]);
    expect(mocks.resolveRunContext).toHaveBeenCalledWith({ appId: "mail" });
    expect(mocks.handler).toHaveBeenCalledWith(event);
  });

  // oracle-change: the handler no longer skips the resolve step on any pipeline, so the test that it did is gone.
  it("fails the request when the run context cannot load", async () => {
    mocks.resolveRunContext.mockRejectedValueOnce(new Error("db down"));

    await expect(callHandler()).rejects.toThrow("db down");
    expect(mocks.handler).not.toHaveBeenCalled();
  });
});
