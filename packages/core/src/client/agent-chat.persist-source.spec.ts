// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from "vitest";

import { publishAgentChatContextItems } from "./agent-chat.js";
import { getBrowserTabId } from "./browser-tab-id.js";

describe("agent chat context persistence", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("names this tab as the writer so its own sync echo is not read back", async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    publishAgentChatContextItems([
      { key: "selection", title: "Selection", context: "w: 120px" },
    ]);

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const calls = fetchMock.mock.calls as unknown as [
      string,
      RequestInit & { headers: Record<string, string> },
    ][];
    const write = calls.find(([url]) =>
      url.includes("/application-state/agent-chat-context"),
    );
    expect(write?.[1].headers["X-Request-Source"]).toBe(getBrowserTabId());
  });
});
