import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  lucidchartMacTrial,
  lucidchartTrial,
} from "../components/store-site/guides/lucidchart-performance";
import { alternatives } from "../components/store-site/store-alternatives-data";
import { ApartGrades } from "../components/store-site/store-fieldwork";
import { guideScore } from "../components/store-site/store-file-results";
import { gradePanels } from "../components/store-site/store-grade-preview";
import { originalGrades } from "../components/store-site/store-grade-table";
import {
  appValues,
  gradeCoverage,
  gradeNotesMarkdown,
  originalValues,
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

describe("notes on limits of speed tests", () => {
  it("goes beside the grades from those tests only", () => {
    // oracle-change: Seven more tests are being timed again, and two calendars have their month job redone.
    // oracle-change: No retest is running or booked, so each note names its test’s own limit.
    const noteFor = (key: keyof typeof retimings, ...apps: string[]) =>
      Object.fromEntries(apps.map((app) => [app, key]));
    // oracle-change: The December 30 Finder test is published, so its note is gone.
    expect(noted("finder")).toEqual({});
    expect(noted("final-cut-pro")).toEqual(
      noteFor("halfSize", "Final Cut Pro", "Kdenlive", "FilmCraft", "Shotcut"),
    );
    // oracle-change: The December 31 rerun of the Premiere Pro test is published, so its note is gone.
    expect(noted("premiere-pro")).toEqual({});
    // oracle-change: The December 30 video editor retiming is published, so its note is gone, on FilmCraft’s web grade too.
    expect(noted("capcut")).toEqual({});
    // oracle-change: The December 30 retiming of the three image compressors is published.
    expect(noted("tinypng")).toEqual({});
    // oracle-change: The December 31 hosted calendar rerun is published, so its note is gone.
    expect(noted("google-calendar")).toEqual({});
    // oracle-change: The audio note reports the held one-Mac check beside the published grades.
    expect(noted("audition")).toEqual(
      noteFor("audio", "Adobe Audition", "Audacity", "SoundCraft"),
    );
    // oracle-change: The December 30 drawing test is published, so its note is gone.
    expect(noted("illustrator")).toEqual({});
    // oracle-change: The December 31 RAW photo test and the three-app PowerPoint test are published.
    expect(noted("lightroom")).toEqual({});
    expect(noted("typora")).toEqual({});
    expect(noted("pixelmator")).toEqual({});
    // oracle-change: The December 30 retiming of how OpenClaw and Hermes Agent start is published, so neither carries a note.
    expect(noted("manus")).toEqual({});
    // oracle-change: The December 30 retiming of Lucidchart and draw.io is published.
    expect(noted("lucidchart")).toEqual({});
    // oracle-change: One Mac test on December 30 and 31 times all four apps on the Google Sheets page.
    expect(noted("google-sheets")).toEqual({});
    // oracle-change: The December 31 rerun of Google Photos and Immich is published, so neither carries a note.
    expect(noted("google-photos")).toEqual({});
    // oracle-change: The December 30 rerun of PowerPoint, DeckCraft and Open Slide is published.
    expect(noted("powerpoint")).not.toHaveProperty("Microsoft PowerPoint");
    expect(noted("powerpoint")).not.toHaveProperty("DeckCraft");
    // oracle-change: The Google Slides run was read again, so it no longer carries a note.
    expect(noted("powerpoint")).not.toHaveProperty("Google Slides");
    expect(noted("powerpoint")).not.toHaveProperty("Open Slide");
    // The December 30 retiming of these four is published.
    expect(noted("photoshop")).toEqual({});
    // TextureCraft’s table grade there comes from the Mac test against Painter.
    // oracle-change: The December 30 Linux rerun of ArmorPaint is published.
    expect(noted("substance-3d-painter")).toEqual({});
    // oracle-change: The Dec 30 viewing retiming is published.
    expect(noted("figma")).not.toHaveProperty("Figma");
    expect(noted("figma")).not.toHaveProperty("FigCraft");
    // oracle-change: The December 31 rerun of the three slide apps is published.
    expect(noted("pitch")).toEqual({});
    // oracle-change: The December 30 retiming of the four spreadsheet apps is published.
    // oracle-change: One Mac test on December 30 and 31 times all four apps on the Google Sheets page.
    expect(noted("excel")).toEqual({});
  });

  it("leaves the audio grades as published", () => {
    expect(
      Object.fromEntries(
        page("audition").map(({ name, cells }) => [
          name,
          Number(cells[2]?.value).toFixed(1),
        ]),
      ),
    ).toMatchObject({
      "Adobe Audition": "97.7",
      Audacity: "92.8",
      SoundCraft: "43.3",
    });
  });

  it("says each note once under the table’s text edition", () => {
    // oracle-change: The video editors’ note is now about half-size recordings.
    for (const [slug, key] of [["final-cut-pro", "halfSize"]] as const) {
      const notes = gradeNotesMarkdown(gradeCoverage(page(slug)));
      expect(notes.split(retimings[key].note)).toHaveLength(2);
    }
  });

  it("stays in the panel of a letter that comes from another test", () => {
    const guide = alternatives.find((entry) => entry.slug === "excel");
    if (!guide) throw new Error("No alternatives page: excel");
    const scores = guideScores(guide);
    const row = scores.rows.find(({ app }) => app === "Univer Sheets");
    if (!row?.performanceHref) throw new Error("Univer’s letter moved");
    const base = originalGrades(
      row.app,
      row.app,
      "",
      scores.originalScores,
      "reports-univer",
    );
    const product = {
      ...base,
      cells: base.cells.map((cell, i) =>
        i === 2
          ? {
              ...cell,
              value: row.performance,
              performanceHref: row.performanceHref,
              // Borrowed letters have none today, so give this one a note.
              retiming: "audio" as const,
            }
          : cell,
      ),
    };
    const panel = gradePanels({ product, products: [product] }).find(
      ({ label }) => label === "Performance",
    );
    // Without a language provider the note reads as its key’s name.
    expect(
      renderToStaticMarkup(createElement("div", null, panel?.panel)),
      // oracle-change: The audio note has a new key.
    ).toContain("Note audio check");
  });

  it("leaves draw.io’s separate seating chart grade without one", () => {
    const html = (trial: typeof lucidchartTrial) =>
      renderToStaticMarkup(createElement(ApartGrades, { trial }));
    // oracle-change: The December 30 retiming replaced the export note there.
    expect(html(lucidchartMacTrial)).not.toContain("<p");
    expect(html(lucidchartTrial)).not.toContain("<p");
  });
});
