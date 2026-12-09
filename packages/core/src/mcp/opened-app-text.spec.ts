import { describe, expect, it } from "vitest";

import { AN_SKILL_MD } from "../cli/skills-content/an-skill.js";
import { openedAppText } from "./opened-app-text.js";

const SHELL_OPEN = /xdg-open|`open\b(?!_)/;

describe("openedAppText", () => {
  it.each([
    ["Claude Code", "claude-code/2.1.332 (cli)"],
    ["Codex", "codex-mcp-client/0.167.0"],
  ])("tells %s that nothing is on screen and how to open it", (_, agent) => {
    const text = openedAppText("", true, agent);
    expect(text).toMatch(/^Not open: nothing is on screen/);
    expect(text).toContain(
      "pass the link in openLink.webUrl to your browser tool",
    );
    expect(text).toContain("give them that link");
  });

  it("sends an agent running in T3 Code to its browser pane", () => {
    const text = openedAppText(
      "",
      true,
      "claude-code/2.1.332 (t3-code, agent-sdk/0.3.321)",
    );
    expect(text).toMatch(/^Not open: nothing is on screen/);
    expect(text).toMatch(
      /To show it, open the link in openLink\.webUrl in your browser pane \(preview_open\)\. Until that succeeds, do not tell the user it is open; give them that link\.$/,
    );
  });

  it.each([["Claude-User"], ["openai-mcp/1.0.0"], [undefined]])(
    "offers %s the browser only when no panel appeared",
    (agent) => {
      const text = openedAppText("Draft ready.", true, agent);
      expect(text).toMatch(
        /^Draft ready\.\n\nIf an app panel appeared for this call, the app is on screen there: do not open it anywhere else\. If no panel appeared, it is not open\. To show it then, pass the link/,
      );
    },
  );

  it.each([
    ["claude-code/2.1.332 (cli)"],
    ["codex-mcp-client/0.167.0"],
    ["claude-code/2.1.332 (t3-code, agent-sdk/0.3.321)"],
    [undefined],
  ])("gives %s no shell command to open a link with", (agent) => {
    expect(openedAppText("", true, agent)).not.toMatch(SHELL_OPEN);
  });

  it("does not read as open when there is no link to offer", () => {
    expect(openedAppText("", false, "codex-mcp-client/0.167.0")).toBe(
      "Not open: nothing is on screen, because this client does not display apps. There is no link to open it with, so do not tell the user it is open.",
    );
  });

  it("preserves the conditional panel status when no browser link was delivered", () => {
    expect(openedAppText("Draft ready.", false, "Claude-User")).toBe(
      "Draft ready.\n\nIf an app panel appeared for this call, the app is on screen there: do not open it anywhere else. If no panel appeared, it is not open. There is no link to open it with.",
    );
  });

  it("gives the an skill no shell command to open a link with", () => {
    expect(AN_SKILL_MD).toContain("Never put it in a shell command");
    expect(AN_SKILL_MD).not.toMatch(SHELL_OPEN);
  });
});
