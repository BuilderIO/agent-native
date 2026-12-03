import { describe, expect, it } from "vitest";

import { CONNECT_TO_YOUR_AGENT_LAB, CORE_LABS } from "./core-labs.js";

describe("core labs", () => {
  it("keeps the keys people's lab choices are saved under", () => {
    // Renaming a key would drop every saved choice for that lab.
    // oracle-change: Connect Google once joins the core labs.
    expect(CORE_LABS.map((lab) => lab.key)).toEqual([
      "chatgpt-subscription",
      "t3-code-agents",
      "connect-to-your-agent",
      "google-suite-connect",
    ]);
  });

  it("wires the Connect to your agent lab to its feature flag", () => {
    expect(CONNECT_TO_YOUR_AGENT_LAB).toMatchObject({
      key: "connect-to-your-agent",
      legacyFlagKeys: ["connect-to-your-agent"],
      displayName: "Connect to your agent",
      displayNameKey: "agentChat.settingsShell.appGroup.connectToYourAgent",
      descriptionKey:
        "agentChat.settingsShell.appGroup.connectToYourAgentDescription",
    });
    expect(CONNECT_TO_YOUR_AGENT_LAB.keywords).toContain("Claude");
  });
});
