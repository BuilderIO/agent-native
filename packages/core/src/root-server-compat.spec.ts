import { createApp } from "h3";
import { afterEach, expect, it, vi } from "vitest";

const agentChat = vi.hoisted(() => ({
  start: () => {},
  started: Promise.resolve(),
}));

vi.mock("./deploy/route-discovery.js", () => ({
  getMissingDefaultPlugins: vi.fn(async () => []),
}));

vi.mock("./server/agent-chat-plugin.js", async () => {
  const { getH3App } = await import("./server/framework-request-handler.js");
  return {
    createAgentChatPlugin: () => async (nitroApp: unknown) => {
      await agentChat.started;
      getH3App(nitroApp).use("/_agent-native/webmcp/manifest", () => [
        { name: "list-docs" },
      ]);
    },
  };
});

import { createAgentChatPlugin } from "./root-server-compat.js";

afterEach(() => {
  vi.useRealTimers();
});

it("holds a WebMCP manifest request until agent chat has loaded and started", async () => {
  vi.useFakeTimers();
  agentChat.started = new Promise<void>((resolve) => {
    agentChat.start = resolve;
  });
  const h3 = createApp();
  void createAgentChatPlugin()({ h3 });

  let answered = false;
  const pending = Promise.resolve(
    h3.fetch(new Request("http://example.test/_agent-native/webmcp/manifest")),
  ).then((response) => {
    answered = true;
    return response;
  });
  await vi.advanceTimersByTimeAsync(10);
  expect(answered).toBe(false);

  agentChat.start();
  const response = await pending;
  expect(response.status).toBe(200);
  await expect(response.json()).resolves.toEqual([{ name: "list-docs" }]);
});
