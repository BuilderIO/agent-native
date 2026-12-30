import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  lucidchartMacTrial,
  lucidchartTrial,
} from "../components/store-site/guides/lucidchart-performance";
import {
  substance3dPainterLinuxTrial,
  substance3dPainterTrial,
} from "../components/store-site/guides/substance-3d-painter-performance";
import { alternatives } from "../components/store-site/store-alternatives-data";
import { ApartGrades } from "../components/store-site/store-fieldwork";
import { guideScore } from "../components/store-site/store-file-results";
import {
  appValues,
  gradeCoverage,
  gradeNotesMarkdown,
  originalValues,
  retimingFor,
  retimings,
} from "../components/store-site/store-scoring";
import { guideScores } from "./store-report.server";

function page(slug: string) {
  const guide = alternatives.find((entry) => entry.slug === slug);
  if (!guide) throw new Error(`No alternatives page: ${slug}`);
  const scores = guideScores(guide);
  return [
    originalValues(scores.originalScores),
    ...scores.rows.map((row) => appValues(guideScore(row))),
  ];
}
const noted = (slug: string) =>
  Object.fromEntries(
    page(slug).flatMap(({ name, cells }) =>
      cells[2]?.retiming ? [[name, cells[2].retiming]] : [],
    ),
  );

describe("notes on speed tests we’re timing again", () => {
  it("goes beside the grades from those tests only", () => {
    // oracle-change: The December 30 retiming of how OpenClaw and Hermes Agent start is published, so neither carries a note.
    expect(noted("manus")).toEqual({});
    expect(noted("lucidchart")).toEqual({
      Lucidchart: "export",
      "draw.io": "export",
    });
    expect(noted("google-sheets")).toEqual({
      "Google Sheets": "spreadsheet",
      "LibreOffice Calc": "spreadsheet",
      "Univer Sheets": "spreadsheet",
    });
    expect(noted("google-photos")).toMatchObject({
      "Google Photos": "photos",
      Immich: "photos",
    });
    expect(noted("powerpoint")).toMatchObject({
      "Microsoft PowerPoint": "open",
      DeckCraft: "open",
    });
    expect(noted("photoshop")).toMatchObject({
      "Adobe Photoshop": "psd",
      Compositor: "psd",
      PhotoCraft: "psd",
      GIMP: "psd",
    });
    // TextureCraft’s table grade there comes from the Mac test against Painter.
    expect(noted("substance-3d-painter")).toEqual({ ArmorPaint: "painting" });
    expect(noted("figma")).toMatchObject({
      Figma: "viewing",
      FigCraft: "viewing",
    });
    expect(noted("pitch")).toMatchObject({
      Pitch: "slides",
      "Open Slide": "slides",
      DeckCraft: "slides",
    });
    // Calc’s grade here is from opening, pasting and saving.
    expect(noted("excel")).toEqual({ "Univer Sheets": "spreadsheet" });
  });

  it("says each note once under the table’s text edition", () => {
    for (const [slug, key] of [
      ["lucidchart", "export"],
      ["google-sheets", "spreadsheet"],
      ["excel", "spreadsheet"],
      ["substance-3d-painter", "painting"],
      ["figma", "viewing"],
      ["pitch", "slides"],
    ] as const) {
      const notes = gradeNotesMarkdown(gradeCoverage(page(slug)));
      expect(notes.split(retimings[key].note)).toHaveLength(2);
    }
  });

  it("goes beside the Linux painting test’s own grades", () => {
    const html = (trial: typeof lucidchartTrial) =>
      renderToStaticMarkup(createElement(ApartGrades, { trial }));
    expect(html(substance3dPainterLinuxTrial)).toContain("<p");
    expect(retimingFor(substance3dPainterLinuxTrial, "Material Maker")).toBe(
      undefined,
    );
    expect(html(substance3dPainterTrial)).not.toContain("<p");
  });

  it("leaves draw.io’s separate seating chart grade without one", () => {
    const html = (trial: typeof lucidchartTrial) =>
      renderToStaticMarkup(createElement(ApartGrades, { trial }));
    expect(html(lucidchartMacTrial)).toContain("<p");
    expect(html(lucidchartTrial)).not.toContain("<p");
  });
});
