// @vitest-environment jsdom
import { ok } from "node:assert/strict";
import { readFileSync } from "node:fs";

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import {
  fireEvent,
  render as testingRender,
  cleanup,
  within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { it, expect, afterEach, vi } from "vitest";

import feedbackCounts from "../../../scripts/store-evidence/community/december/feedback-counts.json";
import readable from "../../../scripts/store-evidence/editors/readable/trials.json";
import saves from "../../../scripts/store-evidence/editors/save/results.json";
import designImports from "../../../scripts/store-evidence/fig-import/results.json";
import designExports from "../../../scripts/store-evidence/figexports/chart-input.json";
import fileGrades from "../../../scripts/store-evidence/file-grades.json";
import { docsI18nCatalog } from "../../i18n";
import { alternativesGuide } from "./guides";
import { guideData } from "./guides/comparisons";
import { alternatives } from "./store-alternatives-data";
import { feedbackFor, pilotIds } from "./store-community-data";
import { TimingChart, BoardSamples } from "./store-editor-timing";
import { groupReport } from "./store-group-report-data";
import { FeatureReport } from "./store-photo-report";

function render(ui: ReactNode) {
  return testingRender(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      {ui}
    </AgentNativeI18nProvider>,
  );
}

afterEach(cleanup);

it("lists only feature marks, including marks in collapsed rows", () => {
  const grid = guideData("arc")?.grid;
  ok(grid);
  const view = render(<FeatureReport slug="arc" grid={grid} />);
  const legend = view.container.querySelector("#matrix ul");
  ok(legend);
  expect(legend.textContent).not.toContain("Unverified");
  expect(view.getAllByText("Arc has shut down").length).toBeGreaterThan(0);
  view.unmount();

  const withMark = structuredClone(grid);
  withMark.rows.push({
    id: "extra-check",
    name: "Extra check",
    values: ["unknown", "verified", "unknown"],
    reasons: ["Arc has shut down"],
    shown: [0],
    sources: ["", "https://zen-browser.app/", ""],
  });
  const extra = render(<FeatureReport slug="arc" grid={withMark} />);
  expect(
    extra.container
      .querySelector("#matrix-extra-check")
      ?.hasAttribute("hidden"),
  ).toBe(true);
  expect(extra.container.querySelector("#matrix ul")?.textContent).toContain(
    "Unverified",
  );
});

it.each(["vs-code", "miro"])(
  "keeps the %s comparison aligned with its sources",
  (slug) => {
    // oracle-change: The VS Code guide now keeps its table in its own file.
    const report = guideData(slug)?.grid ?? groupReport(slug);
    const guide = alternatives.find((x) => x.slug === slug);
    ok(report);
    ok(guide);

    // oracle-change: The VS Code table now compares Cursor, which we don't offer to install.
    const outside =
      slug === "vs-code" ? (alternativesGuide(slug)?.outside ?? []) : [];
    expect(report.apps.slice(1).sort()).toEqual(
      [...guide.apps, ...outside].map((x) => x.name).sort(),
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
    const row = view.getByText(first.note ?? first.name).closest("tr");
    ok(row);
    expect(row.hidden).toBe(true);
    // oracle-change: The page lead reworded this text.
    fireEvent.click(view.getByText("See all features"));
    expect(row.hidden).toBe(false);
    fireEvent.click(view.getByText("Show summary"));
    expect(row.hidden).toBe(true);
  },
);
// oracle-change: The checked Miro guide has its own grid, so this names the mod on one of its rows.
it("links the Miro report to Tidy diagram", () => {
  const guide = alternatives.find((x) => x.slug === "miro");
  ok(guide);
  const grid = guideData("miro")?.grid;
  const row = grid?.rows.at(0);
  ok(grid);
  ok(row);
  const view = render(
    <FeatureReport
      slug="miro"
      guide={guide}
      grid={{
        ...grid,
        rows: [
          {
            ...row,
            mod: "Tidy diagram",
            values: ["missing", "mod", "missing"],
            sources: ["", "/apps/mods/excalidraw-tidy-diagram/", ""],
          },
        ],
      }}
    />,
  );
  expect(
    view.getByRole("link", { name: /Tidy diagram/ }).getAttribute("href"),
  ).toBe("/apps/mods/excalidraw-tidy-diagram/");
});
it.each([
  ["figma", "Agent-Native Design", "/apps/store/design/"],
  ["figma", "FigCraft", "/apps/reviews/figcraft/"],
  ["photoshop", "Compositor", "/apps/reviews/compositor/"],
])("links the %s table's %s column to its page", (slug, name, href) => {
  const guide = alternatives.find((x) => x.slug === slug);
  ok(guide);
  const view = render(<FeatureReport slug={slug} guide={guide} />);
  const heading = view.getByRole("columnheader", { name });
  expect(within(heading).getByRole("link").getAttribute("href")).toBe(href);
});
it.each(["figma", "photoshop"])(
  "opens every %s note and collapses one without losing the others",
  (slug) => {
    const view = render(<FeatureReport slug={slug} />);
    // oracle-change: The page lead reworded this text.
    fireEvent.click(view.getByText("See all features"));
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

async function showFeedback(...names: string[]) {
  const { UserFeedback } = await import("./store-community");
  return render(
    <>
      {names.map((name) => {
        const reports = feedbackFor(undefined, name);
        ok(reports);
        return (
          <UserFeedback key={name} id={name} name={name} reports={reports} />
        );
      })}
    </>,
  );
}
const totalFor = (name: string) =>
  feedbackFor(undefined, name)
    ?.sources.flatMap(({ counts }) => counts)
    .reduce((a, b) => a + b, 0) ?? 0;
const products = Object.keys(pilotIds);
// oracle-change: One bar and one count replace the three counts and per-source links.
it.each(products.filter((name) => totalFor(name) > 0))(
  "shows one bar and one count for %s",
  async (name) => {
    const { container: card } = await showFeedback(name);
    expect(within(card).getByRole("img").getAttribute("aria-label")).toMatch(
      /^\d+ positive, \d+ mixed, \d+ negative$/,
    );
    const total = totalFor(name);
    expect(
      // oracle-change: The count flags samples of three to nine reports.
      within(card).getByText(
        total +
          (total === 1 ? " report" : " reports") +
          (total >= 3 && total < 10 ? " · small sample" : ""),
      ),
    ).toBeTruthy();
    for (const { label } of feedbackFor(undefined, name)?.sources ?? [])
      expect(card.textContent).toContain(label);
  },
);
it.each(products.filter((name) => totalFor(name) === 0))(
  "shows no bar for %s",
  async (name) => {
    const { container: card } = await showFeedback(name);
    expect(within(card).queryByRole("img")).toBeNull();
    expect(
      // oracle-change: Steve approved this sentence for apps without any reports.
      within(card).getByText("No reports counted in this sample."),
    ).toBeTruthy();
  },
);

it("counts bug reports and support posts apart from user feedback", async () => {
  const { currentReports, feedbackSummary, benchmarkFeedback } =
    await import("./store-community-data");
  const reports = currentReports({
    name: "Example",
    sources: [
      { label: "GitHub Issues", counts: [0, 0, 40] },
      { label: "Adobe Community", counts: [0, 1, 0] },
      { label: "Hacker News", counts: [20, 10, 10] },
      { label: "Bluesky", counts: [0, 0, 3] },
    ],
    bugReports: { Reddit: 66 },
  });
  expect(feedbackSummary(reports)).toEqual({
    counts: [20, 10, 13],
    text: "43 reports",
    unscored:
      "66 reports from app makers’ own communities on Reddit, 40 bug reports on GitHub and 1 support post on Adobe Community",
  });
  // oracle-change: One rule for every app: all 43 reports count, not only the source with 40.
  expect(benchmarkFeedback(reports.sources)).toEqual({
    total: 43,
    score: (100 * 25) / 43,
  });
});

it("prints the feedback score in Markdown at the same precision as the guide", async () => {
  const { feedbackMarkdown } = await import("./store-community-data");
  const report = feedbackMarkdown({
    name: "Example",
    sources: [{ label: "Hacker News", counts: [21, 0, 20] }],
  });
  expect(report).toContain("C (51.2) · 41 reports");
});

// oracle-change: A source that sways the letter is named, and no longer withholds it.
it("grades an app on 3 reports in total and names a source that sways it", async () => {
  const { benchmarkFeedback } = await import("./store-community-data");
  type Counts = [number, number, number];
  const grade = (...counts: Counts[]) =>
    benchmarkFeedback(
      counts.map((item, i) => ({
        label: "Source " + i,
        counts: item,
      })),
    );
  expect(grade([15, 4, 1], [16, 2, 2])).toEqual({ total: 40, score: 85 });
  expect(grade([1, 0, 0], [0, 1, 0])).toMatchObject({
    score: null,
    gap: "few",
  });
  expect(grade([90, 0, 0], [5, 0, 5])).toEqual({
    total: 100,
    score: 95,
    swayingSource: "Source 0",
  });
  expect(grade([90, 0, 0], [10, 0, 9])).toMatchObject({
    swayingSource: "Source 0",
  });
  const swayed = grade([90, 0, 0], [10, 0, 10]);
  expect(swayed.score).toBeCloseTo(90.9, 1);
  expect(swayed.swayingSource).toBe("Source 0");
  // One letter apart is close enough, and a single source has nothing to leave out.
  const stable = grade([80, 0, 20], [6, 0, 4]);
  expect(stable.score).toBeCloseTo(78.2, 1);
  expect(stable.swayingSource).toBeUndefined();
  expect(grade([30, 5, 5]).score).toBeCloseTo(81.25);
  expect(grade([0, 0, 0], [30, 5, 5])).toEqual({
    total: 40,
    score: 81.25,
    singleSource: { label: "Source 1", total: 40 },
  });
  // oracle-change: One rule for every app, so 40 reports from one source no longer stand alone.
  expect(grade([30, 5, 5], [0, 0, 39])).toMatchObject({
    total: 79,
    swayingSource: "Source 1",
  });
  // An app with no reports has no score to work out.
  expect(benchmarkFeedback([])).toEqual({ total: 0, score: null, gap: "few" });
});

it("flags iPhone and iPad reviews at one fifth of the counted reports", async () => {
  const { feedbackSummary } = await import("./store-community-data");
  const label = "Apple App Store (iPhone and iPad)";
  const note = (mobile: number) =>
    feedbackSummary({
      name: "Example",
      sources: [
        { label, counts: [2, 1, mobile - 3] },
        { label: "Hacker News", counts: [40 - mobile, 0, 0] },
      ],
      bugReports: { GitHub: 30 },
    }).phoneNote;
  expect(note(8)).toBe(
    "8 of these 40 reports are about its iPhone and iPad app.",
  );
  expect(note(7)).toBeUndefined();
});

it("says where later, launch-failure and dated reports come from", async () => {
  const { currentReports, feedbackMarkdown, feedbackSummary, reportNotes } =
    await import("./store-community-data");
  for (const [name, note] of [
    ["Gemini", "newerOnComputer"],
    ["Google Slides", "newerOnComputer"],
    ["Google Drive", "newerOnComputer"],
    ["Compositor", "macLaunch"],
    ["muCommander", "alternativeToSince2023"],
  ] as const) {
    const reports = currentReports({ name, love: "", miss: "", sources: [] });
    expect(feedbackSummary(reports).note).toBe(note);
    expect(feedbackMarkdown(reports)).toContain(reportNotes[note]);
  }
});

it("names phone app reviews for what they are and grades every app by one rule", async () => {
  const { currentReports, feedbackSummary, benchmarkFeedback } =
    await import("./store-community-data");
  const reports = (name: string) => currentReports({ name, sources: [] });
  const sheets = reports("Google Sheets");
  expect(feedbackSummary(sheets).phoneNote).toBeUndefined();
  // oracle-change: Removed store reviews no longer appear as unscored totals either.
  expect(feedbackSummary(sheets).unscored).toBeUndefined();
  // oracle-change: Sheets now has one source. Todoist has two checked sources.
  const checked = (name: "Google Sheets" | "Todoist") => {
    const item = reports(name);
    const totals = [0, 1, 2].map((i) =>
      feedbackCounts[name].sources.reduce(
        (n, source) => n + (source.counts[i] ?? 0),
        0,
      ),
    );
    const total = totals.reduce((n, count) => n + count, 0);
    const [positive, mixed] = totals;
    ok(positive !== undefined && mixed !== undefined);
    expect(feedbackSummary(item).counts).toEqual(totals);
    return { value: benchmarkFeedback(item.sources), total, positive, mixed };
  };
  const google = checked("Google Sheets");
  expect(google.total).toBeGreaterThanOrEqual(40);
  // oracle-change: Google Sheets now has reports from two forums too, so no single source is named.
  expect(google.value).toEqual({
    total: google.total,
    score: (100 * (google.positive + google.mixed / 2)) / google.total,
  });
  const { value, total, positive, mixed } = checked("Todoist");
  expect(total).toBeGreaterThanOrEqual(40);
  expect(value).toEqual({
    total,
    score: (100 * (positive + mixed / 2)) / total,
  });
  const enough = currentReports({
    name: "Example",
    sources: [{ label: "Hacker News", counts: [20, 5, 15] }],
  });
  // oracle-change: One rule for every app, so 40 reports always get a letter.
  expect(benchmarkFeedback(enough.sources)).toMatchObject({
    total: 40,
    score: 56.25,
  });
  expect(feedbackSummary(enough).counts).toEqual([20, 5, 15]);
  // oracle-change: GenOffice Docs now has YouTube reports, so this uses NoteCraft.
  // oracle-change: One published NoteCraft review now counts alongside the excluded bug reports.
  // oracle-change: NoteCraft's tracker reports are now counted, so it has a letter.
  const none = reports("NoteCraft");
  expect(benchmarkFeedback(none.sources)).toMatchObject({ total: 9 });
  // oracle-change: Without counted reports we omit unscored totals as well.
  expect(feedbackCounts.NoteCraft.bugReports.GitHub).toBe(28);
  expect(feedbackSummary(none).unscored).toContain("28 bug reports on GitHub");
});

it("links the feedback method once, with the grading details", async () => {
  const { HowWeGrade } = await import("./store-guide-parts");
  const method = render(
    <MemoryRouter>
      <HowWeGrade>{null}</HowWeGrade>
    </MemoryRouter>,
  );
  const link = method.getByText("Methodology and sources");
  expect(link.getAttribute("href")).toContain("/community/december/README.md");
  expect(link.closest("details")).not.toBeNull();
});

it("keeps two-editor text navigation out of other editor comparisons", async () => {
  const { EditorTiming } = await import("./store-editor-timing");
  const view = render(<EditorTiming />);
  for (const [task, vs, zed] of [
    // oracle-change: Times under a second show whole milliseconds unless two would look tied.
    ["Find a unique match", "273 ms", "267 ms"],
    ["Go to line 16,001", "389 ms", "413 ms"],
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
    // oracle-change: The chart shows whole milliseconds.
    const time = chart.getByText(Math.round(median) + " ms");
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
    // oracle-change: The chart shows whole milliseconds.
    const time = chart.getByText(Math.round(median) + " ms");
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
  ).toContain("416 ms");
  expect(
    view.getByRole("group", { name: "Insert a character in 50 MiB" })
      .textContent,
  ).toContain("9 ms");
  expect(
    view.getByText(/paired screenshots and edit timings/).getAttribute("href"),
  ).toContain("/editors/m2/README.md");
});

it("lists the apps in the section menu and marks the one being read", async () => {
  const { SectionNav } = await import("./store-guide-parts");
  const hide = vi.fn();
  Object.assign(HTMLElement.prototype, { hidePopover: hide });
  const app = (name: string, overall: number | null, href?: string) => ({
    name,
    overall,
    href,
    icon: null,
  });
  const view = render(
    <>
      <SectionNav
        sections={{ interface: true, matrix: true, reports: true }}
        apps={[
          app("Excel", null, "#option-original"),
          app("GridCraft", 91, "#option-gridcraft"),
          app("Unlisted", null),
        ]}
      />
      <section id="interface">
        <section id="option-original">
          <span id="reports" />
        </section>
        <section id="option-gridcraft" />
      </section>
      <section id="matrix" />
    </>,
  );
  const tops = { "option-gridcraft": 500, matrix: 900 };
  for (const id of ["option-gridcraft", "matrix"] as const) {
    const target = view.container.querySelector("#" + id);
    ok(target);
    target.getBoundingClientRect = () => new DOMRect(0, tops[id], 0, 0);
  }
  const menu = view.container.querySelector<HTMLElement>("[popover]");
  ok(menu);
  const links = [...menu.querySelectorAll("a")];
  const current = () =>
    links.find((link) => link.hasAttribute("aria-current"))?.textContent;
  const button = view.getByRole("button", { name: /^Apps/ });
  // The native popover can paint before the later toggle event.
  button.getBoundingClientRect = () => new DOMRect(120, 68, 90, 32);
  fireEvent(
    menu,
    Object.assign(new Event("beforetoggle"), { newState: "open" }),
  );
  expect(menu.style.top).toBe("113px");
  expect(menu.style.left).toBe("100px");
  const icons = () =>
    [...button.querySelectorAll<HTMLElement>("[aria-hidden] > span")].map(
      (icon) => icon.style.opacity,
    );
  const picker = view.getByRole("combobox") as HTMLSelectElement;
  expect(links.map((link) => link.textContent)).toEqual([
    "Excel",
    "GridCraft91A",
  ]);
  // User feedback starts inside the original's section, which is still the apps.
  fireEvent.scroll(window);
  expect(button.getAttribute("aria-current")).toBe("location");
  expect(current()).toBe("Excel");
  expect(button.textContent).toBe("Apps: Excel");
  expect(icons()).toEqual(["1", "0"]);
  expect(picker.value).toBe("option-original");
  tops["option-gridcraft"] = 128;
  fireEvent.scroll(window);
  expect(current()).toBe("GridCraft91A");
  expect(button.textContent).toBe("Apps: GridCraft");
  expect(icons()).toEqual(["0", "1"]);
  expect(picker.value).toBe("option-gridcraft");
  tops.matrix = 128;
  fireEvent.scroll(window);
  expect(button.hasAttribute("aria-current")).toBe(false);
  expect(button.textContent).toBe("Apps");
  expect(icons()).toEqual(["1", "1"]);
  expect(picker.value).toBe("matrix");
  const href = window.location.href;
  try {
    links.at(1)?.click();
    expect(hide).toHaveBeenCalledOnce();
  } finally {
    window.history.replaceState(null, "", href);
  }
});

// oracle-change: An unfinished score has its letter here too.
it("shows an unfinished score in the section menu like any other", async () => {
  const { SectionNav } = await import("./store-guide-parts");
  const view = render(
    <SectionNav
      sections={{ interface: true }}
      apps={[
        {
          name: "Kdenlive",
          icon: null,
          overall: 84,
          pending: { waiting: ["Compatibility"] },
          href: "#option-kdenlive",
        },
      ]}
    />,
  );
  expect(view.container.querySelector("[popover] a")?.textContent).toBe(
    "Kdenlive84B",
  );
});

it("tracks the current section while reading a comparison", async () => {
  const { SectionNav } = await import("./store-guide-parts");
  const view = render(
    <>
      <SectionNav
        sections={{ interface: true, matrix: true, performance: true }}
      />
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
  // oracle-change: Only the layer check in the Compositor Mac app stays with the poster.
  expect(photo.container.textContent).toContain(
    "We moved the sun without moving the coastline or the title.",
  );
  expect(photo.container.textContent).not.toContain(
    "two levels per color channel",
  );
  expect(photo.container.querySelector('a[href*="workflow"]')).toBeNull();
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
  // oracle-change: The checked Figma guide words its own rows and adds Agent-Native Design. The same limits still have to hold.
  // oracle-change: The installed editors lack live sessions and FigCraft cannot attach a library.
  for (const [id, values] of [
    ["auto-layout", ["verified", "verified", "verified", "verified"]],
    ["components", ["verified", "verified", "verified", "partial"]],
    ["handoff", ["verified", "partial", "partial", "partial"]],
    ["open-figma", ["verified", "partial", "partial", "partial"]],
    ["save-figma", ["verified", "partial", "partial", "missing"]],
    ["libraries", ["verified", "missing", "partial", "missing"]],
    ["live-editing", ["verified", "missing", "missing", "verified"]],
  ] as const) {
    const row = rows.find((item) => item.id === id);
    ok(row);
    expect(row.values).toEqual(values);
    expect(row.sources.every((url) => url.startsWith("https://"))).toBe(true);
  }
  // oracle-change: The library note now describes each installed edition separately.
  const libraries = rows.find((item) => item.id === "libraries")?.note;
  expect(libraries).toContain(
    "In Agent-Native, FigCraft can’t connect to that server",
  );
  expect(libraries).toContain("OpenPencil keeps libraries on your computer");
  expect(rows.find((item) => item.id === "live-editing")?.note).toContain(
    "The Agent-Native versions",
  );
  // oracle-change: The checked VS Code guide compares VS Code (OSS) and Zed, and no longer Lapce or CodeEdit.
  const editors = guideData("vs-code")?.grid;
  ok(editors);
  expect(editors.apps).toEqual(["VS Code", "VS Code (OSS)", "Zed", "Cursor"]);
  for (const [id, values] of [
    ["vscode-extensions", ["verified", "partial", "missing", "partial"]],
    // oracle-change: The VS Code revision in code-server 4.150.0 implements webview panels,
    // an .ipynb editor and a three-way merge editor. Running notebook cells remains unchecked.
    ["panels", ["verified", "verified", "missing", "verified"]],
    ["notebooks", ["verified", "verified", "partial", "verified"]],
    // oracle-change: Cursor 3.36.4 showed both changes and an editable result with git.mergeEditor enabled.
    ["merge", ["verified", "verified", "partial", "verified"]],
    ["browser", ["verified", "verified", "missing", "partial"]],
  ] as const)
    expect(editors.rows.find((row) => row.id === id)?.values).toEqual(values);
  // oracle-change: Excalidraw now has its own sticky note tool, and the checked Miro guide counts it.
  expect(
    guideData("miro")?.grid.rows.find((row) => row.id === "sticky-notes")
      ?.values[1],
  ).toBe("verified");
});

it("separates PhotoCraft reopening checks from Photoshop handoff", async () => {
  const { featureReport } = await import("./store-photo-report-data");
  const rows = featureReport("photoshop")?.rows;
  ok(rows);
  // oracle-change: GIMP on Linux was checked on all seven editing and PSD rows. PhotoCraft cites its guide for history and filters.
  for (const [id, source] of [
    [
      "masks",
      "/fieldwork/visual/README.md#painting-on-a-saved-photocraft-mask",
    ],
    ["curves", "/psd-import/mac-apps/README.md#results"],
  ] as const) {
    const row = rows.find((item) => item.id === id);
    ok(row);
    expect(row.values[0]).toBe("verified");
    expect(row.tested).toEqual([0, 3]);
    expect(row.sources[0]?.endsWith(source)).toBe(true);
  }
  for (const [id, source] of [
    [
      "smart-filters",
      /^https:\/\/github\.com\/storytold\/photocraft\/blob\/[0-9a-f]{40}\/README\.md#L151-L154$/,
    ],
  ] as const) {
    const row = rows.find((item) => item.id === id);
    ok(row);
    expect(row.values[0]).toBe("verified");
    // oracle-change: Only Gaussian Blur was reopened in Compositor 2.2.1.
    expect(row.tested).toEqual(id === "smart-filters" ? [2, 3] : [3]);
    expect(row.values[3]).toBe("verified");
    expect(row.sources[0]).toMatch(source);
  }
  const filters = rows.find((item) => item.id === "smart-filters");
  expect(filters?.values[2]).toBe("verified");
  expect(filters?.note).toContain("Gaussian Blur");
  // oracle-change: The city name was changed in the Mac app and edited again in Photoshop.
  const handoff = rows.find((item) => item.id === "psd-handoff");
  ok(handoff);
  expect(handoff.tested).toEqual([0, 1, 3]);
  // oracle-change: GIMP exports masks but the edited text reopened as pixels.
  expect(handoff.values).toEqual(["partial", "verified", "partial", "partial"]);
  expect(handoff.sources[3]).toContain("plug-ins/file-psd/psd-export.c");
  for (const source of handoff.sources.slice(0, 2))
    expect(source).toContain(
      "/fieldwork/visual/template-edits.md#type-on-the-riviera-poster",
    );
  // oracle-change: The note names one poster saved on a Mac, and still says the mask is unchecked.
  expect(handoff.note).toContain("PhotoCraft for Mac");
  expect(handoff.note).toMatch(/We haven’t checked .* mask/);
});

it.each(["photoshop", "figma", "miro", "vs-code"])(
  "keeps %s answers collapsed, readable and linked to evidence",
  async (slug) => {
    const { ComparisonQuestions } =
      await import("./store-comparison-questions");
    const view = render(<ComparisonQuestions slug={slug} />);
    const answers = view.container.querySelectorAll("details");
    // oracle-change: The Figma guide also explains offline prototype export and customizing FigCraft with Claude.
    // oracle-change: The Miro guide answers eight questions. One links to the tldraw guide.
    expect(answers.length).toBe({ figma: 7, miro: 8 }[slug] ?? 5);
    for (const item of answers) {
      expect(item.open).toBe(false);
      const summary = item.querySelector("summary");
      ok(summary);
      expect(summary.textContent).toMatch(/\?$/);
      fireEvent.click(summary);
      expect(item.open).toBe(true);
      expect(item.querySelector("a")?.getAttribute("href")).toMatch(
        // oracle-change: The Figma guide’s first answer links to FigCraft in the Store.
        /^(#|https:\/\/|\/apps\/store\/figcraft\/$|\/apps\/alternatives\/tldraw\/$|\/apps\/reviews\/(?:compositor|photocraft)\/(?:#template-test)?$)/,
      );
    }
  },
);
// oracle-change: Count the clear outcomes from the same 21 published designs (full return, never opening only).
it.each([
  ["FigCraft", 18],
  ["OpenPencil", 12],
] as const)(
  "grades %s on the files with a clear result",
  async (name, total) => {
    const { benchmarkRows, guideScores } =
      await import("../../lib/store-report.server");
    const { alternatives } = await import("./store-alternatives-data");
    const { guideScore } = await import("./store-file-results");
    const { appValues, gradeSample } = await import("./store-scoring");
    const rows = [
      ...benchmarkRows(),
      ...alternatives.flatMap((guide) => guideScores(guide).rows),
    ].filter((row) => row.app === name);
    expect(rows.length).toBeGreaterThan(1);
    for (const row of rows) {
      const cell = appValues(guideScore(row)).cells[1];
      ok(cell);
      expect(cell.value).toBe(0);
      // oracle-change: The note says it in words. The exact count shows beside the grade, checked below.
      expect(cell.fileResult?.detail).toContain("None of the designs passed.");
      expect(gradeSample(cell)).toBe("0 of " + total + " files");
    }
  },
);
it.each(["lightroom", "illustrator", "tldraw"])(
  "starts %s switching questions closed",
  async (slug) => {
    const { ComparisonQuestions } =
      await import("./store-comparison-questions");
    const view = render(<ComparisonQuestions slug={slug} />);
    // oracle-change: Each of these guides has at least five sourced questions, and a new app can add one.
    const total = view.container.querySelectorAll("details").length;
    expect(total).toBeGreaterThanOrEqual(5);
    // Two columns, so an open answer only moves the questions under it.
    const columns = [
      ...view.container.querySelectorAll("#questions > div > div"),
    ].map((column) => column.querySelectorAll("details").length);
    expect(columns).toEqual([Math.ceil(total / 2), Math.floor(total / 2)]);
    expect(view.container.querySelector("details[open]")).toBeNull();
  },
);

it("keeps launch uncertainty visible and excludes the four warm-ups", async () => {
  const { EditorOpen } = await import("./store-editor-open");
  const view = render(<EditorOpen />);
  for (const [editor, interval] of Object.entries({
    // oracle-change: VS Code took over a second, so every app is in seconds, rounded outward.
    Lapce: "0.24–0.30 s",
    Zed: "0.24–0.31 s",
    CodeEdit: "0.49–0.57 s",
    "VS Code": "1.13–1.19 s",
  })) {
    expect(view.getByText(editor).parentElement).toBe(
      view.getByText(interval).parentElement,
    );
  }
  expect(view.getByRole("link").getAttribute("href")).toContain(
    "/editors/readable/README.md",
  );
});

// oracle-change: The Word, Excel and PowerPoint file checks used made-up files, so those pages no longer show them or a grade from them.
it("gives the Office apps no Compatibility grade without tests on real files", async () => {
  const { fileResult } = await import("./store-file-results");
  // oracle-change: GridCraft has an Excel file grade from 20 published workbooks.
  // oracle-change: The same originals have separate opening and return results.
  const { fileGrade } = await import("./store-file-results");
  expect(fileGrade("word", "WordCraft")).toMatchObject({
    passed: 4,
    total: 12,
  });
  expect(fileGrade("word", "GenOffice Docs")).toMatchObject({
    passed: 6,
    total: 12,
  });
  // oracle-change: Two of the three successful returns also matched in Writer’s Mac window.
  expect(fileGrade("word", "LibreOffice Writer")).toMatchObject({
    passed: 2,
    total: 12,
  });
  expect(fileGrade("google-docs", "GenOffice Docs")).toMatchObject({
    passed: 7,
    total: 12,
  });
  expect(fileGrade("google-docs", "LibreOffice Writer")).toMatchObject({
    passed: 5,
    total: 12,
  });
  expect(fileResult("DeckCraft")).toBeDefined();
  expect(
    ["PhotoCraft", "FigCraft", "VS Code (OSS)"].filter(fileResult),
    // oracle-change: FigCraft has a result from the edit and return test. PhotoCraft has 19 published templates.
  ).toEqual(["PhotoCraft", "FigCraft", "VS Code (OSS)"]);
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
  const { compositorPsdGrade, PsdFidelity, psdGrade, psdNote } =
    await import("./store-file-fidelity");
  const view = render(<PsdFidelity />);
  // oracle-change: Both grades now come from the Mac apps, with a saved copy opened in Photoshop.
  expect(psdGrade).toEqual({ passed: 17, total: 22 });
  expect(compositorPsdGrade).toEqual({ passed: 9, total: 22 });
  // oracle-change: The samples no longer count. Both apps show a template count without a letter.
  const { fileGrade } = await import("./store-file-results");
  expect(psdNote).toContain("22 small sample files");
  expect(view.container.textContent).toContain(psdNote);
  for (const app of ["PhotoCraft", "Compositor"])
    expect(fileGrade("photoshop", app)).toMatchObject({
      total: 19,
      // oracle-change: The detail says it in words, and the total above keeps the count.
      detail: expect.stringContaining("of the Photoshop templates"),
    });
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
  // oracle-change: The panel links only to the Mac app results. The CSV also holds an older web test.
  expect(
    // oracle-change: The page lead reworded this text.
    view.getByText("How the two Mac apps compare").getAttribute("href"),
  ).toMatch(/\/psd-import\/mac-apps\/README\.md$/);
  expect(
    view.container.querySelector('a[href$="/psd/results.csv"]'),
  ).toBeNull();
});

it("reopens a real PSD example from a shared link and tracks later selections", async () => {
  const { FileGallery, psdExamples } = await import("./store-file-fidelity");
  // oracle-change: The page has one PSD sample, so a second entry stands in for the next one.
  const [nebula] = psdExamples;
  ok(nebula);
  const files = [
    { ...nebula, name: "Second sample", anchor: "psd-second" },
    nebula,
  ];
  const previous = location.href;
  try {
    history.replaceState(null, "", "/apps/alternatives/photoshop/");
    const gallery = render(<FileGallery files={files} />);
    // oracle-change: Preserve deep links and history navigation on the new native artwork examples.
    fireEvent.click(gallery.getByRole("button", { name: "Omega Nebula" }));
    expect(location.hash).toBe("#psd-m17");
    gallery.unmount();
    const reopened = render(<FileGallery files={files} />);
    expect(
      reopened.getByRole("button", { name: "Omega Nebula", pressed: true }),
    ).toBeTruthy();
    history.replaceState(null, "", "#psd-second");
    fireEvent(window, new HashChangeEvent("hashchange"));
    expect(
      reopened.getByRole("button", {
        name: "Second sample",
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
    // oracle-change: The checked Word guide compares 26 features, with opening Word files and printing added.
    // oracle-change: The button only says how many there are in all.
    name: "Show all 26 features",
  });
  fireEvent.click(toggle);
  expect(visible()).toHaveLength(26);
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  // oracle-change: The checked Word guide lists every feature itself, so no rows come from the extra checks.
  expect(visible().map((cell) => cell.parentElement?.id)).toEqual(
    grid.rows.map(({ id }) => "matrix-" + id),
  );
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
    // oracle-change: The button only says how many there are in all.
    name: "Show all 5 tasks",
  });
  const bars = view
    .getAllByText("Task 1", { selector: "span" })[0]
    ?.parentElement?.querySelectorAll<HTMLElement>("span[style*='%']");
  // oracle-change: A bar is now elapsed time, so the faster app’s is shorter.
  expect(bars?.[0]?.style.width).toBe("50%");
  expect(bars?.[1]?.style.width).toBe("100%");
  const last = view.getAllByText("Task 5", {
    selector: "span",
  })[0]?.parentElement;
  expect(last?.hidden).toBe(true);
  fireEvent.click(toggle);
  expect(last?.hidden).toBe(false);
  fireEvent.click(toggle);
  expect(last?.hidden).toBe(true);
});

it("needs 10 files for a file grade above zero", async () => {
  const { fileGrade } = await import("./store-file-results");
  // An app that can’t open the file type gets its zero without a set of files.
  const tooFew = Object.entries(fileGrades).flatMap(([slug, { passed }]) =>
    Object.entries(passed)
      .filter(
        ([app, count]) => count > 0 && (fileGrade(slug, app)?.total ?? 0) < 10,
      )
      .map(([app]) => app + " in " + slug),
  );
  expect(tooFew).toEqual([]);
});

it("gives the 3-app phone feature column room so words like Suggestions stay intact", () => {
  const warpGrid = guideData("warp")?.grid;
  ok(warpGrid);
  const view = render(<FeatureReport slug="warp" grid={warpGrid} />);
  const featureHeader = view.container.querySelector("thead th");
  ok(featureHeader);
  expect(featureHeader.className).toContain("w-[clamp(34%,100%_-_222px,38%)]");
  const appHeaders = Array.from(
    view.container.querySelectorAll("thead th"),
  ).slice(1);
  expect(appHeaders).toHaveLength(3);
  for (const th of appHeaders) {
    expect(th.className).toContain("max-[420px]:text-[10px]");
  }
  const suggestionsButton = view.getByRole("button", {
    name: "Suggestions as you type",
  });
  expect(suggestionsButton.className).toContain("wrap-break-word");
  expect(suggestionsButton.className).not.toContain("[overflow-wrap:anywhere]");
});

it("shows the app action only while the review navigation is docked", async () => {
  const { SectionNav } = await import("./store-guide-parts");
  const view = render(
    <SectionNav
      sections={{ interface: true }}
      action={<button>Get app</button>}
    />,
  );
  const nav = view.getByRole("navigation");
  for (const top of [380, 64, 100]) {
    nav.getBoundingClientRect = () => new DOMRect(0, top, 900, 58);
    fireEvent.scroll(window);
    expect(Boolean(view.queryByText("Get app"))).toBe(top === 64);
  }
});
