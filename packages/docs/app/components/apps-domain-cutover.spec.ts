import { describe, expect, it } from "vitest";

import {
  appsDomainCutoverPreviewQuery,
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

  it("carries only the explicit preview flag into desktop download links", () => {
    expect(
      appsDomainCutoverPreviewQuery(
        new URLSearchParams("appsCutover=1&next=mail"),
      ),
    ).toBe("?appsCutover=1");
    expect(
      appsDomainCutoverPreviewQuery(
        new URLSearchParams("appsCutover=0&next=mail"),
      ),
    ).toBe("");
  });
});
