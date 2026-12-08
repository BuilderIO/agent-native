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

  // oracle-change: Apps with a live workspace route open on the Apps host at cutover.
  it.each([
    ["analytics", "analytics-2"],
    ["calendar", "calendar-2"],
    ["chat", "slack-2"],
    ["clips", "clips"],
    ["content", "content-2"],
    ["design", "design"],
    ["dispatch", "dispatch"],
    ["forms", "forms-2"],
    ["mail", "mail-2"],
    ["slides", "decks-2"],
  ])("opens %s at the workspace path %s", (slug, path) => {
    expect(appsDomainUrl(slug)).toBe(`https://apps.agent-native.com/${path}`);
  });

  it.each(["plan", "assets", "tasks", "brain"])(
    "keeps the legacy %s host",
    (slug) => {
      expect(appsDomainUrl(slug)).toBe(`https://${slug}.agent-native.com`);
    },
  );
});
