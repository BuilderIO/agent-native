// @vitest-environment jsdom
import { ok } from "node:assert/strict";
import { readFileSync } from "node:fs";

import { fireEvent, render, cleanup, within } from "@testing-library/react";
import { it, expect, afterEach } from "vitest";

import counts from "../../../scripts/store-evidence/community/december/counts.json";
import readable from "../../../scripts/store-evidence/editors/readable/trials.json";
import saves from "../../../scripts/store-evidence/editors/save/results.json";
import designImports from "../../../scripts/store-evidence/fig-import/results.json";
import designExports from "../../../scripts/store-evidence/figexports/chart-input.json";
import { alternatives } from "./store-alternatives-data";
import { TimingChart, BoardSamples } from "./store-editor-timing";
import { groupReport } from "./store-group-report-data";
import { FeatureReport } from "./store-photo-report";
import { featureReport as scoreGrid } from "./store-photo-report-data";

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
it("keeps the raw SVG observations outside the browser board comparison", () => {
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
  const view = render(<BoardSamples />);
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
      // oracle-change: The library fixture still passes, but cannot stand in for a board editor.
      expect(times.every((t) => Number.isFinite(t) && t > 0)).toBe(true);
      expect(view.container.textContent).not.toMatch(/\d+ ms/);
    }
});

const samples = {
  PhotoCraft: "photocraft",
  Photoshop: "photoshop",
  Compositor: "compositor",
  FigCraft: "figcraft",
  Figma: "figma",
  OpenPencil: "openpencil",
  Miro: "miro",
  Excalidraw: "excalidraw",
  "Mermaid Live Editor": "mermaid",
  "VS Code": "vscode",
  "VS Code (OSS)": "code-server",
  Lapce: "lapce",
  CodeEdit: "codeedit",
  Zed: "zed",
} as const;
const anchors: Record<string, string> = {
  hn: "hacker-news",
  reddit: "reddit",
  github: "github",
  trustpilot: "trustpilot",
  youtube: "youtube",
  bluesky: "bluesky",
  osd: "open-source-design",
};
it.each(Object.entries(samples))(
  "pools %s reports and links to each contributing source",
  async (name, id) => {
    const { CommunityReports } = await import("./store-community");
    const view = render(<CommunityReports names={[name]} />);
    expect(view.getByText("Last updated December 2026")).toBeTruthy();
    const cards = view.getAllByRole("article");
    expect(cards).toHaveLength(1);
    {
      const card = cards.at(0);
      ok(card);
      const sources = counts[id];
      const links = Array.from(card.querySelectorAll("a"), (link) =>
        link.href.split("/community/december/").at(-1),
      );
      expect(links).toEqual(
        Object.keys(sources).map((key) => id + ".md#" + anchors[key]),
      );
      expect(card.closest("details")).toBeNull();
      // oracle-change: The chart covers the same sources as the grade: 40 or more
      // reports and no support threads. With none, it shows every report.
      const graded = Object.entries<number[]>(sources).filter(
        ([key, n]) => key !== "github" && n.reduce((a, b) => a + b, 0) >= 40,
      );
      const values = graded.length
        ? graded.map(([, n]) => n)
        : Object.values<number[]>(sources);
      const total = values.flat().reduce((a, b) => a + b, 0);
      expect(
        within(card).getByText(
          total ? total + " reports" : "No firsthand reports",
        ),
      ).toBeTruthy();
      if (!total) return;
      for (const [i, label] of ["Positive", "Mixed", "Negative"].entries()) {
        const count = values.reduce((sum, source) => sum + (source[i] ?? 0), 0);
        expect(within(card).getByText(count + " " + label)).toBeTruthy();
      }
    }
  },
);
it("checks figcraft community evidence", async () => {
  const { CommunityReports } = await import("./store-community");
  const view = render(<CommunityReports names={["FigCraft"]} />);
  expect(
    view.getByRole("link", {
      name: /FigCraft · Reddit · 15 Positive, 5 Mixed, 5 Negative/,
    }),
  ).toBeTruthy();
  expect(
    view
      .getByRole("link", {
        name: /FigCraft · YouTube · 1 Positive, 4 Mixed, 0 Negative/,
      })
      .getAttribute("href"),
  ).toContain("figcraft.md#youtube");
  expect(
    view
      .getByRole("link", {
        name: /FigCraft · Bluesky · 1 Positive, 0 Mixed, 0 Negative/,
      })
      .getAttribute("href"),
  ).toContain("figcraft.md#bluesky");
});

it("checks vs-code community evidence", async () => {
  const { CommunityReports } = await import("./store-community");
  const view = render(<CommunityReports names={["CodeEdit", "Zed"]} />);
  expect(view.getByText("No firsthand reports")).toBeTruthy();
  expect(
    view.getByRole("link", {
      name: /Zed · Reddit · 12 Positive, 17 Mixed, 20 Negative/,
    }),
  ).toBeTruthy();
});

it("checks photocraft community evidence", async () => {
  const { CommunityReports } = await import("./store-community");
  const view = render(<CommunityReports names={["PhotoCraft", "Photoshop"]} />);
  expect(
    view.getByRole("link", {
      name: /PhotoCraft · Reddit · 30 Positive, 19 Mixed, 28 Negative/,
    }),
  ).toBeTruthy();
  // oracle-change: Source concentration and scoring rules now live in the linked method.
  expect(
    view.getByText("Methodology and sources").getAttribute("href"),
  ).toContain("/community/december/README.md");
  expect(view.queryByText(/66 of (?:the )?77 Reddit reports/)).toBeNull();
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

it("keeps two-editor text navigation out of other editor comparisons", async () => {
  const { EditorTiming } = await import("./store-editor-timing");
  const view = render(<EditorTiming />);
  for (const [task, vs, zed] of [
    ["Find a unique match", "272.89 ms", "267.35 ms"],
    ["Go to line 16,001", "388.65 ms", "412.68 ms"],
  ] as const) {
    const chart = within(view.getByRole("group", { name: task }));
    expect(chart.getByText(vs).parentElement).toBe(
      chart.getByText("VS Code").parentElement,
    );
    expect(chart.getByText(zed).parentElement).toBe(
      chart.getByText("Zed").parentElement,
    );
  }
  view.rerender(<EditorTiming app="Lapce" />);
  expect(view.queryByRole("group", { name: "Find a unique match" })).toBeNull();
});

// oracle-change: The shared save workload replaced mismatched launch and file-open endpoints.
it("pairs each editor with its median save time after the warmup", async () => {
  const { EditorTiming } = await import("./store-editor-timing");
  const view = render(<EditorTiming />);
  const chart = within(view.getByRole("group", { name: "Edit and save" }));
  const editors = {
    VS: "VS Code",

    Lapce: "Lapce",
    CodeEdit: "CodeEdit",
    Zed: "Zed",
  };
  for (const key of Object.keys(editors) as (keyof typeof editors)[]) {
    const runs = saves.runs[key].slice(1).sort((a, b) => a - b);
    expect(runs).toHaveLength(11);
    const median = runs.at(5);
    ok(median !== undefined);
    const time = chart.getByText(Number(median.toFixed(2)) + " ms");
    expect(time.closest("details")).toBeNull();
    expect(time.parentElement).toBe(
      chart.getByText(editors[key]).parentElement,
    );
  }
  expect(view.getByText(/keyboard shortcuts to Lapce/)).toBeTruthy();
  expect(
    view.getByText("Test setup, code and results").getAttribute("href"),
  ).toContain("/editors/save/README.md");
});

// oracle-change: Only the first frame with the typed character shares a clock across the native M2 editors.
it("shows the three-trial M2 edit medians separately from M4 saves", async () => {
  const { EditorTiming } = await import("./store-editor-timing");
  const view = render(<EditorTiming />);
  const chart = within(view.getByRole("group", { name: "First visible edit" }));
  const [header, ...rows] = readFileSync(
    "scripts/store-evidence/editors/m2/times.csv",
    "utf8",
  )
    .trim()
    .split(/\r?\n/);
  ok(header);
  const editColumn = header.split(",").indexOf("edit_ms");
  expect(editColumn).toBeGreaterThan(0);
  for (const [prefix, name] of Object.entries({
    vs: "VS Code",

    lap: "Lapce",
    ce: "CodeEdit",
    zed: "Zed",
  })) {
    const runs = rows
      .filter(
        (line) => line.startsWith(prefix) && !line.startsWith("ceControl,"),
      )
      .map((line) => Number(line.split(",")[editColumn]))
      .sort((a, b) => a - b);
    expect(runs).toHaveLength(3);
    const median = runs.at(1);
    ok(median !== undefined);
    // oracle-change: Lapce’s recorded 60.355 ms rounds to 60.36 ms. Round the CSV median in hundredths.
    const time = chart.getByText(Math.round(median * 100) / 100 + " ms");
    expect(time.parentElement).toBe(chart.getByText(name).parentElement);
    expect(time.closest("details")).toBeNull();
  }
  // oracle-change: Only desktop observations belong in these charts.
  expect(view.container.textContent).not.toMatch(
    /VS Code \(OSS\)|868\.06 ms|2\.14 ms/,
  );
  // oracle-change: Find and Go to Line add two desktop groups alongside edit, save and the two extension commands.
  expect(view.getAllByRole("group", { name: /.+/ })).toHaveLength(6);
  expect(
    view.getByRole("group", { name: "Open a 50 MiB text file" }).textContent,
  ).toContain("416.46 ms");
  expect(
    view.getByRole("group", { name: "Insert a character in 50 MiB" })
      .textContent,
  ).toContain("8.51 ms");
  expect(
    view.getByText(/paired screenshots and edit timings/).getAttribute("href"),
  ).toContain("/editors/m2/README.md");
});

it("tracks the current section while reading a comparison", async () => {
  const { SectionNav } = await import("./store-alternatives");
  const view = render(
    <>
      <SectionNav pair />
      <section id="interface" />
      <section id="matrix" />
    </>,
  );
  let y = 500;
  const matrix = view.container.querySelector("#matrix");
  ok(matrix);
  matrix.getBoundingClientRect = () => new DOMRect(0, y, 0, 0);

  // oracle-change: Desktop links and the mobile section picker follow the same scroll position.
  const picker = view.getByRole("combobox") as HTMLSelectElement;
  // oracle-change: The interface section now holds one block per app.
  const overview = view.getByRole("link", { name: "The apps" });
  fireEvent.scroll(window);
  expect(overview.getAttribute("aria-current")).toBe("location");
  expect(picker.value).toBe("interface");
  y = 128;
  fireEvent.scroll(window);
  expect(
    view.getByRole("link", { name: "Features" }).getAttribute("aria-current"),
  ).toBe("location");
  expect(overview.hasAttribute("aria-current")).toBe(false);
  expect(picker.value).toBe("matrix");
  const href = window.location.href;
  try {
    fireEvent.change(picker, { target: { value: "performance" } });
    expect(window.location.hash).toBe("#performance");
  } finally {
    window.history.replaceState(null, "", href);
  }
});

// oracle-change: Preserve file outcomes without presenting browser timings as desktop evidence.
it("keeps the layered poster and decoder results separate", async () => {
  const { PhotoSamples } = await import("./store-editor-timing");
  const photo = render(<PhotoSamples showDecoder />);
  expect(
    photo.getByText("Opening the Riviera poster").closest("details")?.open,
  ).toBe(false);
  expect(photo.container.textContent).toContain("two levels per color channel");
  expect(photo.container.textContent).toContain("23 of 26 files");
  expect(photo.container.textContent).not.toMatch(/\d+ ms|5\.59 seconds/);
});

it("preserves the raw design samples and reports file outcomes without browser medians", async () => {
  const { DesignSamples } = await import("./store-editor-timing");
  const design = render(<DesignSamples />);
  expect(designExports.series).toHaveLength(12);
  expect(designImports.files).toHaveLength(4);
  for (const { trials } of designImports.files) {
    for (const app of ["FigCraft", "OpenPencil"] as const) {
      const times = trials.slice(1).map((t) => t[app].ms);
      expect(times).toHaveLength(8);
      expect(times.every(Number.isFinite)).toBe(true);
    }
  }
  for (const format of ["SVG", "PDF", "PNG", "JPEG"]) {
    for (const app of ["FigCraft", "Figma", "OpenPencil"]) {
      const sample = designExports.series.find(
        (s) => s.app === app && s.format === format,
      );
      ok(sample);
      expect(sample.samplesMs).toHaveLength(7);
      expect(sample.samplesMs.every(Number.isFinite)).toBe(true);
    }
  }
  expect(design.container.textContent).toContain("85.7 MB Nuxt UI design kit");
  expect(design.container.textContent).toContain("All 24 edits");
  expect(design.container.textContent).not.toMatch(
    /\d+ ms|seven exports after one warm-up/,
  );
});

it("distinguishes the tested button handoff from full design system support", async () => {
  const { featureReport } = await import("./store-photo-report-data");
  const rows = featureReport("figma")?.rows;
  ok(rows);
  for (const id of ["layout", "components", "inspection", "fig"]) {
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
  expect(rows.find((item) => item.id === "fig")?.values[0]).toBe("partial");
  // oracle-change: The single-file button test can't establish team access in either Store edition.
  for (const id of ["libraries", "collaboration"]) {
    const row = rows.find((item) => item.id === id);
    ok(row);
    expect(row.tested).toEqual([]);
    expect(row.sources[0]).toContain(
      "/figcraft/editing/README.md#store-editions",
    );
    expect(row.values).toEqual([
      "missing",
      "verified",
      id === "libraries" ? "partial" : "missing",
    ]);
  }
  const editors = groupReport("vs-code");
  ok(editors);

  const lapce = editors.apps.indexOf("Lapce");
  expect(
    editors.rows.find((row) => row.id === "debugging")?.values[lapce],
  ).toBe("partial");
  // oracle-change: Lapce supports inline completions via a catalog plugin. CodeEdit’s debug console only shows task output.
  expect(
    editors.rows.find((row) => row.id === "ai-assistance")?.values[lapce],
  ).toBe("partial");
  const codeEdit = editors.apps.indexOf("CodeEdit");
  for (const id of [
    "debugging",
    "live-collaboration",
    "ai-assistance",
    "vim-controls",
    "remote-development",
  ])
    expect(editors.rows.find((row) => row.id === id)?.values[codeEdit]).toBe(
      "missing",
    );
  expect(
    editors.rows.find((row) => row.id === "live-collaboration")?.values[lapce],
  ).toBe("missing");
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
    // oracle-change: The Figma guide also explains offline prototype export.
    expect(answers.length).toBe(slug === "figma" ? 6 : 5);
    for (const item of answers) {
      expect(item.open).toBe(false);
      const summary = item.querySelector("summary");
      ok(summary);
      expect(summary.textContent).toMatch(/\?$/);
      fireEvent.click(summary);
      expect(item.open).toBe(true);
      expect(item.querySelector("a")?.getAttribute("href")).toMatch(
        /^(#|https:\/\/|\/apps\/reviews\/(?:compositor|photocraft)\/(?:#template-test)?$)/,
      );
    }
  },
);
it("keeps both importers and their pixel differences visible for each design", async () => {
  const { DesignFidelity } = await import("./store-file-fidelity");
  const view = render(<DesignFidelity />);
  // oracle-change: both imports are visible at once beside the embedded reference.
  expect(view.getByText("12.84% diff")).toBeTruthy();
  expect(view.getByText("3.88% diff")).toBeTruthy();
  const shield = view.getByRole("button", { name: "Shield" });
  expect(shield.querySelector("img")?.getAttribute("src")).toContain(
    "openfig-cli-medium-complex.png",
  );
  fireEvent.click(shield);
  expect(window.location.hash).toBe("#fig-openfig-cli-medium-complex");
  const diff = view.getByRole("button", { name: "FigCraft · 7.44% diff" });
  fireEvent.click(diff);
  const tooltip = await view.findByRole("tooltip");
  expect(tooltip.textContent).toContain("16 out of 255");
  expect(tooltip.textContent).toContain("Failed (over 5%)");
  fireEvent.keyDown(document, { key: "Escape" });
  expect(view.getByText("15.78% diff")).toBeTruthy();
  expect(
    view
      .getByRole("link", { name: /FigCraft · View pixel differences/ })
      .getAttribute("href"),
  ).toContain("openfig-cli-medium-complex-FigCraft-diffs.png");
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
  // oracle-change: FigCraft has 25 Reddit, five YouTube and one Bluesky report. The editorial review stays separate.
  expect(sentimentIndex("figcraft")).toMatchObject({ total: 31, score: 69 });
  expect(sentimentIndex("openpencil").total).toBe(2);
  expect(sentimentIndex("figma")).toMatchObject({ total: 133, score: 36 });
});

it("links each PhotoCraft assessment to its evidence and keeps forum sentiment separate", async () => {
  const { GroupQuickReview } = await import("./store-quick-review");
  const grid = scoreGrid("photoshop");
  ok(grid);
  const view = render(<GroupQuickReview group={grid} slug="photoshop" />);
  // oracle-change: Every product links directly to the relevant evidence from its scorecard.
  const targets = new Set(
    Array.from(view.container.querySelectorAll("a[href^='#']"), (link) =>
      link.getAttribute("href"),
    ),
  );
  expect(targets).toEqual(
    new Set([
      "#customization",
      "#development",
      "#pricing",
      "#additional-features",
      "#matrix",
      // oracle-change: Browser speed and decoder-only timings do not have product links.
      "#reports",
    ]),
  );
  // oracle-change: Only the 77 Reddit reports clear the per-source minimum for PhotoCraft.
  expect(view.getByText("51/100")).toBeTruthy();
  // oracle-change: Use the common rubric when only one alternative has an extended checklist.
  expect(
    view.getByText("Grading & pricing").closest("details")?.textContent,
  ).toContain("core features only");
});
// oracle-change: Reusing an app name must never restore excluded export grades.
it("keeps design scorecards ungraded for performance without a matched study", async () => {
  const { GroupQuickReview } = await import("./store-quick-review");
  const grid = scoreGrid("figma");
  ok(grid);
  const view = render(<GroupQuickReview group={grid} slug="figma" />);
  expect(view.queryAllByRole("link", { name: /Performance/ })).toHaveLength(0);
  expect(view.getAllByText("No timing")).toHaveLength(3);
  expect(view.queryByText(/median exports/)).toBeNull();
});
it.each(["lightroom", "illustrator", "tldraw"])(
  "starts %s switching questions closed",
  async (slug) => {
    const { ComparisonQuestions } =
      await import("./store-comparison-questions");
    const view = render(<ComparisonQuestions slug={slug} />);
    // oracle-change: Each of these guides has five sourced questions.
    expect(view.container.querySelectorAll("details")).toHaveLength(5);
    expect(view.container.querySelector("details[open]")).toBeNull();
  },
);

it("keeps launch uncertainty visible and excludes the four warm-ups", async () => {
  const { EditorOpen } = await import("./store-editor-open");
  const view = render(<EditorOpen />);
  for (const [editor, interval] of Object.entries({
    Lapce: "245–299 ms",
    Zed: "247–304 ms",
    CodeEdit: "499–570 ms",
    "VS Code": "1132–1188 ms",
  })) {
    expect(view.getByText(editor).parentElement).toBe(
      view.getByText(interval).parentElement,
    );
  }
  expect(view.getByRole("link").getAttribute("href")).toContain(
    "/editors/readable/README.md",
  );
});

it("links the tested Office files and distinguishes saved content from visible text", async () => {
  const { OfficeFiles } = await import("./store-office-files");
  const view = render(<OfficeFiles />);
  const rows = readFileSync(
    "scripts/store-evidence/fieldwork/office/fidelity/cases.csv",
    "utf8",
  )
    .trim()
    .split(/\r?\n/)
    .slice(1);
  expect(rows).toHaveLength(60);
  for (const ext of ["xlsx", "docx", "pptx"]) {
    const cases = rows.filter((r) => r.includes("." + ext + ","));
    expect(cases).toHaveLength(20);
    expect(cases.every((r) => r.includes(",pass,pass,pass,"))).toBe(true);
    const href = view
      .getByRole("link", {
        name: "Originals · 20 " + ext.toUpperCase() + " files",
      })
      .getAttribute("href");
    expect(href).toBe("/store-preview/samples/office/" + ext + ".zip");
    const exportsPath = "/store-preview/samples/office/" + ext + "-exports.zip";
    expect(
      view
        .getByRole("link", {
          name: "Edited exports · 20 " + ext.toUpperCase() + " files",
        })
        .getAttribute("href"),
    ).toBe(exportsPath);
    expect(
      readFileSync("public" + exportsPath)
        .subarray(0, 2)
        .toString(),
    ).toBe("PK");
    expect(
      readFileSync("public" + href)
        .subarray(0, 2)
        .toString(),
    ).toBe("PK");
  }
  expect(view.getAllByAltText(/boxes instead of 東京/)).toHaveLength(2);
  expect(view.getByText("586")).toBeTruthy();
  view.rerender(<OfficeFiles slug="excel" />);
  expect(view.getByRole("img").getAttribute("alt")).toContain("X13");
  view.rerender(<OfficeFiles slug="word" />);
  expect(view.getByRole("img").getAttribute("alt")).toContain("W10");
  expect(view.queryByText("586")).toBeNull();
});

it("keeps the readable-text claim within every paired observation interval", () => {
  const reference = readable["VS Code"];
  expect(reference).toHaveLength(8);
  for (const runs of [readable.Lapce, readable.CodeEdit, readable.Zed]) {
    expect(runs).toHaveLength(8);
    runs.forEach((run, i) => {
      const baseline = reference.at(i);
      ok(baseline);
      expect(baseline.low - run.high).toBeGreaterThan(500);
    });
  }
});

// oracle-change: Keep a fixed, explained threshold and the complete raw data behind a gallery of real artwork.
it("accounts for all comparable PSDs without showing the synthetic fixtures", async () => {
  const { PsdFidelity, psdGrade } = await import("./store-file-fidelity");
  const view = render(<PsdFidelity />);
  expect(psdGrade).toEqual({ passed: 17, total: 22 });
  const figure = view.container.querySelector("#psd-benchmark");
  ok(figure);
  expect(
    Array.from(figure.querySelectorAll("strong"), (node) => node.textContent),
  ).toEqual(["12", "5", "5"]);
  expect(figure.textContent).not.toContain("/255");
  expect(view.container.querySelector("tbody")?.textContent).not.toMatch(
    /\d+ ms/,
  );
  expect(view.container.textContent).toContain("23 of the same 26");
  expect(view.container.textContent).not.toMatch(
    /Retro interface|Illuminated reeds/,
  );
  expect(view.container.querySelector("#psd-blend-and-clipping")).toBeNull();
  expect(view.container.querySelectorAll("details tbody tr")).toHaveLength(26);
  expect(view.getByText(/Download all 26 results/).getAttribute("href")).toBe(
    "/store-preview/samples/psd/results.csv",
  );
});

it("reopens a real PSD example from a shared link and tracks later selections", async () => {
  const { PsdFidelity } = await import("./store-file-fidelity");
  const previous = location.href;
  try {
    history.replaceState(null, "", "/apps/alternatives/photoshop/");
    const gallery = render(<PsdFidelity />);
    // oracle-change: Preserve deep links and history navigation on the new native artwork examples.
    fireEvent.click(gallery.getByRole("button", { name: "Omega Nebula" }));
    expect(location.hash).toBe("#psd-m17");
    gallery.unmount();
    const reopened = render(<PsdFidelity />);
    expect(
      reopened.getByRole("button", { name: "Omega Nebula", pressed: true }),
    ).toBeTruthy();
    history.replaceState(null, "", "#psd-summit");
    fireEvent(window, new HashChangeEvent("hashchange"));
    expect(
      reopened.getByRole("button", {
        name: "Mountain landscape",
        pressed: true,
      }),
    ).toBeTruthy();
    fireEvent.click(reopened.getByRole("button", { name: "Omega Nebula" }));
    expect(location.hash).toBe("#psd-m17");
  } finally {
    history.replaceState(null, "", previous);
  }
});

it("keeps extra Word checks in the same expandable matrix without a differences filter", async () => {
  const { storeFieldwork } = await import("../../lib/store-fieldwork.server");
  const grid = storeFieldwork("en-US", "word")?.grid;
  ok(grid);
  const view = render(<FeatureReport slug="word" grid={grid} />);
  const visible = () =>
    Array.from(
      view.container.querySelectorAll("tbody tr[id]:not([hidden]) th"),
    );
  expect(visible()).toHaveLength(7);
  const toggle = view.getByRole("button", {
    name: "Show all 19 features · 12 more",
  });
  fireEvent.click(toggle);
  expect(visible()).toHaveLength(19);
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  expect(
    visible().some((cell) =>
      cell.parentElement?.id.startsWith("matrix-extra-"),
    ),
  ).toBe(true);
  fireEvent.click(toggle);
  expect(visible()).toHaveLength(7);
  // oracle-change: All comparisons keep the full feature set and retire the differences filter.
  expect(
    view.queryByRole("checkbox", { name: /Show differences only/ }),
  ).toBeNull();
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
});

it("keeps performance observations in the page when readers collapse longer charts", () => {
  const rows = Array.from({ length: 5 }, (_, i) => ({
    task: "Task " + (i + 1),
    values: [10 + i, 20 + i],
  }));
  const view = render(
    <TimingChart rows={rows} names={["WordCraft", "Microsoft Word"]} />,
  );
  const toggle = view.getByRole("button", {
    name: "Show all 5 tasks · 2 more",
  });
  const last = view.getByText("Task 5").parentElement;
  expect(last?.hidden).toBe(true);
  fireEvent.click(toggle);
  expect(last?.hidden).toBe(false);
  fireEvent.click(toggle);
  expect(last?.hidden).toBe(true);
});
