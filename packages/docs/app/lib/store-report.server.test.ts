import { expect, it } from "vitest";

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
    supported: 345,
    partial: 45,
    missing: 24,
    unknown: 63,
  });
});

it("counts each product sample once, while keeping issue-only feedback out of the two-sided summary", () => {
  // FilmCraft appears in three guides. MailCraft has only issue reports,
  // and the other communications alternatives have no qualifying sample.
  expect(
    categories.find((row) => row.name === "Audio and video"),
  ).toMatchObject({ products: 15, reports: 320 });
  expect(categories.find((row) => row.name === "Communication")).toMatchObject({
    reports: 103,
    alternativeFeedback: { products: 0, positive: 0, mixed: 0, negative: 0 },
  });
  expect(overall).toMatchObject({
    products: 113,
    reports: 2735,
    positive: 1081,
    mixed: 440,
    negative: 1214,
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
