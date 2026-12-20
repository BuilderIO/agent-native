// @vitest-environment jsdom
import { ok } from "node:assert/strict";
import { readFileSync } from "node:fs";

import { fireEvent, render, cleanup } from "@testing-library/react";
import { it, expect, afterEach } from "vitest";

import { alternatives } from "./store-alternatives-data";
import { DiagramPerformance } from "./store-diagram-timing";
import { groupReport } from "./store-group-report-data";
import { FeatureReport } from "./store-photo-report";

afterEach(cleanup);
it.each(["vs-code", "miro"])(
  "keeps the %s comparison aligned with its sources",
  (slug) => {
    const report = groupReport(slug);
    const guide = alternatives.find((x) => x.slug === slug);
    ok(report);
    ok(guide);

    expect(report.apps.slice(1).sort()).toEqual(
      guide.apps.map((x) => x.name).sort(),
    );
    for (const row of report.rows) {
      expect(row.values).toHaveLength(report.apps.length);
      expect(row.sources).toHaveLength(report.apps.length);
      row.sources.forEach((url, i) => {
        const source = url
          ? new URL(url, "https://www.agent-native.com").protocol
          : row.values[i];
        expect(source).toBe(url ? "https:" : "unknown");
      });
    }
    const view = render(<FeatureReport slug={slug} guide={guide} />);
    expect(view.queryByRole("combobox")).toBeNull();
    for (const name of report.apps)
      expect(view.getByRole("columnheader", { name })).toBeTruthy();

    expect(view.getByRole("region").className).toContain("overflow-x-auto");
    const first = report.rows.at(0);
    ok(first);
    const row = view.getByText(first.note).closest("tr");
    ok(row);
    expect(row.hidden).toBe(true);
    fireEvent.click(view.getByText("See the full report"));
    expect(row.hidden).toBe(false);
    fireEvent.click(view.getByText("Show summary"));
    expect(row.hidden).toBe(true);
  },
);
it("links the Miro report to Tidy diagram", () => {
  const guide = alternatives.find((x) => x.slug === "miro");
  ok(guide);
  const view = render(<FeatureReport slug="miro" guide={guide} />);
  expect(
    view.getByRole("link", { name: /Tidy diagram/ }).getAttribute("href"),
  ).toBe("/apps/mods/excalidraw-tidy-diagram/");
});
it.each(["figma", "photoshop"])(
  "opens every %s note and collapses one without losing the others",
  (slug) => {
    const view = render(<FeatureReport slug={slug} />);
    fireEvent.click(view.getByText("See the full report"));
    const buttons = view.container.querySelectorAll(
      "tbody th button[aria-expanded=true]",
    );
    expect(buttons.length).toBeGreaterThan(5);
    fireEvent.click(buttons.item(0));
    expect(
      view.container.querySelectorAll("tbody th button[aria-expanded=true]"),
    ).toHaveLength(buttons.length - 1);
  },
);
it("shows the median of successful SVG exports after the warmup", () => {
  const { tests } = JSON.parse(
    readFileSync("public/store-preview/samples/diagram-export.json", "utf8"),
  ) as {
    tests: {
      count: number;
      mode: string;
      edit: boolean;
      runs: {
        tool: string;
        warmup: boolean;
        valid: boolean;
        labels: number;
        colored?: number;
        ms: number;
      }[];
    }[];
  };
  const view = render(<DiagramPerformance />);
  // oracle-change: First render and reopening a saved file are now separate measurements.
  expect(tests).toHaveLength(7);
  for (const test of tests)
    for (const app of ["Mermaid", "Excalidraw"]) {
      const times = test.runs
        .filter((x) => !x.warmup && x.tool === app)
        .map((x) => {
          expect(x.valid).toBe(true);
          expect(x.labels).toBe(test.count);
          expect(!test.edit || x.colored === test.count).toBe(true);
          return x.ms;
        })
        .sort((a, b) => a - b);
      expect(times).toHaveLength(12);
      // oracle-change: The chart keeps the largest warmed export and the three 127-shape workflows.
      if (test.mode === "render" && !test.edit && test.count !== 255) continue;
      const lower = times.at(5);
      const upper = times.at(6);
      ok(lower !== undefined && upper !== undefined);
      expect(
        view.getByText(Number(((lower + upper) / 2).toFixed(2)) + " ms"),
      ).toBeTruthy();
    }
});

// oracle-change: forum samples are side by side. Individual reports live in the linked evidence.
it.each(["photocraft", "figcraft", "miro", "vs-code"])(
  "keeps both forums visible with separate source links for %s",
  async (app) => {
    const { CommunityReports } = await import("./store-community");
    const view = render(<CommunityReports app={app} />);
    expect(view.getByText("Last updated December 2026")).toBeTruthy();
    for (const card of view.getAllByRole("article")) {
      const links = card.querySelectorAll("a");
      expect(links[0]?.href).toMatch(/#hacker-news$/);
      expect(links[1]?.href).toMatch(/#reddit$/);
      expect(card.closest("details")).toBeNull();
    }
  },
);
it("checks figcraft community evidence", async () => {
  const { CommunityReports } = await import("./store-community");
  const view = render(<CommunityReports app="figcraft" />);
  expect(
    view.getByRole("link", {
      name: /FigCraft · Reddit · 15 Positive, 5 Mixed, 5 Negative/,
    }),
  ).toBeTruthy();
});

it("checks vs-code community evidence", async () => {
  const { CommunityReports } = await import("./store-community");
  const view = render(<CommunityReports app="vs-code" />);
  expect(view.getByText("No firsthand reports")).toBeTruthy();
  expect(
    view.getByRole("link", {
      name: /Zed · Reddit · 12 Positive, 17 Mixed, 20 Negative/,
    }),
  ).toBeTruthy();
});

it("checks photocraft community evidence", async () => {
  const { CommunityReports } = await import("./store-community");
  const view = render(<CommunityReports app="photocraft" />);
  expect(
    view.getByRole("link", {
      name: /PhotoCraft · Reddit · 30 Positive, 19 Mixed, 28 Negative/,
    }),
  ).toBeTruthy();
  // oracle-change: Source concentration and scoring rules now live in the linked method.
  expect(
    view.getByText("Methodology and sources").getAttribute("href"),
  ).toContain("/community/december/README.md");
  expect(view.queryByText(/66 of 77 Reddit reports/)).toBeNull();
  expect(
    view.getByRole("link", {
      name: /PhotoCraft · Hacker News · 17 Positive, 3 Mixed, 8 Negative/,
    }),
  ).toBeTruthy();
  expect(
    view.getByRole("link", {
      name: /Photoshop · Reddit · 25 Positive, 3 Mixed, 13 Negative/,
    }),
  ).toBeTruthy();
});

it("keeps the launch endpoint distinct from open file timings", async () => {
  const { EditorTiming } = await import("./store-editor-timing");
  const view = render(<EditorTiming />);
  for (const ms of ["80.85", "127.22", "8.45", "2.07"])
    expect(view.getByText(ms + " ms")).toBeTruthy();
  expect(view.getByText("416.46 ms")).toBeTruthy();
  expect(view.getByText("868.06 ms")).toBeTruthy();
  expect(
    // oracle-change: the launch endpoint and large-file results are visible at first glance.
    view.getByText("10 MiB · May still be loading").closest("details"),
  ).toBeNull();
  expect(view.getByText("169.59 ms")).toBeTruthy();
  for (const value of ["27.21", "121.45", "257.14", "66.68", "214.73"])
    expect(view.getByText(value + " ms").closest("details")).toBeNull();
});

it("tracks the current section while reading a comparison", async () => {
  const { SectionNav } = await import("./store-alternatives");
  const view = render(
    <>
      <SectionNav pair />
      <section id="differences" />
      <section id="matrix" />
    </>,
  );
  let y = 500;
  const matrix = view.container.querySelector("#matrix");
  ok(matrix);
  matrix.getBoundingClientRect = () => new DOMRect(0, y, 0, 0);

  fireEvent.scroll(window);
  expect(view.getByText("Where they differ").getAttribute("aria-current")).toBe(
    "location",
  );
  y = 128;
  fireEvent.scroll(window);
  expect(view.getByText("Features").getAttribute("aria-current")).toBe(
    "location",
  );
  expect(view.getByText("Where they differ").hasAttribute("aria-current")).toBe(
    false,
  );
});

it("shows what the PSD and Figma import timings measure", async () => {
  const { PhotoTiming, ImportTiming } = await import("./store-editor-timing");
  const photo = render(<PhotoTiming />);
  expect(photo.getByText("59.7 ms")).toBeTruthy();
  expect(photo.getByText(/42.9[67] ms/)).toBeTruthy();
  expect(photo.getByText(/Photoshop opened a local file/)).toBeTruthy();
  photo.unmount();
  const design = render(<ImportTiming />);
  expect(
    design.getByText("OpenPencil core", { selector: "figcaption span" }),
  ).toBeTruthy();
  expect(
    design.getByText("Figma web", { selector: "figcaption span" }),
  ).toBeTruthy();
  expect(design.getByText("394.5 ms")).toBeTruthy();
  for (const value of ["37.7 ms", "1.3 ms"])
    expect(design.getByText(value).closest("details")).toBeNull();
  expect(design.getByText("Last updated December 2026")).toBeTruthy();
});

it("distinguishes the tested button handoff from full design system support", async () => {
  const { featureReport } = await import("./store-photo-report-data");
  const rows = featureReport("figma")?.rows;
  ok(rows);
  for (const id of ["layout", "components", "inspection", "libraries", "fig"]) {
    const row = rows.find((item) => item.id === id);
    ok(row);
    // oracle-change: Both importers ran the corpus and Figma opened the exported button set.
    expect(row.tested).toEqual(id === "fig" ? [0, 1, 2] : [0]);
    expect(row.sources[0]).toContain(
      id === "fig" ? "/fig-files/README.md" : "/figcraft/editing/README.md",
    );
  }
  expect(rows.find((item) => item.id === "fig")?.sources[1]).toContain(
    "/storefront/figma/README.md",
  );
  for (const id of ["fig", "libraries"])
    expect(rows.find((item) => item.id === id)?.values[0]).toBe("partial");
  const editors = groupReport("vs-code");
  ok(editors);

  const lapce = editors.apps.indexOf("Lapce");
  expect(
    editors.rows.find((row) => row.id === "debugging")?.values[lapce],
  ).toBe("partial");
  expect(
    editors.rows.find((row) => row.name === "AI assistance")?.values[lapce],
  ).toBe("unknown");
  expect(
    groupReport("miro")?.rows.find((row) => row.id === "sticky-notes")
      ?.values[1],
  ).toBe("partial");
});

it("separates PhotoCraft reopening checks from Photoshop handoff", async () => {
  const { featureReport } = await import("./store-photo-report-data");
  const rows = featureReport("photoshop")?.rows;
  ok(rows);
  for (const id of ["masks", "curves", "smart-filters", "history"]) {
    const row = rows.find((item) => item.id === id);
    ok(row);
    expect(row.tested).toEqual([0]);
    expect(row.sources[0]).toContain("/photocraft/editing/README.md");
  }
  // oracle-change: Photoshop reopened the exports. Only blank masks were exercised.
  const handoff = rows.find((item) => item.id === "psd-handoff");
  ok(handoff);
  expect(handoff.tested).toEqual([0, 1]);
  expect(handoff.values).toEqual(["partial", "verified", "partial"]);
  expect(handoff.sources[1]).toContain("editing/README.md#photoshop-handoff");
  expect(handoff.note).toContain("missing font");
  expect(handoff.note).toContain("linked and enabled");
  expect(rows.find((row) => row.id === "smart-filters")?.note).toContain(
    "same radius",
  );
});

it.each(["photoshop", "figma", "miro", "vs-code"])(
  "keeps %s answers collapsed, readable and linked to evidence",
  async (slug) => {
    const { ComparisonQuestions } =
      await import("./store-comparison-questions");
    const view = render(<ComparisonQuestions slug={slug} />);
    const answers = view.container.querySelectorAll("details");
    expect(answers.length).toBe(5);
    for (const item of answers) {
      expect(item.open).toBe(false);
      const summary = item.querySelector("summary");
      ok(summary);
      expect(summary.textContent).toMatch(/\?$/);
      fireEvent.click(summary);
      expect(item.open).toBe(true);
      expect(item.querySelector("a")?.getAttribute("href")).toMatch(
        /^(#|https:\/\/)/,
      );
    }
  },
);
it("changes the selected design without losing the selected importer", async () => {
  const { DesignFidelity } = await import("./store-file-fidelity");
  const view = render(<DesignFidelity />);
  fireEvent.click(view.getByRole("button", { name: "OpenPencil" }));
  fireEvent.click(view.getByRole("button", { name: "Shield" }));
  expect(
    view.getByAltText("Shield · OpenPencil").getAttribute("src"),
  ).toContain("openfig-cli-medium-complex");
  expect(
    view.getByRole("button", { name: "Shield" }).getAttribute("aria-pressed"),
  ).toBe("true");
});
it("leaves small samples unscored and gives mixed reports half weight", async () => {
  const { sentimentIndex } = await import("./store-community");
  expect(sentimentIndex("openpencil").score).toBeNull();
  expect(sentimentIndex("compositor").score).toBeNull();
  expect(sentimentIndex("figcraft")).toMatchObject({ total: 25, score: 70 });
});

it("links each PhotoCraft assessment to its evidence and keeps forum sentiment separate", async () => {
  const { PhotoQuickReview } = await import("./store-quick-review");
  const view = render(<PhotoQuickReview />);
  expect(
    Array.from(view.container.querySelectorAll("a[href^='#']"), (link) =>
      link.getAttribute("href"),
    ),
  ).toEqual([
    "#differences",
    "#interface",
    "#matrix",
    "#file-compatibility",
    "#performance",
    "#reports",
  ]);
  expect(view.getByText("55/100")).toBeTruthy();
  expect(view.getByText("How we graded it").getAttribute("href")).toContain(
    "#how-we-grade-photocraft",
  );
});
it("distinguishes generated art from the shared export fixture", async () => {
  const { DesignTrial } = await import("./store-design-trial");
  const view = render(<DesignTrial />);
  expect(
    view.getByText("one shared storefront").getAttribute("href"),
  ).toContain("figma.svg");
  expect(
    view.getByText("View SVG").closest("a")?.getAttribute("href"),
  ).toContain("neon.svg");
});

it("links FigCraft’s scorecard to the matching measurements", async () => {
  const { PhotoQuickReview } = await import("./store-quick-review");
  const view = render(<PhotoQuickReview figma />);
  expect(view.getByText("98.38%").closest("a")?.hash).toBe(
    "#file-compatibility",
  );
  expect(view.getByText("164 ms").closest("a")?.hash).toBe("#performance");
});
it.each(["lightroom", "illustrator", "tldraw"])(
  "starts %s switching questions closed",
  async (slug) => {
    const { ComparisonQuestions } =
      await import("./store-comparison-questions");
    const view = render(<ComparisonQuestions slug={slug} />);
    expect(view.container.querySelectorAll("details")).toHaveLength(3);
    expect(view.container.querySelector("details[open]")).toBeNull();
  },
);
