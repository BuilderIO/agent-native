import { expect, it } from "vitest";

import {
  communitySample,
  pilotIds,
} from "../components/store-site/store-community-data";
import { storeFieldwork } from "./store-fieldwork.server";
import { storeReport } from "./store-report.server";

const { overall, categories, comparisons } = storeReport();

it("counts each alternative separately and locates the original on either side of a grid", () => {
  // Figma is in the second column. Its nine supported rows give two sets
  // of nine checks, even when both alternatives support the same task.
  expect(comparisons.find((item) => item.slug === "figma")).toMatchObject({
    alternatives: ["FigCraft", "OpenPencil"],
    supported: 12,
    partial: 5,
    missing: 1,
    unknown: 0,
  });
  // Miro is in the first column. Excalidraw's layout mod is partial.
  expect(comparisons.find((item) => item.slug === "miro")).toMatchObject({
    alternatives: ["Excalidraw", "Mermaid Live Editor"],
    supported: 7,
    partial: 3,
    missing: 4,
    unknown: 0,
  });
});

it("covers every guide once, including unverified cells and the four pilot matrices", () => {
  expect(new Set(comparisons.map((row) => row.slug)).size).toBe(56);
  expect(overall.guides).toBe(comparisons.length);
  for (const field of ["supported", "partial", "missing", "unknown"] as const) {
    expect(categories.reduce((n, row) => n + row[field], 0)).toBe(
      overall[field],
    );
    expect(comparisons.reduce((n, row) => n + row[field], 0)).toBe(
      overall[field],
    );
  }
  expect(overall).toMatchObject({
    // oracle-change: Quick Compare adds two mod comparisons. CodeEdit extensions are partial and Compositor lacks ATN playback and UXP panels.
    supported: 345,
    partial: 62,
    // oracle-change: The local Store edition cannot connect to Plainspace for team assignments.
    missing: 66,
    unknown: 7,
  });
});

it("counts each product sample once, while keeping issue-only feedback out of the two-sided summary", () => {
  // oracle-change: New desktop audio reports replace iPad coverage in the Sibelius counts.
  // FilmCraft appears in three guides. MailCraft has only issue reports,
  // and the other communications alternatives have no qualifying sample.
  expect(
    categories.find((row) => row.name === "Audio and video"),
  ).toMatchObject({ products: 15, reports: 586 });
  expect(categories.find((row) => row.name === "Communication")).toMatchObject({
    // oracle-change: Seven additional Superhuman reports clear the desktop review.
    reports: 180,
    alternativeFeedback: { products: 0, positive: 0, mixed: 0, negative: 0 },
  });
  expect(overall).toMatchObject({
    products: 113,
    // oracle-change: Include 38 more editor, office, mail and analytics experiences, excluding a modified GridCraft build.
    // oracle-change: Add 12 InDesign and four Audition reports from distinct accounts.
    reports: 4745,
    positive: 1747,
    mixed: 939,
    negative: 2059,
  });
  for (const row of [overall, ...categories])
    expect(row.positive + row.mixed + row.negative).toBe(row.reports);
});

it("uses the same warmed CSV workload and DBeaver baseline in both database guides", () => {
  const { csvExports } = storeReport();
  const first = csvExports.at(0),
    second = csvExports.at(1);
  if (!first || !second) throw new Error("Missing database guide");
  expect(first.runs.find((r) => r.app === "DBeaver")).toEqual(
    second.runs.find((r) => r.app === "DBeaver"),
  );
  const runs = csvExports.flatMap((g) => g.runs);
  expect(new Set(runs.map((r) => r.app))).toEqual(
    new Set(["DataGrip", "DBeaver", "TablePlus"]),
  );
  for (const run of runs) {
    expect(run.tasks).toHaveLength(1);
    expect(run.tasks[0]?.task).toBe("Save a 20-row CSV after confirmation");
    expect(run.tasks[0]?.ms).toHaveLength(3);
  }
});

it("keeps the local OpenClaw edition distinct from upstream automation and names the tested FilmCraft export", () => {
  expect(
    storeFieldwork("en-US", "manus")?.grid?.rows.find(
      (r) => r.id === "scheduled-reports",
    )?.values,
  ).toEqual(["verified", "missing"]);
  expect(
    storeFieldwork("en-US", "capcut")?.grid?.rows.find(
      (r) => r.id === "h264-mp4-export",
    )?.values,
  ).toEqual(["verified", "partial"]);
});

it("uses the same feedback counts, links and takeaways when a product has a dedicated study", () => {
  const names = new Set<string>();
  for (const { slug } of comparisons) {
    for (const sample of storeFieldwork("en-US", slug)?.feedback ?? []) {
      const id = pilotIds[sample.name];
      if (!id) continue;
      const { sources, href, praise, criticism } = communitySample(id);
      expect(sample).toMatchObject({
        sources,
        href,
        takeaway: praise + " " + criticism,
      });
      names.add(sample.name);
    }
  }
  expect(names).toEqual(
    new Set([
      "Compositor",
      "Zed",
      "Mermaid Live Editor",
      "PhotoCraft",
      "Excalidraw",
    ]),
  );
});

it("identifies eligible audio and video products and separates chart reports from the broader collection", () => {
  const audio = categories.find((c) => c.name === "Audio and video");
  // oracle-change: Audacity and MuseScore join FilmCraft with sufficient firsthand feedback.
  // oracle-change: Four more Audition reports passed the desktop review.
  expect(audio?.reports).toBe(586);
  expect(audio?.alternativeFeedback).toMatchObject({
    products: 3,
    soleProduct: "",
    positive: 48,
    mixed: 36,
    negative: 50,
  });
  for (const row of [...categories, overall]) {
    for (const side of [row.originalFeedback, row.alternativeFeedback]) {
      expect(Boolean(side.soleProduct)).toBe(side.products === 1);
    }
  }
});

it("requires one alternative to cover the whole checklist and separates uncertain results", () => {
  const { outcomes } = storeReport();
  // oracle-change: The Todoist comparison now has a confirmed team assignment gap.
  expect(outcomes).toEqual({ covered: 17, compromise: 39, unclear: 0 });
  expect(
    comparisons
      .filter((c) => c.outcome === "unclear")
      .map((c) => c.slug)
      .sort(),
  ).toEqual([]);
  expect(comparisons.find((row) => row.slug === "todoist")?.outcome).toBe(
    "compromise",
  );
  expect(comparisons.flatMap((c) => c.byApp)).toHaveLength(73);
  for (const row of comparisons) {
    expect(row.byApp.map((item) => item.app)).toEqual(row.alternatives);
    for (const key of ["supported", "partial", "missing", "unknown"] as const)
      expect(row.byApp.reduce((sum, item) => sum + item[key], 0)).toBe(
        row[key],
      );
  }
});

it("splits the eligible feedback by forum without counting recurring products twice", () => {
  // oracle-change: Both sides now qualify in the Audition and Amplitude comparisons.
  expect(storeReport().pairedGuides).toBe(30);
  expect(overall.forums).toEqual([
    {
      label: "Hacker News",
      // oracle-change: Add the eligible note, editor, OpenClaw and Pixelmator reports once per product.
      original: { positive: 914, total: 2010 },
      alternative: { positive: 508, total: 993 },
    },
    {
      label: "Reddit",
      original: { positive: 71, total: 175 },
      alternative: { positive: 109, total: 300 },
    },
  ]);
});
