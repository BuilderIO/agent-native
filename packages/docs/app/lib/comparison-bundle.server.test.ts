import { assert, expect, it, vi } from "vitest";

import { DOCS_LOCALES } from "../components/docs-locale";
import { reviews } from "../components/store-site/guides";
import { alternatives } from "../components/store-site/store-alternatives-data";
import { guideScore } from "../components/store-site/store-file-results";
import {
  appValues,
  originalValues,
  gradeCoverage,
} from "../components/store-site/store-scoring";
import { loader } from "../routes/apps.alternatives.$slug";
import { comparisonBundleInput } from "./comparison-bundle.server";
import { walkGuideData } from "./guides-i18n-walk";
import * as bundles from "./guides-i18n.server";
import { loadLocalizedReview } from "./localized-review.server";
import { guideScores } from "./store-report.server";

it("extracts the trials and speed explanations that each comparison uses", () => {
  for (const guide of alternatives) {
    const report = guideScores(guide);
    const source = comparisonBundleInput(guide.slug);
    expect(source.trial).toEqual(report.fieldwork?.trial);
    expect(source.additionalTrials).toEqual(report.fieldwork?.additionalTrials);
    const units = new Set<string>();
    walkGuideData(source, (_id, en) => {
      units.add(en);
      return en;
    });
    const required = [
      source.trial?.pairedGradeNotice,
      ...[report.originalScores, ...report.rows].map(
        (row) => row.performanceNote,
      ),
      ...[source.trial, ...(source.additionalTrials ?? [])].flatMap((trial) => [
        trial?.method,
        trial?.summary,
        ...Object.values(trial?.gradeNotes ?? {}),
      ]),
    ].filter((text): text is string => Boolean(text?.trim()));
    expect(required.filter((text) => !units.has(text))).toEqual([]);
  }
});

it("keeps composed speed notes current in every comparison catalog", () => {
  const stale: string[] = [];
  for (const { slug } of alternatives) {
    const { speedNotes } = comparisonBundleInput(slug);
    for (const locale of DOCS_LOCALES) {
      if (locale === "en-US") continue;
      const bundle = bundles.loadGuideI18n(locale, "comparison", slug);
      for (const [app, source] of Object.entries(speedNotes)) {
        const id = `cmp:${slug}:speed[${app}]`;
        if (!bundles.resolveUnit(bundle, id, source))
          stale.push(locale + "/" + id);
      }
    }
  }
  expect(stale).toEqual([]);
});

it("requires a current local explanation for a grade borrowed from another comparison", async () => {
  const slug = "lucidchart";
  const locale = "de-DE";
  const source = bundles.loadGuideI18n(locale, "comparison", slug);
  assert(source);
  const key = "cmp:lucidchart:speed[Excalidraw]";
  const note = comparisonBundleInput(slug).speedNotes.Excalidraw;
  assert(typeof note === "string" && note.length > 0);
  const translated = "Der Test verglich Excalidraw mit tldraw.";
  async function read(h: string) {
    const spy = vi.spyOn(bundles, "loadGuideI18n").mockReturnValueOnce({
      ...source,
      [key]: { h, t: translated },
    });
    try {
      const page = await loader({
        params: { slug, locale },
        request: new Request(
          "https://www.agent-native.com/de-de/apps/alternatives/lucidchart/",
        ),
      });
      assert("title" in page);
      const row = page.scores?.find((item) => item.id === "excalidraw");
      assert(row);
      return { row, notes: page.translatedSpeedNotes };
    } finally {
      spy.mockRestore();
    }
  }
  const visible = await read(bundles.sourceHash(note));
  expect(visible.row.performance).toBe(100);
  expect(visible.notes).toContain("Excalidraw: " + translated);
  const hidden = await read("stale");
  expect(hidden.row.performance).toBeNull();
  expect(hidden.notes).not.toContain("Excalidraw: " + translated);
});

// oracle-change: Notion’s grades carry no note now that it was timed itself, so Arc’s apps do the job here.
it("shares one translated explanation between the apps it covers", async () => {
  const page = await loader({
    params: { slug: "arc", locale: "de-DE" },
    request: new Request(
      "https://www.agent-native.com/de-de/apps/alternatives/arc/",
    ),
  });
  assert("title" in page);
  const shared = page.scores?.filter(
    (row) => row.id === "zen" || row.id === "brave",
  );
  assert(shared?.length === 2);
  const notes = shared.map((row) =>
    "performanceNote" in row ? row.performanceNote : undefined,
  );
  const note = notes[0];
  assert(typeof note === "string" && note.length > 0);
  expect(notes[1]).toBe(note);
  const lines = page.translatedSpeedNotes.filter((line) => line.includes(note));
  expect(lines).toHaveLength(1);
  expect(lines[0]).toContain("Zen");
  expect(lines[0]).toContain("Brave");
});

it("resolves feature tables and keeps speed grades on translated reviews with current notes", async () => {
  for (const review of reviews) {
    const english = await loadLocalizedReview("en-us", review.id);
    assert(english);
    for (const locale of DOCS_LOCALES) {
      if (locale === "en-US") continue;
      const result = await loadLocalizedReview(locale.toLowerCase(), review.id);
      assert(result);
      const names = "featureNames" in result ? result.featureNames : undefined;
      expect(names?.length ?? 0).toBeGreaterThan(0);
      const table = gradeCoverage([
        appValues(guideScore(result.score)),
        originalValues(result.originalScores),
      ]);
      expect(table.shown[3]).toBe(
        english.originalScores.performance !== null ||
          english.score.performance !== null,
      );
      for (const key of ["score", "originalScores"] as const) {
        const label = locale + "/" + review.id + "/" + key;
        expect({ [label]: result[key].performance }).toEqual({
          [label]: english[key].performance,
        });
        const source = english[key];
        if (!("performanceNote" in source) || !source.performanceNote) continue;
        const row = result[key];
        const note = "performanceNote" in row ? row.performanceNote : undefined;
        expect(note).toBeTruthy();
        expect(note).not.toBe(source.performanceNote);
      }
    }
  }
}, 60000);

it("hides a review speed grade when its comparison note is stale", async () => {
  const load = bundles.loadGuideI18n;
  const key = "cmp:lightroom:trial.gn[LightCraft]";
  const spy = vi
    .spyOn(bundles, "loadGuideI18n")
    .mockImplementation((locale, kind, slug) => {
      const bundle = load(locale, kind, slug);
      return kind === "comparison" && slug === "lightroom"
        ? { ...bundle, [key]: { h: "stale", t: "Veraltet" } }
        : bundle;
    });
  try {
    const page = await loadLocalizedReview("de-de", "lightcraft");
    assert(page);
    expect(page.score.performance).toBeNull();
    // oracle-change: The Immich note moved into the method. LightCraft still has a separate grade note.
    const english = await loadLocalizedReview("en-us", "lightcraft");
    assert(english);
    // oracle-change: The December 31 rerun of the four photo editors is published.
    expect(english.score.performance).toBeCloseTo(9.87284, 4);
    expect(page.score).toMatchObject({
      overallPerformance: english.score.performance,
    });
  } finally {
    spy.mockRestore();
  }
});

it("explains the separate Univer grade and links to the original test in each language", async () => {
  for (const locale of DOCS_LOCALES) {
    if (locale === "en-US") continue;
    const segment = locale.toLowerCase();
    const page = await loadLocalizedReview(segment, "univer");
    assert(page && "translatedSpeedNotes" in page);
    const csv = page.grid?.rows.find((row) => row.id === "csv");
    const translated = bundles.loadGuideI18n(locale, "review", "univer")?.[
      "rev:univer:note:csv"
    ];
    assert(translated);
    expect(csv?.note).toBe(translated.t);
    // oracle-change: Univer was retimed against GridCraft on a Mac.
    // oracle-change: Univer Sheets keeps the grade from its own test with GridCraft.
    // oracle-change: Univer Sheets was rerun within 15% of GridCraft, so it’s on Google Sheets’ scale.
    // oracle-change: The December 30 rerun stops each clock when every visible result cell has updated.
    // oracle-change: One Mac test on December 30 and 31 times all four apps on the Google Sheets page.
    expect(page.score.performance).toBeCloseTo(4.986, 2);
    expect(page.translatedSpeedNotes).toEqual([]);
    assert("performanceNote" in page.score);
    expect(page.score.performanceNote).toBeTruthy();
    expect(page.score.performanceHref).toBe(
      "/apps/alternatives/google-sheets/#performance",
    );
    expect(page.originalSpeedHref).toBe(
      "/" + segment + "/apps/alternatives/excel/#performance",
    );
    const rendered = await loadLocalizedReview(segment, "hyperframes");
    assert(rendered);
    // oracle-change: The December 30 run grades two opens and two renders.
    expect(rendered.score.performance).toBeCloseTo(53.81, 2);
    expect(rendered.score).not.toHaveProperty("performanceNote");
  }
});

it("keeps a feature row but hides its note when the translation is stale", async () => {
  const source = bundles.loadGuideI18n("de-DE", "comparison", "notion");
  assert(source);
  const spy = vi.spyOn(bundles, "loadGuideI18n").mockReturnValueOnce({
    ...source,
    "cmp:notion:row:relations.note": { h: "stale", t: "Old note" },
  });
  try {
    const page = await loader({
      params: { slug: "notion", locale: "de-DE" },
      request: new Request(
        "https://www.agent-native.com/de-de/apps/alternatives/notion/",
      ),
    });
    assert("title" in page);
    const row = page.fieldwork?.grid?.rows.find(
      (item) => item.id === "relations",
    );
    assert(row);
    expect(row.note).toBeUndefined();
    expect(row.sources.length).toBeGreaterThan(0);
  } finally {
    spy.mockRestore();
  }
});

it("keeps every test note current in every comparison catalog", () => {
  const stale: string[] = [];
  for (const { slug } of alternatives) {
    const { trial, additionalTrials } = comparisonBundleInput(slug);
    for (const locale of DOCS_LOCALES) {
      if (locale === "en-US") continue;
      const bundle = bundles.loadGuideI18n(locale, "comparison", slug);
      walkGuideData({ slug, trial, additionalTrials }, (id, source) => {
        if (!bundles.resolveUnit(bundle, id, source))
          stale.push(locale + "/" + id);
        return source;
      });
    }
  }
  expect(stale).toEqual([]);
});
