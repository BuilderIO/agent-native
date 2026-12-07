import { describe, expect, it } from "vitest";

import { openedAppText } from "./direct-action-call.js";

const url = "https://workspace.example.test/mail/inbox";

describe("openedAppText", () => {
  it.each([
    ["Claude Code", "claude-code/2.1.332 (cli)"],
    ["Codex", "codex-mcp-client/0.167.0"],
  ])("tells %s that nothing is on screen and how to open it", (_, agent) => {
    const text = openedAppText("", url, agent);
    expect(text).toMatch(/^Not open: nothing is on screen/);
    expect(text).toContain(`open "${url}"`);
    expect(text).toContain(`give them the link to open it: ${url}`);
  });

  it("sends an agent running in T3 Code to its browser pane", () => {
    const text = openedAppText(
      "",
      url,
      "claude-code/2.1.332 (t3-code, agent-sdk/0.3.321)",
    );
    expect(text).toMatch(/^Not open: nothing is on screen/);
    expect(text).toContain("preview_open");
    expect(text).not.toContain(`open "${url}"`);
  });

  it.each([["Claude-User"], ["openai-mcp/1.0.0"], [undefined]])(
    "never states that the app is on screen for %s",
    (agent) => {
      const text = openedAppText("Draft ready.", url, agent);
      expect(text).toMatch(
        /^Draft ready\. Not confirmed open: it is on screen only if this client displayed an app panel/,
      );
      expect(text).toContain(url);
    },
  );
});
