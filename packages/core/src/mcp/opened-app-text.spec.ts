import { describe, expect, it } from "vitest";

import { AN_SKILL_MD } from "../cli/skills-content/an-skill.js";
import { openedAppText } from "./opened-app-text.js";

const url = "https://workspace.example.test/mail/inbox";
const SHELL_OPEN = /xdg-open|`open\b(?!_)/;

describe("openedAppText", () => {
  it.each([
    ["Claude Code", "claude-code/2.1.332 (cli)"],
    ["Codex", "codex-mcp-client/0.167.0"],
  ])("tells %s that nothing is on screen and how to open it", (_, agent) => {
    const text = openedAppText("", url, agent);
    expect(text).toMatch(/^Not open: nothing is on screen/);
    expect(text).toContain("pass the link to your browser tool");
    expect(text).toContain(`give them the link to open it:\n${url}`);
  });

  it("sends an agent running in T3 Code to its browser pane", () => {
    const text = openedAppText(
      "",
      url,
      "claude-code/2.1.332 (t3-code, agent-sdk/0.3.321)",
    );
    expect(text).toMatch(/^Not open: nothing is on screen/);
    expect(text).toContain("preview_open");
  });

  it.each([["Claude-User"], ["openai-mcp/1.0.0"], [undefined]])(
    "offers %s the browser only when no panel appeared",
    (agent) => {
      const text = openedAppText("Draft ready.", url, agent);
      expect(text).toMatch(
        /^Draft ready\.\n\nIf an app panel appeared for this call, the app is on screen there: do not open it anywhere else\. If no panel appeared, it is not open\. To show it then, pass the link/,
      );
      expect(text.endsWith(url)).toBe(true);
    },
  );

  it.each([
    ["claude-code/2.1.332 (cli)"],
    ["codex-mcp-client/0.167.0"],
    ["claude-code/2.1.332 (t3-code, agent-sdk/0.3.321)"],
    [undefined],
  ])("puts no link in a shell command for %s", (agent) => {
    for (const query of ["?q=$(id)", '?q=`id`"', "?q='\\id"]) {
      const link = `${url}${query}`;
      const text = openedAppText("", link, agent);
      expect(text.split(link)).toHaveLength(2);
      expect(text.endsWith(`give them the link to open it:\n${link}`)).toBe(
        true,
      );
      expect(text).not.toMatch(SHELL_OPEN);
    }
  });

  it("does not read as open when there is no link to offer", () => {
    expect(openedAppText("", undefined, "codex-mcp-client/0.167.0")).toBe(
      "Not open: nothing is on screen, because this client does not display apps. There is no link to open it with, so do not tell the user it is open.",
    );
  });

  it("gives the an skill no shell command to open a link with", () => {
    expect(AN_SKILL_MD).toContain("Never put it in a shell command");
    expect(AN_SKILL_MD).not.toMatch(SHELL_OPEN);
  });
});
