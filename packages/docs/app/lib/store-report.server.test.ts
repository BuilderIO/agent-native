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
    missing: 65,
    unknown: 8,
  });
});

it("counts each product sample once, while keeping issue-only feedback out of the two-sided summary", () => {
  // oracle-change: Added 39 Premiere Pro and 43 Final Cut Pro reports, counted once per product.
  // FilmCraft appears in three guides. MailCraft has only issue reports,
  // and the other communications alternatives have no qualifying sample.
  expect(
    categories.find((row) => row.name === "Audio and video"),
  ).toMatchObject({ products: 15, reports: 509 });
  expect(categories.find((row) => row.name === "Communication")).toMatchObject({
    // oracle-change: 18 additional desktop Outlook experiences.
    reports: 120,
    alternativeFeedback: { products: 0, positive: 0, mixed: 0, negative: 0 },
  });
  expect(overall).toMatchObject({
    products: 113,
    // oracle-change: 340 new reports across 12 products, including StackEdit once across two guides.
    reports: 4141,
    positive: 1507,
    mixed: 769,
    negative: 1865,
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
  // oracle-change: The 82 additional video reports cover the original editors.
  expect(audio?.reports).toBe(509);
  expect(audio?.alternativeFeedback).toMatchObject({
    products: 1,
    soleProduct: "FilmCraft",
    positive: 12,
    mixed: 7,
    negative: 25,
  });
  for (const row of [...categories, overall]) {
    for (const side of [row.originalFeedback, row.alternativeFeedback]) {
      expect(Boolean(side.soleProduct)).toBe(side.products === 1);
    }
  }
});

it("requires one alternative to cover the whole checklist and separates uncertain results", () => {
  const { outcomes } = storeReport();
  // oracle-change: StackEdit stores Markdown tables, resolving the Notion database gap.
  expect(outcomes).toEqual({ covered: 17, compromise: 38, unclear: 1 });
  expect(
    comparisons
      .filter((c) => c.outcome === "unclear")
      .map((c) => c.slug)
      .sort(),
  ).toEqual(["todoist"]);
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
  // oracle-change: StackEdit now qualifies alongside both Notion and Typora.
  expect(storeReport().pairedGuides).toBe(26);
  expect(overall.forums).toEqual([
    {
      label: "Hacker News",
      // oracle-change: 239 new original reports and 112 eligible alternative reports including StackEdit’s prior 12.
      original: { positive: 761, total: 1652 },
      alternative: { positive: 424, total: 787 },
    },
    {
      label: "Reddit",
      original: { positive: 71, total: 175 },
      alternative: { positive: 91, total: 255 },
    },
  ]);
});
