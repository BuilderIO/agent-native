import { assert, expect, it, vi } from "vitest";

import { alternatives } from "../components/store-site/store-alternatives-data";
import { loader } from "../routes/apps.alternatives.$slug";
import { comparisonBundleInput } from "./comparison-bundle.server";
import { walkGuideData } from "./guides-i18n-walk";
import * as bundles from "./guides-i18n.server";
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

it("requires a current local explanation for a grade borrowed from another comparison", async () => {
  const slug = "miro";
  const locale = "de-DE";
  const source = bundles.loadGuideI18n(locale, "comparison", slug);
  assert(source);
  const key = "cmp:miro:speed[Excalidraw]";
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
          "https://www.agent-native.com/de-de/apps/alternatives/miro/",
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

it("shares one translated explanation between the apps it covers", async () => {
  const page = await loader({
    params: { slug: "photoshop", locale: "de-DE" },
    request: new Request(
      "https://www.agent-native.com/de-de/apps/alternatives/photoshop/",
    ),
  });
  assert("title" in page);
  const shared = page.scores?.filter(
    (row) => row.id === "photocraft" || row.id === "compositor",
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
  expect(lines[0]).toContain("PhotoCraft");
  expect(lines[0]).toContain("Compositor");
});
