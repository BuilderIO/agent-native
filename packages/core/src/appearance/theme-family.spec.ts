import { describe, expect, it } from "vitest";

import {
  DEFAULT_THEME_FAMILY,
  defaultThemeFamilyForHostname,
  getThemeFamilyUrlOverride,
  getThemeFamilyInitScript,
  isThemeFamily,
  resolveThemeFamilyConfig,
  resolveThemeFamilyPreference,
  THEME_FAMILIES,
  themeFamilySettingKey,
  themeFamilyAppStateKey,
  themeFamilyStorageKey,
  THEME_FAMILY_APP_STATE_KEY,
  THEME_FAMILY_STORAGE_KEY,
} from "./theme-family.js";

describe("theme family contract", () => {
  it.each([
    ["apps.agent-native.com", "agent-native"],
    ["beta.apps.agent-native.com", "agent-native"],
    ["labs.agent-native.com", "original"],
    ["127.0.0.1", "original"],
    ["localhost", "original"],
  ] as const)("defaults %s to %s", (hostname, expected) => {
    expect(defaultThemeFamilyForHostname(hostname)).toBe(expected);
  });

  it("keeps families separate from light and dark color modes", () => {
    expect(isThemeFamily("agent-native")).toBe(true);
    expect(isThemeFamily("original")).toBe(true);
    expect(THEME_FAMILIES).toEqual(["agent-native", "original"]);
    expect(isThemeFamily("light")).toBe(false);
    expect(isThemeFamily("dark")).toBe(false);
    expect(DEFAULT_THEME_FAMILY).toBe("original");
  });

  it("keeps unconfigured apps on original and resolves explicit opt-ins", () => {
    expect(resolveThemeFamilyConfig()).toEqual({
      families: ["original"],
      defaultFamily: "original",
    });
    expect(
      resolveThemeFamilyConfig({
        families: ["original", "agent-native"],
        defaultFamily: "agent-native",
      }),
    ).toEqual({
      families: ["original", "agent-native"],
      defaultFamily: "agent-native",
    });
  });

  it("normalizes account domain defaults and drops disabled families", () => {
    expect(
      resolveThemeFamilyConfig({
        families: ["original"],
        accountDefaultsByEmailDomain: {
          " EXAMPLE.COM ": "agent-native",
          "allowed.test": "original",
        },
      }),
    ).toEqual({
      families: ["original"],
      defaultFamily: "original",
      accountDefaultsByEmailDomain: { "allowed.test": "original" },
    });
  });

  it("applies an account domain default and lets an explicit user setting win", () => {
    const config = resolveThemeFamilyConfig({
      families: ["original", "agent-native"],
      defaultFamily: "original",
      accountDefaultsByEmailDomain: { "example.com": "agent-native" },
    });

    expect(
      resolveThemeFamilyPreference(null, " person@EXAMPLE.com ", config),
    ).toBe("agent-native");
    expect(
      resolveThemeFamilyPreference(
        { family: "original", source: "user-setting" },
        "person@example.com",
        config,
      ),
    ).toBe("original");
  });

  it("falls back for missing, malformed, or disabled account defaults", () => {
    const config = resolveThemeFamilyConfig({
      families: ["original"],
      defaultFamily: "original",
      accountDefaultsByEmailDomain: { "example.com": "original" },
    });

    expect(resolveThemeFamilyPreference(null, null, config)).toBe("original");
    expect(resolveThemeFamilyPreference(null, "not-an-email", config)).toBe(
      "original",
    );
    expect(
      resolveThemeFamilyPreference(null, "two@at@example.com", config),
    ).toBe("original");
    expect(
      resolveThemeFamilyPreference(
        { family: "agent-native", source: "user-setting" },
        "person@example.com",
        config,
      ),
    ).toBe("original");
    expect(
      resolveThemeFamilyPreference(null, "person@other.test", config),
    ).toBe("original");
  });

  it("accepts only registered families from the URL override", () => {
    expect(getThemeFamilyUrlOverride("?theme-family=original")).toBe(
      "original",
    );
    expect(getThemeFamilyUrlOverride("?theme-family=agent-native")).toBe(
      "agent-native",
    );
    expect(
      getThemeFamilyUrlOverride("?theme-family=agent-native", ["original"]),
    ).toBeNull();
    expect(getThemeFamilyUrlOverride("?theme-family=sepia")).toBeNull();
  });

  it("keeps URL and saved preferences ahead of hostname defaults", () => {
    expect(
      getThemeFamilyUrlOverride("?theme-family=original", [
        "original",
        "agent-native",
      ]),
    ).toBe("original");
    expect(
      resolveThemeFamilyPreference(
        { family: "original", source: "user-setting" },
        null,
        resolveThemeFamilyConfig({
          families: ["original", "agent-native"],
          defaultFamily: defaultThemeFamilyForHostname("apps.agent-native.com"),
        }),
      ),
    ).toBe("original");
  });

  it("scopes durable settings by app and gives absent app ids a stable fallback", () => {
    expect(themeFamilySettingKey("sample-app")).toBe("theme-family:sample-app");
    expect(themeFamilySettingKey("mail/2")).toBe("theme-family:mail%2F2");
    expect(themeFamilyStorageKey("sample-app")).toBe("theme-family:sample-app");
    expect(themeFamilySettingKey()).toBe("theme-family:__no_app_id__");
    expect(() => themeFamilySettingKey(" ")).toThrow("non-empty appId");
    expect(themeFamilyAppStateKey("sample-app")).toMatch(
      /^theme-family:(?:[0-9a-f]+_?)+$/,
    );
    expect(themeFamilyAppStateKey()).toBe("theme-family:__no_app_id__");
    expect(THEME_FAMILY_APP_STATE_KEY).toBe("theme-family");
  });

  it("initializes only the theme-family attribute from local storage", () => {
    const script = getThemeFamilyInitScript();
    expect(script).toContain(THEME_FAMILY_STORAGE_KEY);
    expect(script).toContain("theme-family:__no_app_id__");
    expect(script).toContain("data-theme-family");
    expect(script).not.toContain("matchMedia");
    expect(script).not.toContain("classList");
    expect(script).not.toContain("data-theme'");
  });

  it("uses only the configured families and default at boot", () => {
    const script = getThemeFamilyInitScript(undefined, {
      families: ["original", "agent-native"],
      defaultFamily: "agent-native",
    });

    expect(script).toContain('fallback="agent-native"');
    expect(script).toContain('["original","agent-native"].includes(requested)');
  });

  it("waits for the saved preference only when account defaults are configured", () => {
    const configured = getThemeFamilyInitScript(undefined, {
      families: ["original", "agent-native"],
      defaultFamily: "agent-native",
      accountDefaultsByEmailDomain: { "example.com": "original" },
    });
    expect(configured).toContain("if(true||value===null)");
    expect(configured).toContain("awaiting-app-setting");

    const unconfigured = getThemeFamilyInitScript(undefined, {
      families: ["original", "agent-native"],
      defaultFamily: "agent-native",
    });
    expect(unconfigured).toContain("if(false||value===null)");
  });

  it("uses the fallback storage key before an app id is available", () => {
    const script = getThemeFamilyInitScript(null);

    expect(script).toContain("theme-family:__no_app_id__");
  });
});
