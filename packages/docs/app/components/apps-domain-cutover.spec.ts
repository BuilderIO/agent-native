import { describe, expect, it } from "vitest";

import {
  appsDomainUrl,
  isAppsDomainCutoverEnabled,
} from "./apps-domain-cutover";

describe("apps domain cutover", () => {
  it("stays off on production hosts by default", () => {
    expect(
      isAppsDomainCutoverEnabled({
        hostname: "www.agent-native.com",
        search: "",
        override: undefined,
      }),
    ).toBe(false);
    expect(
      isAppsDomainCutoverEnabled({
        hostname: "agent-native.com",
        search: "",
        override: undefined,
      }),
    ).toBe(false);
  });

  it("enables on beta, by query override, or by environment override", () => {
    expect(
      isAppsDomainCutoverEnabled({
        hostname: "beta.agent-native.com",
        search: "",
        override: undefined,
      }),
    ).toBe(true);
    expect(
      isAppsDomainCutoverEnabled({
        hostname: "www.agent-native.com",
        search: "?appsCutover=1",
        override: undefined,
      }),
    ).toBe(true);
    expect(
      isAppsDomainCutoverEnabled({
        hostname: "beta.agent-native.com",
        search: "",
        override: "false",
      }),
    ).toBe(false);
    expect(
      isAppsDomainCutoverEnabled({
        hostname: "www.agent-native.com",
        search: "",
        override: "true",
      }),
    ).toBe(true);
  });

  it("uses clean app routes for renamed tiles", () => {
    expect(appsDomainUrl("dispatch")).toBe(
      "https://apps.agent-native.com/slack",
    );
    expect(appsDomainUrl("clips")).toBe(
      "https://apps.agent-native.com/meeting-notes",
    );
    expect(appsDomainUrl("slides")).toBe("https://apps.agent-native.com/decks");
  });
});
