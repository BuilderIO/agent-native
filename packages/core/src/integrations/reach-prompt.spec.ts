import { describe, expect, it } from "vitest";

import { buildIntegrationReachPrompt } from "./reach-prompt.js";

describe("buildIntegrationReachPrompt", () => {
  it("tells a shared-account channel run to say plainly what it can't see", () => {
    const prompt = buildIntegrationReachPrompt({
      principalType: "service",
      platform: "slack",
      conversationType: "unknown",
    });

    expect(prompt).toContain("## What you can reach");
    expect(prompt).toContain(
      "you act as this workspace's shared integration account, not as the person who wrote the message",
    );
    expect(prompt).toContain("an empty app shell means you can't see it");
    expect(prompt).toContain(
      "ask you in a direct message, where you act as them",
    );
    expect(prompt).toContain(
      "Don't ask the user to reconnect an app or integration unless a result says a credential is missing or expired.",
    );
  });

  it("leaves the shared-account guidance out when the run acts as the person", () => {
    const prompt = buildIntegrationReachPrompt({
      principalType: "user",
      platform: "slack",
      conversationType: "dm",
    });

    expect(prompt).toContain("## What you can reach");
    expect(prompt).not.toContain("shared integration account");
    expect(prompt).not.toContain("direct message");
  });

  it("doesn't offer a direct message when the shared account already answers one", () => {
    const prompt = buildIntegrationReachPrompt({
      principalType: "service",
      platform: "slack",
      conversationType: "dm",
    });

    expect(prompt).toContain("shared integration account");
    expect(prompt).not.toContain("direct message");
  });

  it("doesn't offer a direct message outside Slack", () => {
    const prompt = buildIntegrationReachPrompt({
      principalType: "service",
      platform: "google-docs",
    });

    expect(prompt).toContain("shared integration account");
    expect(prompt).not.toContain("direct message");
  });

  it("asks every run to name the repositories it searched", () => {
    for (const principalType of ["user", "service"] as const) {
      const prompt = buildIntegrationReachPrompt({
        principalType,
        platform: "slack",
      });

      expect(prompt).toContain(
        "name the repositories you searched. If you didn't find a definite match, say so and say where you looked.",
      );
      expect(prompt).toContain(
        "Never present a likely-looking file or path as the answer.",
      );
    }
  });
});
