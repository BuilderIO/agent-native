import { assert, beforeEach, describe, expect, it, vi } from "vitest";

import {
  applyComparisonBundle,
  applyReviewBundle,
  isPageTranslationComplete,
  resolveLocalizedMap,
  resolveUnit,
  sourceHash,
  type GuideI18nBundle,
} from "./guides-i18n.server";

const fsMock = vi.hoisted(() => ({ readFileSync: vi.fn() }));
vi.mock("node:fs", async (importOriginal) => {
  const orig = await importOriginal<typeof import("node:fs")>();
  fsMock.readFileSync.mockImplementation(orig.readFileSync);
  return { ...orig, readFileSync: fsMock.readFileSync };
});

function bundle(overrides: GuideI18nBundle = {}): GuideI18nBundle {
  return { "u:text": { h: sourceHash("Hello"), t: "Hallo" }, ...overrides };
}

beforeEach(() => {
  vi.resetModules();
  fsMock.readFileSync.mockClear();
});

describe("guides-i18n.server", () => {
  it("hashes trimmed strings consistently", () => {
    expect(sourceHash("")).toBe("e3b0c44298fc");
    expect(sourceHash(" Hello ")).toBe(sourceHash("Hello"));
  });

  it("resolves units only on exact hash match and non-empty text", () => {
    expect(resolveUnit(bundle(), "u:text", "Hello")).toBe("Hallo");
    expect(resolveUnit(bundle(), "u:text", "Hello!")).toBeNull();
    expect(resolveUnit(null, "u:text", "Hello")).toBeNull();
    expect(
      resolveUnit(
        bundle({ "u:text": { h: sourceHash("Hello"), t: "  " } }),
        "u:text",
        "Hello",
      ),
    ).toBeNull();
  });

  it("short-circuits en-US and rejects path traversal", async () => {
    const m = await import("./guides-i18n.server");
    expect(m.loadGuideI18n("en-US", "comparison", "finder")).toBeNull();
    expect(m.loadGuideI18n("de-DE", "comparison", "../shared")).toBeNull();
    expect(m.loadGuideI18n("de-DE", "review", "a/b")).toBeNull();
    expect(
      m.loadGuideI18n("../../etc" as never, "comparison", "finder"),
    ).toBeNull();
    expect(fsMock.readFileSync).not.toHaveBeenCalled();
  });

  it("withholds highlights if even one source has a stale translation", () => {
    const rev = { id: "sample", title: "Review" };
    const hl = [
      { text: "Straightforward", source: "One" },
      { text: "Slow", source: "Two" },
    ];
    const catalog = {
      "rev:sample:title": { h: sourceHash("Review"), t: "Test" },
      "hl:sample[0].text": { h: sourceHash("Straightforward"), t: "Einfach" },
      "hl:sample[0].source": { h: sourceHash("One"), t: "Eins" },
      "hl:sample[1].text": { h: sourceHash("Slow"), t: "Langsam" },
      "hl:sample[1].source": { h: sourceHash("Two"), t: "Zwei" },
    };
    expect(
      applyReviewBundle(catalog, null, rev.id, { rev, hl })?.hl?.[1]?.text,
    ).toBe("Langsam");
    catalog["hl:sample[1].source"].h = sourceHash("Old source");
    const partial = applyReviewBundle(catalog, null, rev.id, { rev, hl });
    assert(partial);
    expect(partial.hl).toBeUndefined();
  });

  it("enforces completeness gate in applyComparisonBundle and applyReviewBundle", () => {
    const alt = {
      slug: "demo",
      lead: "Hello world",
      original: { intro: "Intro" },
      apps: {},
    };
    const good: GuideI18nBundle = {
      "alt:demo:lead": { h: sourceHash("Hello world"), t: "Hallo Welt" },
      "alt:demo:orig.intro": { h: sourceHash("Intro"), t: "Einleitung" },
    };
    const res = applyComparisonBundle(good, "demo", { alt });
    expect(res?.alt.lead).toBe("Hallo Welt");
    expect(res?.alt.original.intro).toBe("Einleitung");

    const stale: GuideI18nBundle = {
      "alt:demo:lead": { h: sourceHash("Changed"), t: "Hallo Welt" },
      "alt:demo:orig.intro": { h: sourceHash("Intro"), t: "Einleitung" },
    };
    expect(applyComparisonBundle(stale, "demo", { alt })).toBeNull();

    const rev = { id: "app1", title: "App1 Review", description: "Desc" };
    const revGood: GuideI18nBundle = {
      "rev:app1:title": { h: sourceHash("App1 Review"), t: "App1 Test" },
      "rev:app1:desc": { h: sourceHash("Desc"), t: "Beschreibung" },
    };
    const rRes = applyReviewBundle(revGood, null, "app1", { rev });
    expect(rRes?.rev.title).toBe("App1 Test");
    expect(
      isPageTranslationComplete(revGood, [
        { id: "rev:app1:title", en: "App1 Review" },
      ]),
    ).toBe(true);
    expect(
      resolveLocalizedMap(revGood, [
        { id: "rev:app1:title", en: "App1 Review" },
      ]),
    ).toEqual({
      "rev:app1:title": "App1 Test",
    });
  });
});

import { loadLocalizedReview } from "./localized-review.server";

describe("live de-DE and es-ES review bundle integration", () => {
  it("loads localized German and Spanish reviews for brave with translated titles and no em-dashes", async () => {
    for (const seg of ["de-de", "es-es"] as const) {
      const res = await loadLocalizedReview(seg, "brave");
      assert(res);
      expect(res.review.title).not.toContain(
        "Is it worth switching from Chrome?",
      );
      expect(res.review.title).toContain("Brave");
      expect(res.review.title).not.toContain("\u2014");
    }
  });
});
