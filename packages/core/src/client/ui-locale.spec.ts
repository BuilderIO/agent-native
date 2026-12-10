// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  browserLanguageCandidates,
  getUiLocale,
  publishUiLocale,
  resetUiLocaleForTests,
} from "./ui-locale.js";

describe("getUiLocale", () => {
  afterEach(() => {
    resetUiLocaleForTests();
    vi.unstubAllGlobals();
  });

  it("returns what the provider published over the browser's language", () => {
    vi.stubGlobal("navigator", { languages: ["fr-FR"] });
    publishUiLocale("en-US");

    expect(getUiLocale()).toBe("en-US");
  });

  it("falls back to the browser's best built-in match when nothing is published", () => {
    vi.stubGlobal("navigator", { languages: ["xx", "de"] });

    expect(getUiLocale()).toBe("de-DE");
  });

  it("ignores a publish without a window", () => {
    vi.stubGlobal("window", undefined);
    publishUiLocale("de-DE");
    vi.unstubAllGlobals();
    vi.stubGlobal("navigator", { languages: ["fr-FR"] });

    expect(getUiLocale()).toBe("fr-FR");
  });

  it("lists the browser's preferred languages, else its single language", () => {
    vi.stubGlobal("navigator", { languages: ["fr", "en-US"], language: "de" });
    expect(browserLanguageCandidates()).toEqual(["fr", "en-US"]);

    vi.stubGlobal("navigator", { languages: [], language: "de" });
    expect(browserLanguageCandidates()).toEqual(["de"]);

    vi.stubGlobal("navigator", { language: "de" });
    expect(browserLanguageCandidates()).toEqual(["de"]);

    vi.stubGlobal("navigator", { languages: [] });
    expect(browserLanguageCandidates()).toEqual([]);
    expect(getUiLocale()).toBeUndefined();
  });

  it("is undefined without a browser", () => {
    vi.stubGlobal("navigator", undefined);

    expect(getUiLocale()).toBeUndefined();
  });
});
