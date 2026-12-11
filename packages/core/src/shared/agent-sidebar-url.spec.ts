import { describe, expect, it } from "vitest";

import { AGENT_THREAD_QUERY_PARAM } from "./agent-sidebar-url.js";

describe("AGENT_THREAD_QUERY_PARAM", () => {
  it("keeps the name shared chat links already use", () => {
    expect(AGENT_THREAD_QUERY_PARAM).toBe("agentThread");
  });

  it("never collides with the params apps keep for their own threads", () => {
    expect(["thread", "threadId"]).not.toContain(AGENT_THREAD_QUERY_PARAM);
  });
});
