// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import {
  cleanup,
  render as testingRender,
  within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, assert, it, expect } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import {
  recordedFieldwork,
  storeFieldwork,
} from "../../lib/store-fieldwork.server";
import { benchmarkRows, guideScores } from "../../lib/store-report.server";
import { reviewReport } from "../../lib/store-review.server";
import { reviews } from "./guides";
import { startScreens } from "./guides/capcut-performance";
import { guideData } from "./guides/comparisons";
import { googleSheetsTrial } from "./guides/google-sheets-performance";
import { photocraftCompositorTrial } from "./guides/photocraft-compositor-performance";
import {
  compositorPhotocraftTrial,
  pixelmatorTrial,
} from "./guides/pixelmator-performance";
import { alternatives } from "./store-alternatives-data";
import { UserFeedback } from "./store-community";
import {
  gradedTasks,
  matchedTasks,
  speedRatios,
  speedScores,
  trialNames,
  withoutQuickTasks,
  type Trial,
  WorkflowTrial,
  unlinkedSpeeds,
} from "./store-fieldwork";
import { guideScore } from "./store-file-results";
import { appGrades, GradeTable } from "./store-grade-table";
import { appValues } from "./store-scoring";

afterEach(cleanup);

function render(ui: ReactNode) {
  return testingRender(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      {ui}
    </AgentNativeI18nProvider>,
  );
}

it("gives an app with only bug reports no bar and no grade", () => {
  // oracle-change: RustyFiles now has user reports, so this uses an app with bug reports alone.
  const item = { name: "Example", sources: [], bugReports: { GitHub: 5 } };
  const v = render(
    <UserFeedback id="reports" name={item.name} reports={item} />,
  );
  // oracle-change: Bug reports no longer count as user feedback, so the block says so.
  // oracle-change: Our search missed real posts, so we no longer say an app has too few reports.
  // oracle-change: The block now says how many reports a grade needs.
  expect(v.getByText("A grade needs 3 reports.")).toBeTruthy();
  // oracle-change: Support totals stay hidden until the feedback bar appears.
  expect(v.queryByText(/bug reports on GitHub/)).toBeNull();
  expect(v.queryByRole("img")).toBeNull();
  expect(v.getByRole("heading", { level: 3 }).textContent).toBe(
    "What people say about " + item.name,
  );
});

// oracle-change: Steve approved showing the counts from the first report on, on December 24, 2026.
it("shows feedback sources, accessible counts and support totals from the first report on", async () => {
  const { feedbackMarkdown } = await import("./store-community-data");
  for (const total of [3, 19, 20]) {
    const reports = {
      name: "Example",
      sources: [
        {
          label: "Hacker News",
          counts: [total - 3, 1, 2] as [number, number, number],
        },
      ],
      bugReports: { GitHub: 7 },
    };
    const view = render(
      <UserFeedback id="reports" name={reports.name} reports={reports} />,
    );
    expect(view.getByRole("img").getAttribute("aria-label")).toBe(
      total - 3 + " positive, 1 mixed, 2 negative",
    );
    for (const text of [
      view.container.textContent,
      feedbackMarkdown(reports),
    ]) {
      expect(text).toContain(total + " reports");
      expect(text).toContain("Hacker News");
      expect(text).toContain("7 bug reports on GitHub");
    }
    cleanup();
  }
});

it("requires the same repeated task for every product in a speed comparison", () => {
  // oracle-change: The checked guide leaves these timings out, so this reads the recorded runs.
  const trial = recordedFieldwork("tldraw")?.trial;
  assert.isDefined(trial);
  // oracle-change: Only full PNG export and warm reload have six comparable pairs. Drawing was driver-bound.
  expect(matchedTasks(["Excalidraw", "tldraw"], trial)).toEqual([
    {
      task: "Export 96 rectangles as PNG",
      values: [expect.closeTo(545.304, 4), expect.closeTo(352.3785, 4)],
    },
    {
      task: "Reload 96 rectangles from a warm cache",
      values: [expect.closeTo(148.051, 4), expect.closeTo(260.7185, 4)],
    },
  ]);
  expect(matchedTasks(["Excalidraw", "tldraw", "Miro"], trial)).toEqual([]);
  expect(matchedTasks(["tldraw"], trial)).toEqual([]);
  expect(
    matchedTasks(["Excalidraw", "tldraw"], {
      ...trial,
      runs: trial.runs.map((run) => ({
        ...run,
        tasks: run.tasks.map((task) => ({ ...task, ms: task.ms.slice(0, 2) })),
      })),
    }),
  ).toEqual([]);
});

it("requires unique tasks and participants before awarding a speed score", () => {
  const jump = { task: "Jump", ms: [1, 2, 3] };
  const select = { task: "Select", ms: [4, 5, 6] };
  const a = { app: "A", tasks: [jump, jump] };
  const b = { app: "B", tasks: [jump, select] };
  const trial = {
    summary: "",
    method: "",
    source: "",
    images: [],
    runs: [a, b],
  };
  expect(speedRatios(["A", "B"], trial)).toEqual([null, null]);
  expect(matchedTasks(["B", "A"], trial)).toEqual([]);
  expect(matchedTasks(["B", "B"], trial)).toEqual([]);
  const padded = { ...jump, task: "Jump " };
  expect(
    matchedTasks(["A", "B"], {
      ...trial,
      runs: [{ ...a, tasks: [jump, padded, select] }, b],
    }),
  ).toEqual([{ task: "Select", values: [5, 5] }]);
  expect(
    matchedTasks(["A", "B"], { ...trial, runs: [{ ...b, app: "A" }, b, b] }),
  ).toEqual([]);
  const distinct = { ...trial, runs: [{ ...a, tasks: [jump, select] }, b] };
  // oracle-change: Two shared tasks no longer earn a grade.
  expect(speedRatios(["A", "B"], distinct)).toEqual([null, null]);
});

it("grades speed on three shared tasks, combined with a geometric mean", () => {
  const run = (app: string, ...times: number[]) => ({
    app,
    tasks: times.map((s, i) => ({
      task: "Task " + i,
      ms: [s * 1000, s * 1000, s * 1000],
    })),
  });
  const trial = {
    summary: "",
    method: "",
    source: "",
    images: [],
    runs: [run("A", 1, 1, 8), run("B", 1, 1, 1)],
  };
  // The median of 1, 1 and 8 would hide the slow task. A geometric mean doesn’t.
  expect(speedRatios(["A", "B"], trial)).toEqual([
    // oracle-change: Full credit now ends a tenth of a second after the fastest.
    expect.closeTo((8 / 1.1) ** (1 / 3), 10),
    1,
  ]);
  const rename = (item: ReturnType<typeof run>) => ({
    ...item,
    tasks: item.tasks.map((task) => ({ ...task, task: "Another task" })),
  });
  const again = { ...trial, runs: [run("A", 1), run("B", 1)] };
  const extra = { ...again, runs: again.runs.map(rename) };
  const two = { ...trial, runs: [run("A", 1, 8), run("B", 1, 1)] };
  expect(speedRatios(["A", "B"], two)).toEqual([null, null]);
  // Another trial’s tasks count only when it’s marked as graded.
  expect(speedRatios(["A", "B"], two, [extra])).toEqual([null, null]);
  expect(speedRatios(["A", "B"], two, [{ ...extra, graded: true }])).toEqual([
    // oracle-change: Full credit now ends a tenth of a second after the fastest.
    expect.closeTo((8 / 1.1) ** (1 / 3), 10),
    1,
  ]);
  // Timing the same task again doesn’t make it a third task.
  expect(speedRatios(["A", "B"], two, [{ ...again, graded: true }])).toEqual([
    null,
    null,
  ]);

  // Two valid runs of one task aren’t enough, so only two tasks are left.
  const short = {
    ...trial,
    runs: trial.runs.map((item) => ({
      ...item,
      tasks: item.tasks.map((task, i) =>
        i ? task : { ...task, ms: [1000, 1000] },
      ),
    })),
  };
  expect(speedRatios(["A", "B"], short)).toEqual([null, null]);
});
it("scores a test with a new app apart, and pools one without", () => {
  const run = (app: string, ...times: number[]) => ({
    app,
    tasks: times.map((s, i) => ({
      task: "Task " + i,
      ms: [s * 1000, s * 1000, s * 1000],
    })),
  });
  const first = {
    summary: "",
    method: "",
    source: "",
    images: [],
    graded: true,
    runs: [run("A", 1, 1, 1), run("B", 2, 2, 2)],
  };
  const second = {
    ...first,
    runs: [run("A", 2, 2, 2), run("B", 1, 1, 1), run("C", 1, 1, 1)],
  };
  // oracle-change: A graded test with an app the main test lacks is scored apart, so the first test keeps A’s and B’s grades. As the main test it pools the smaller test instead, so the grades follow it.
  expect(speedRatios(["A", "B"], first, [second])).toEqual([
    1,
    expect.closeTo(2 / 1.1, 10),
  ]);
  expect(speedRatios(["A", "B"], second, [first])).toEqual([
    expect.closeTo(2 / 1.1, 10),
    1,
  ]);
});
it("keeps sources and feature cells aligned with the products in each English guide", () => {
  for (const guide of alternatives) {
    expect(storeFieldwork("es-ES", guide.slug)).toBeUndefined();
    const grid = storeFieldwork("en-US", guide.slug)?.grid;
    if (!grid) continue;
    assert.isAtLeast(grid.rows.length, 1);
    for (const row of grid.rows) {
      assert.lengthOf(row.values, grid.apps.length);
      assert.lengthOf(row.sources, grid.apps.length);
      // oracle-change: Mail and Calendar now cite their public templates too.
      assert.isTrue(row.sources.some(Boolean) || Boolean(row.note));
      for (const [i, url] of row.sources.entries()) {
        if (/^Agent-Native (Mail|Calendar)$/.test(grid.apps[i] ?? ""))
          assert.match(
            url,
            /^$|^https:\/\/([a-z]+\.)?agent-native\.com(\/|$)|^https:\/\/github\.com\/BuilderIO\/agent-native\/blob\/main\/templates\/(mail|calendar)\//,
          );
        // oracle-change: A guide with its own file leaves a source empty where it has none, but every row needs one.
        // oracle-change: CapCut cites our own checks: the page's scoring section, or a picture we took.
        // oracle-change: The Premiere Pro and Final Cut Pro guides cite the scoring section for our own FilmCraft checks.
        // oracle-change: The Apple Notes, PowerPoint and Finder guides cite it for features we tried in those apps.
        // oracle-change: The Google Sheets and Notion guides cite it for features we tried in Univer Sheets and Notion.
        // oracle-change: The Word guide cites it for opening and printing documents, which we tried in the apps.
        // oracle-change: The Excel guide leaves a source empty where the evidence is our own test, backed by its tested list.
        else if (
          [
            // oracle-change: Outlook cites the Mac snooze check in its scoring section.
            "outlook",
            "premiere-pro",
            "final-cut-pro",
            "apple-notes",
            "powerpoint",
            "finder",
            "google-sheets",
            "notion",
            "word",
          ].includes(guide.slug) &&
          url.startsWith("#")
        )
          assert.equal(url, "#scoring");
        else if (guide.slug === "capcut" && /^[#/]/.test(url))
          assert.match(
            url,
            /^(#scoring|\/store-preview\/guides\/capcut\/[\w-]+\.webp)$/,
          );
        else if (url || !guideData(guide.slug))
          assert.equal(new URL(url).protocol, "https:");
      }
    }
  }
});

// oracle-change: The sync, file command and terminal tests moved whole to store-fieldwork-browsers-files and store-fieldwork-code-ai-data.
it.each([
  {
    slug: "photoshop",
    apps: ["Photoshop", "Compositor"],
    times: [
      [47.569, 133.772],
      [51.291, 125.666],
    ],
  },
])("matches only the timed pair for $slug", ({ slug, apps, times }) => {
  // oracle-change: These shortcuts are too quick for the page, so this reads the recorded runs.
  const data = recordedFieldwork(slug);
  assert.isDefined(data?.trial);
  // oracle-change: Small-image shortcuts are a secondary diagnostic below the native large PSD trial.
  const trial =
    slug === "photoshop"
      ? data.additionalTrials?.find((t) =>
          t.runs.some((r) =>
            r.tasks.some((task) => task.task === "Duplicate a layer"),
          ),
        )
      : data.trial;
  assert.isDefined(trial);
  expect(trialNames({ trial })).toEqual(apps);
  expect(matchedTasks(apps, trial).map((row) => row.values)).toEqual(
    times.map((row) => row.map((v) => expect.closeTo(v, 3))),
  );
  expect(speedRatios(apps, trial)).toEqual([null, null]);
  for (const run of trial.runs)
    expect(run.tasks.map(({ ms }) => ms.length)).toEqual([6, 6]);
});

// oracle-change: One run on December 28 timed all four browsers and replaced both earlier Mac tests.
it("grades all four browsers on the Google Chrome page from one Mac test", () => {
  const guide = alternatives.find((page) => page.slug === "google-chrome");
  const brave = reviews.find((item) => item.id === "brave");
  assert(guide && brave);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  const speed = (id: string) => rows.find((row) => row.id === id)?.performance;
  expect(originalScores.performance).toBeCloseTo(47.277, 3);
  expect(speed("brave")).toBeCloseTo(47.41, 2);
  expect(speed("zen")).toBe(100);
  expect(speed("firefox")).toBe(100);
  const { score } = reviewReport(brave);
  expect(score.performance).toEqual(speed("brave"));
  // oracle-change: The Linux runs are now ungraded.
  const linux = fieldwork?.additionalTrials?.at(0);
  assert(linux);
  expect(linux.graded).toBeFalsy();
  expect(linux.runs.map((run) => run.app)).toEqual([
    "Firefox",
    "Brave",
    "Zen",
    "Chromium",
  ]);
});

// oracle-change: Figma now has a separate viewing test, while the three editing scores stay unchanged.
it("keeps Figma viewing separate from the three editing grades", () => {
  const guide = alternatives.find((page) => page.slug === "figma");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  // oracle-change: Viewing was retimed on Dec 30, with the same pinch zoom in both apps.
  expect(originalScores.performance).toBeCloseTo(68.09, 1);
  const viewing = fieldwork?.additionalTrials?.at(0);
  assert(viewing?.apart);
  const [figma, figcraft] = speedRatios(["Figma", "FigCraft"], viewing);
  assert(figma && figcraft);
  expect(100 / figma).toBeCloseTo(68.09, 1);
  expect(100 / figcraft).toBeCloseTo(100, 4);
  const speed = (id: string) => rows.find((row) => row.id === id)?.performance;
  expect(speed("figcraft")).toBe(100);
  // oracle-change: The editing grades come from the Dec 30 test, which exports an A2 poster.
  expect(speed("openpencil")).toBeCloseTo(27.72, 1);
  expect(speed("design")).toBeCloseTo(18.69, 1);
  const summary = fieldwork?.trial?.summary;
  // oracle-change: The method describes the made-up drawings used on Dec 30.
  expect(fieldwork?.trial?.method).toContain(
    "The drawings were simple made-up shapes",
  );
  expect(fieldwork?.trial?.method).toContain("Figma wasn’t in this test.");
  // oracle-change: The ownership note reads as part of the sentence now.
  expect(summary).toContain("Agent-Native Design, which we make,");
  // oracle-change: FigCraft no longer leads every job; export is about level with OpenPencil.
  expect(summary).toContain("all three finished in just over a second");
});

// oracle-change: All three public web editors completed the same picture board.
it("grades the three web editors together on the picture board", () => {
  const guide = alternatives.find((page) => page.slug === "tldraw");
  assert(guide);
  const { originalScores, rows } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(83.7682, 3);
  expect(rows.find((row) => row.app === "Excalidraw")?.performance).toBe(100);
  expect(rows.find((row) => row.app === "AFFiNE")?.performance).toBeCloseTo(
    2.6523,
    3,
  );
  expect(
    rows.find((row) => row.app === "Excalidraw")?.performanceNote,
  ).toContain("560 pictures");
});

it("uses the sticky-note board for Miro and the Excalidraw review", () => {
  const guide = alternatives.find((page) => page.slug === "miro");
  const review = reviews.find((item) => item.id === "excalidraw");
  assert(guide && review);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(22.85, 2);
  expect(fieldwork?.trial?.runs.map((r) => r.app)).toEqual([
    "Miro",
    "Excalidraw",
  ]);
  const row = rows.find((r) => r.app === "Excalidraw");
  expect(row?.performance).toBe(100);
  // oracle-change: Keep the board size in timings and share the storage caveat.
  expect(fieldwork?.trial?.method).toContain("1,600 sticky notes");
  const note = fieldwork?.trial?.gradeNotes?.Miro;
  expect(note).toContain("saved in the browser");
  expect(note).toContain("over the internet");
  expect(row?.performanceNote).toBe(note);
  expect(reviewReport(review).score.performance).toBe(100);
  expect(reviewReport(review).score.performanceNote).toBe(note);
});

// oracle-change: Only Lucidchart still borrows the seating-chart grade.
it.each(["lucidchart"])(
  "keeps Excalidraw’s seating-chart speed on the %s guide",
  (slug) => {
    const guide = alternatives.find((page) => page.slug === slug);
    assert(guide);
    const row = guideScores(guide).rows.find(
      (item) => item.app === "Excalidraw",
    );
    // oracle-change: These guides retain the earlier seating charts, including the evidence link.
    expect(row?.performance).toBe(100);
    expect(row?.performanceNote).toContain("ran offline");
    expect(row?.performanceHref).toContain("/tldraw-excalidraw/README.md");
    expect(row?.performanceNote).toContain(
      `${guide.name} wasn’t in that test.`,
    );
    expect(row?.performanceNote).toContain("3,240 seats per chart");
    expect(row?.performanceNote).not.toContain("AFFiNE");
  },
);

// oracle-change: One December 28 Mac session times all three apps on the same flowchart jobs.
it("grades OmniGraffle, Excalidraw and Graphviz Online from one Mac session", () => {
  const guide = alternatives.find((g) => g.slug === "omnigraffle");
  const review = reviews.find((r) => r.id === "graphviz");
  assert(guide && review);
  const { originalScores, rows } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(64.35, 1);
  expect(rows.find((r) => r.app === "Excalidraw")?.performance).toBeCloseTo(
    85.78,
    1,
  );
  expect(
    rows.find((r) => r.app === "Graphviz Online")?.performance,
  ).toBeCloseTo(35.49, 1);
  expect(reviewReport(review).score.performance).toBeCloseTo(35.49, 1);
});

// oracle-change: The December 30 online trial now sets both grades. The offline trial stays separate.
it("uses the December 30 rounds and retains the separate seating chart grade", () => {
  const guide = alternatives.find((page) => page.slug === "lucidchart");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(23.35, 2);
  const current = rows.find((row) => row.app === "draw.io");
  expect(current?.performance).toBeCloseTo(89.59, 2);
  expect(current?.performanceRange?.map((n) => n.toFixed(1))).toEqual([
    "87.0",
    "93.7",
  ]);
  const old = fieldwork?.additionalTrials?.at(1);
  const [score] = speedScores(["draw.io", "Excalidraw"], old);
  // oracle-change: The December 30 rerun of five rounds, timed to the finished picture, gives draw.io a B.
  expect(score?.score).toBeCloseTo(89.9048, 3);
  // oracle-change: The range now leaves out each of the five new rounds.
  expect(score?.range?.[0]).toBeCloseTo(89.7908, 3);
  expect(score?.range?.[1]).toBeCloseTo(90.1458, 3);
  // oracle-change: The note states how close the B is to an A.
  expect(old?.gradeNotes?.["draw.io"]).toContain("from 89.79 to 90.15");
});

// oracle-change: The new three-app test includes the wait for a usable page.
// oracle-change: One end rule for every speed test (Dec 30): a fading highlight no longer counts in ChartDB's rename.
it("grades three diagram editors on the same 1,600 tables", () => {
  const guide = alternatives.find((page) => page.slug === "dbdiagram-io");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(73.04, 1);
  expect(fieldwork?.additionalTrials ?? []).toHaveLength(0);
  const speed = (id: string) => rows.find((row) => row.id === id)?.performance;
  const summary = fieldwork?.trial?.summary;
  expect(speed("drawdb")).toBeCloseTo(18.92, 1);
  expect(speed("chartdb")).toBeCloseTo(38.3, 1);
  // oracle-change: Lead with which edits were faster and keep workload counts in the method.
  expect(summary).toContain("ChartDB responded fastest to smaller edits");
  expect(summary).toContain("renaming a column or deleting a table");
  expect(summary).toContain("Smaller diagrams may behave differently.");
  // oracle-change: The test details specify the dataset instead of the opening sentence.
  expect(fieldwork?.trial?.method).toContain("1,600 tables and 1,599 links");
});

// oracle-change: The December 28 Mac test times all three mail apps together, so the Linux run left the page.
it("grades Outlook, Thunderbird and MailCraft from one Mac test", () => {
  const guide = alternatives.find((page) => page.slug === "outlook");
  assert(guide);
  const { originalScores, rows } = guideScores(guide);
  const data = storeFieldwork("en-US", "outlook");
  assert(data?.trial);
  expect(data.additionalTrials).toBeUndefined();
  const apps = ["Microsoft Outlook", "Thunderbird", "MailCraft"];
  for (const run of data.trial.runs)
    expect(run.tasks.map((t) => t.actions)).toEqual([1, 3, 7]);
  expect(speedScores(apps, data.trial).map((s) => s?.score.toFixed(2))).toEqual(
    // oracle-change: Two more start rounds on the Outlook test make five, which moves these speed scores slightly.
    // oracle-change: Our own waits come off the message opening times of all three.
    ["41.42", "57.71", "100.00"],
  );
  expect(originalScores.performance).toBeCloseTo(41.42, 2);
  expect(rows.find((item) => item.id === "mailcraft")?.performance).toBe(100);
  expect(
    rows.find((item) => item.app === "Thunderbird")?.performance,
  ).toBeCloseTo(57.71, 2);
});

// oracle-change: The December 27 Mac test times all three editors on the same three jobs.
it("grades MarkText, Typora and Zettlr from one Mac test", () => {
  const data = storeFieldwork("en-US", "typora");
  assert(data?.trial);
  const apps = ["MarkText", "Typora", "Zettlr"];
  expect(speedScores(apps, data.trial).map((s) => s?.score.toFixed(1))).toEqual(
    // oracle-change: The PDF times now include the wait for the save window.
    ["29.2", "45.2", "93.5"],
  );
  expect(data.additionalTrials).toBeUndefined();
  expect(storeFieldwork("fr-FR", "typora")).toBeUndefined();
});

// oracle-change: The paired query study has only two tasks, so it earns no grade. CSV export remains a separate diagnostic.
it("separates the CSV save from database query speed", () => {
  // oracle-change: The checked guide leaves these timings out, so this reads the recorded runs.
  const data = recordedFieldwork("datagrip");
  assert.isDefined(data?.trial);
  assert.isDefined(data.grid);
  // oracle-change: Two query tasks no longer earn a grade.
  expect(
    matchedTasks(data.grid.apps, data.trial).map(({ values }) => values),
  ).toEqual([
    [expect.closeTo(404.549, 3), expect.closeTo(144.947, 3)],
    [expect.closeTo(390.546, 3), expect.closeTo(112.688, 3)],
  ]);
  expect(speedRatios(data.grid.apps, data.trial)).toEqual([null, null]);
  const csv = data.additionalTrials?.[0];
  assert.isDefined(csv);
  const view = render(<WorkflowTrial trial={csv} names={data.grid.apps} />);
  expect(view.getByRole("heading").textContent).toContain("CSV");
  // oracle-change: What we timed and how is in the details, and the result comes first.
  expect(view.getByText(/already run the query/).closest("details")).not.toBe(
    null,
  );
  expect(matchedTasks(data.grid.apps, csv)).toHaveLength(1);
  expect(speedRatios(data.grid.apps, csv)).toEqual([null, null]);
});

// oracle-change: The checked Google Sheets guide leaves out the old cell-selection timings.
// oracle-change: The Dec 31 sitting replaced the Dec 28 one, with ends read from recorded frames.
it("grades Google Docs and four editors from one test", () => {
  const guide = alternatives.find((page) => page.slug === "google-docs");
  assert(guide);
  const { rows, originalScores, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(25.69, 2);
  for (const [app, score] of [
    ["LibreOffice Writer", 100],
    ["WordCraft", 78.56],
    ["GenOffice Docs", 43.72],
    ["ONLYOFFICE Document Editor", 31.15],
  ] as const) {
    expect(rows.find((row) => row.app === app)?.performance).toBeCloseTo(
      score,
      2,
    );
  }
  expect(fieldwork?.additionalTrials?.some((test) => test.graded)).toBe(false);
});

// oracle-change: One Mac test on Dec 28 timed all five editors on one file, so it grades GenOffice Docs too.
it("grades all five word processors from one test", () => {
  const guide = alternatives.find((page) => page.slug === "word");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(32.99, 2);
  const speed = (app: string) =>
    rows.find((row) => row.app === app)?.performance;
  expect(speed("WordCraft")).toBeCloseTo(48.78, 2);
  expect(speed("LibreOffice Writer")).toBe(100);
  expect(speed("ONLYOFFICE Document Editor")).toBeCloseTo(6.66, 2);
  expect(speed("GenOffice Docs")).toBeCloseTo(15.38, 2);
  const older = fieldwork?.additionalTrials?.at(0);
  assert(older && !older.graded && !older.apart);
});

// oracle-change: CADCraft, LibreCAD and QCAD Community completed their own Linux test on December 26.
// oracle-change: One Mac session on Dec 28 timed all four CAD apps, so it replaces the two-app Mac tests and the Linux test.
// oracle-change: LibreCAD's move now ends at the last visible change (Dec 30), which lowers the other three scores.
// oracle-change: One end rule for every speed test (Dec 30): the result complete and readable, menus and dialogs closed.
it("grades all four CAD apps from one Mac session", () => {
  const guide = alternatives.find((page) => page.slug === "autocad");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(39.05, 1);
  const speed = (app: string) =>
    rows.find((row) => row.app === app)?.performance;
  expect(speed("CADCraft")).toBeCloseTo(87.41, 1);
  expect(speed("LibreCAD")).toBeCloseTo(73.23, 1);
  expect(speed("QCAD Community")).toBeCloseTo(22.35, 1);
  expect(fieldwork?.additionalTrials ?? []).toEqual([]);
  for (const [id, score] of [
    ["cadcraft", 87.41],
    ["librecad", 73.23],
    ["qcad", 22.35],
  ] as const) {
    const review = reviews.find((item) => item.id === id);
    assert(review);
    const report = reviewReport(review);
    expect(report.trials.map((trial) => trial.source)).toEqual([
      fieldwork?.trial?.source,
    ]);
    expect(report.originalScores.performance).toBeCloseTo(39.05, 1);
    expect(report.score.performance).toBeCloseTo(score, 1);
  }
});

it("grades four spreadsheets from one Mac test and keeps GridCraft's Excel grade", () => {
  const guide = alternatives.find((page) => page.slug === "google-sheets");
  assert(guide);
  const { rows, originalScores, fieldwork } = guideScores(guide);
  // oracle-change: One Mac test on December 30 and 31 times all four apps on the Google Sheets page.
  const speed = (app: string) =>
    rows.find((row) => row.app === app)?.performance;
  // oracle-change: Linked tests are now scaled job by job and need the same jobs and close shared times.
  // oracle-change: Univer Sheets was rerun within 15% of GridCraft, so it’s on Google Sheets’ scale.
  // oracle-change: The December 30 rerun stops each clock when every visible result cell has updated.
  expect(speed("Univer Sheets")).toBeCloseTo(4.986, 2);
  // oracle-change: LibreOffice Calc ran the same three jobs against GridCraft’s web edition on December 28.
  expect(speed("LibreOffice Calc")).toBeCloseTo(100, 2);
  // oracle-change: Google Sheets and GridCraft’s web edition completed three jobs on the same workbook.
  const scores = speedScores(["Google Sheets", "GridCraft"], fieldwork?.trial);
  expect(scores[0]?.score).toBeCloseTo(56.91, 2);
  expect(scores[1]?.score).toBeCloseTo(100, 2);
  // oracle-change: Calc’s faster recalculating now counts for every app in the column.
  expect(originalScores.performance).toBeCloseTo(22.76, 2);
  const excelGuide = alternatives.find((page) => page.slug === "excel");
  assert(excelGuide);
  expect(speed("GridCraft")).toBe(
    guideScores(excelGuide).rows.find((row) => row.app === "GridCraft")
      ?.performance,
  );
  // oracle-change: One Mac test on December 30 and 31 times all four apps on the Google Sheets page.
  expect(fieldwork?.additionalTrials ?? []).toEqual([]);
  expect(fieldwork?.trial?.runs.map(({ tasks }) => tasks.length)).toEqual([
    3, 3, 3, 3,
  ]);
});

it("says what the GridCraft build check found before the Sheets test ships", () => {
  expect(googleSheetsTrial.method).not.toContain("TODO_BUILD_CHECK");
});

// oracle-change: One Mac session on Dec 28 timed all three apps on the same MIDI song, so it replaces the separate audio and MIDI tests.
it("grades Ableton Live, openDAW and Helio from one session", () => {
  const guide = alternatives.find((page) => page.slug === "ableton-live");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(71.02, 1);
  const speed = (app: string) =>
    rows.find((row) => row.app === app)?.performance;
  expect(speed("Helio")).toBeCloseTo(91.8, 1);
  expect(speed("openDAW")).toBeCloseTo(8.3, 1);
  expect(fieldwork?.additionalTrials ?? []).toEqual([]);
  expect(fieldwork?.trial?.runs.map(({ tasks }) => tasks.length)).toEqual([
    3, 3, 3,
  ]);
});

// oracle-change: The December 28 test includes all three apps, starting with the same PDF open.
it("grades all three PDF editors on the same extract, merge and organize jobs", () => {
  const guide = alternatives.find((page) => page.slug === "acrobat");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(85.05, 2);
  expect(originalScores).not.toHaveProperty("performanceRange");
  const speed = (app: string) =>
    rows.find((row) => row.app === app)?.performance;
  expect(speed("PdfCraft")).toBeCloseTo(79.06, 2);
  expect(speed("ONLYOFFICE Document Editor")).toBeCloseTo(17.22, 2);
  // The separate reading test still reports its own results.
  const separate = fieldwork?.additionalTrials?.at(0);
  assert(separate?.apart);
  const apps = separate.runs.map(({ app }) => app);
  const ratios = speedRatios(apps, separate);
  // oracle-change: The December 30 rounds replace the December 28 times.
  const scores = {
    PdfCraft: 94.9,
    "ONLYOFFICE Document Editor": 85.87,
    "Stirling PDF": 53.91,
    Preview: 42.44,
  };
  expect(apps).toEqual(Object.keys(scores));
  Object.values(scores).forEach((score, index) => {
    const ratio = ratios.at(index);
    assert(typeof ratio === "number");
    expect(100 / ratio).toBeCloseTo(score, 2);
  });
  expect(fieldwork?.trial?.runs.map(({ tasks }) => tasks.length)).toEqual([
    3, 3, 3,
  ]);
});

// oracle-change: The December 30 run restarts every app before each try and grades two opens and two renders.
it("uses the shared H.264 test for all three motion graphics grades", () => {
  const guide = alternatives.find((page) => page.slug === "after-effects");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(87.73, 2);
  expect(
    rows.find((row) => row.app === "EffectCraft")?.performance,
  ).toBeCloseTo(31.43, 2);
  expect(
    rows.find((row) => row.app === "HyperFrames")?.performance,
  ).toBeCloseTo(53.81, 2);
  expect(
    fieldwork?.trial?.runs.map(({ tasks }) => tasks.map(({ ms }) => ms.length)),
  ).toEqual([
    // The still takes every app under a second, so the graded jobs leave it out.
    [5, 4, 3, 3],
    [5, 4, 3, 3],
    [5, 4, 3, 3],
  ]);
});

// oracle-change: The Sibelius comparison covers First only, separate from the full product grid.
it.each([
  // oracle-change: The Excel guide dropped its old timings. It has none until the new ones are measured.
  {
    slug: "sibelius",
    apps: ["Sibelius First", "MuseScore Studio"],
    tasks: [
      {
        task: "Select the last measure",
        values: [expect.closeTo(83.991, 3), expect.closeTo(76.579, 3)],
      },
      {
        task: "Select all 32 measures",
        values: [expect.closeTo(63.345, 3), expect.closeTo(64.843, 3)],
      },
    ],
  },
  // oracle-change: Notion now brings its own page, without the StackEdit typing test.
])(
  "keeps the $slug pair separate from the full grid and out of speed grades",
  ({ slug, apps, tasks }) => {
    // oracle-change: The checked Sibelius guide leaves its timings out, so this reads the recorded runs.
    const data = recordedFieldwork(slug);
    assert.isDefined(data?.grid);
    const trial = data.additionalTrials?.at(0);
    assert.isDefined(trial);
    expect(trial.runs.map(({ app }) => app)).toEqual(apps);
    expect(matchedTasks(data.grid.apps, trial)).toEqual([]);
    expect(speedRatios(apps, trial)).toEqual([null, null]);
    expect(matchedTasks(apps, trial)).toEqual(tasks);
    for (const run of trial.runs) {
      expect(run.tasks.map(({ ms }) => ms.length)).toEqual([6, 6]);
    }
  },
);

it.each([
  // oracle-change: The Excel guide has no timing section until its new timings are measured.
  // oracle-change: The checked SOLIDWORKS and Substance 3D Painter guides have no timing section, because nothing in them is timed.
  // oracle-change: Gmail, Superhuman and Google Calendar tests covered older app versions and were removed.
  // oracle-change: The checked Loom and Outlook guides have no timing section.
  // oracle-change: The checked Manus guide has no timing section at all, which is tested below.
])("keeps %s checks without publishing an ineligible timing", (slug) => {
  const data = storeFieldwork("en-US", slug);
  assert.isDefined(data?.grid);
  assert.isDefined(data.trial);
  expect(data.trial.runs).toEqual([]);
  expect(data.trial).not.toHaveProperty("local");
  expect(data.trial.unranked).toBe(true);
  expect(data.trial.summary.trim()).not.toBe("");
  expect(data.trial.method.trim()).not.toBe("");
  expect(matchedTasks(data.grid.apps, data.trial)).toEqual([]);
  const view = render(
    <WorkflowTrial names={data.grid.apps} trial={data.trial} />,
  );
  expect(view.queryByRole("figure")).toBeNull();
  expect(view.container.textContent).not.toMatch(
    /ms median|lower is faster|attempts verified/i,
  );
});

// oracle-change: Concat joined the CapCut test on December 26, with the same four jobs.
it("grades the five timed apps on CapCut and names the different starting screens", () => {
  const guide = alternatives.find((page) => page.slug === "capcut");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  const trial = fieldwork?.trial;
  assert(trial);
  // oracle-change: All five were timed again on December 30, and CapCut’s grade now says how opening was timed.
  expect(originalScores.performance).toBeCloseTo(57.62, 2);
  expect(originalScores.performanceNote).toContain(
    "With those deleted, CapCut and Concat would both get a B for speed.",
  );
  const timed = rows.filter((row) => row.performance !== null);
  expect(timed.map((row) => row.app).sort()).toEqual([
    "Concat",
    "FilmCraft",
    "Kdenlive",
    "Shotcut",
  ]);
  const speed = (app: string) => timed.find((row) => row.app === app);
  // oracle-change: The December 30 rounds replace the earlier times.
  expect(speed("Concat")?.performance).toBeCloseTo(89.3, 2);
  expect(speed("FilmCraft")?.performance).toBeCloseTo(21.95, 2);
  expect(speed("Shotcut")?.performance).toBeCloseTo(27.52, 2);
  expect(speed("Kdenlive")?.performance).toBeCloseTo(21.09, 2);
  const view = render(
    <WorkflowTrial trial={trial} names={trialNames(fieldwork)} />,
  );
  // oracle-change: The result now comes first and how we timed it is in the details.
  expect(
    view
      // oracle-change: One session now covers all five editors.
      .getByText(/We tested CapCut 10\.0\.0/, { selector: "p" })
      .closest("details"),
  ).toBeTruthy();
  expect(view.getByText(new RegExp(startScreens))).toBeTruthy();
});

it("uses the CapCut test for FilmCraft’s review and the four-editor test for Final Cut Pro", () => {
  const capcut = alternatives.find((page) => page.slug === "capcut");
  assert(capcut);
  const source = guideScores(capcut).rows.find(
    (row) => row.app === "FilmCraft",
  );
  assert(source && source.performance !== null);
  const macApp =
    "FilmCraft’s speed grade applies to the Mac app. Get installs the web edition, so it may feel different.";
  // oracle-change: The CapCut page now grades the web edition, so it has no Mac app note.
  expect(source.performanceNote).toBeUndefined();
  const finalCut = alternatives.find((page) => page.slug === "final-cut-pro");
  assert(finalCut);
  const shared = guideScores(finalCut).rows.find(
    (item) => item.app === "FilmCraft",
  );
  // oracle-change: Final Cut Pro’s page now grades FilmCraft from its own test with Final Cut Pro.
  expect(shared?.performance).toBeCloseTo(43.22, 2);
  expect(shared?.performanceNote).toBeUndefined();
  // oracle-change: The Premiere Pro comparison now takes every letter from its own speed test.
  const premiere = alternatives.find((page) => page.slug === "premiere-pro");
  assert(premiere);
  const own = guideScores(premiere).rows.find(
    (item) => item.app === "FilmCraft",
  );
  // oracle-change: Get installs the web edition, so Premiere Pro’s page takes FilmCraft’s letter from the CapCut test of it.
  expect(own?.performanceNote).toContain("our test with CapCut");
  expect(own && "performanceHref" in own && own.performanceHref).toBe(
    "/apps/alternatives/capcut/#performance",
  );
  const review = reviews.find((item) => item.id === "filmcraft");
  assert(review);
  const { score } = reviewReport(review);
  expect(score.performance).toBe(source.performance);
  expect(score.performanceNote).toContain(startScreens);
  // oracle-change: The review takes the web edition’s grade from the CapCut test.
  expect(score.performanceNote).not.toContain(macApp);
  expect(score.performanceNote).not.toContain("Concat");
  // oracle-change: Check the grade warning and the four editors in the separate Premiere trial.
  expect(guideData("premiere-pro")?.trial?.runs.map((run) => run.app)).toEqual([
    "Premiere Pro",
    "Kdenlive",
    "FilmCraft for Mac",
    "Shotcut",
  ]);
  expect(reviewReport(review).originalScores.performanceNote).toContain(
    "Premiere Pro’s speed grade isn’t directly comparable with the other editor’s.",
  );
});

it("sends the Kdenlive and Shotcut reviews to the CapCut comparison for speed", () => {
  const guide = alternatives.find((page) => page.slug === "capcut");
  assert(guide);
  const { rows } = guideScores(guide);
  for (const id of ["kdenlive", "shotcut"]) {
    const review = reviews.find((item) => item.id === id);
    assert(review);
    const { score } = reviewReport(review);
    // oracle-change: These reviews share the measured CapCut scores and identify the original test.
    const source = rows.find((row) => row.app === review.name);
    assert(source && source.performance !== null);
    expect(score.performance).toBe(source.performance);
    expect(score.performanceNote).toContain(
      `${review.name} got its speed letter in our test with CapCut. Premiere Pro wasn’t in that test.`,
    );
    // oracle-change: No notes sit beside the grades of the December 28 test.
    expect(score.performanceNote).not.toContain("“Opening” message");
    const app = { id, name: review.name, icon: id + ".png" };
    const { container } = render(
      <MemoryRouter>
        <GradeTable
          products={[
            appGrades(app, review.name, score, undefined, "reports-" + id),
          ]}
        />
      </MemoryRouter>,
    );
    const link = container.querySelector(
      'a[href="/apps/alternatives/capcut/#performance"]',
    );
    expect(link?.getAttribute("aria-label")).toContain(
      `${review.name} · Performance`,
    );
    // oracle-change: The table writes 15.0 as 15.
    expect(link?.textContent).toContain(
      String(Number(source.performance.toFixed(1))),
    );
  }
});

// oracle-change: The December 31 test of all three apps on a 465-slide deck replaces the December 26 one.
it("grades Pitch, Open Slide and DeckCraft on one 465-slide deck", () => {
  const guide = alternatives.find((page) => page.slug === "pitch");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  // oracle-change: The 465-slide test has its own grades and leaves the table’s alone.
  const long = fieldwork?.additionalTrials?.[0];
  assert(long?.apart);
  const scores = speedScores(["Pitch", "DeckCraft"], long);
  expect(scores[0]?.score).toBeCloseTo(37.6, 1);
  // oracle-change: Pitch’s opening times were read again, so DeckCraft’s slower open counts for more.
  expect(scores[1]?.score).toBeCloseTo(87.6, 1);
  expect(originalScores.performance).toBeCloseTo(44.7, 1);
  const timed = rows.filter((row) => row.performance !== null);
  // The rows are in order of their overall scores.
  // oracle-change: The new test uses a different deck and jobs, and its grades put DeckCraft first.
  expect(timed.map((row) => row.app)).toEqual(["DeckCraft", "Open Slide"]);
  expect(timed[0]?.performance).toBeCloseTo(47.3, 1);
  expect(timed[1]?.performance).toBeCloseTo(28.0, 1);
});

// oracle-change: iTerm2 was timed on December 25 and compared with Warp’s times from December 23.
it("grades iTerm2 against Warp without changing the Warp and Ghostty grades", () => {
  const guide = alternatives.find((page) => page.slug === "warp");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(23.85, 2);
  const speed = (app: string) =>
    rows.find((row) => row.app === app)?.performance;
  expect(speed("Ghostty")).toBe(100);
  // oracle-change: iTerm2 is now on Ghostty’s scale, through Warp.
  expect(speed("iTerm2")).toBeCloseTo(3.92406, 5);
  // No chart puts iTerm2 beside Ghostty.
  const extra = fieldwork?.additionalTrials?.at(0);
  expect(extra?.runs.map(({ app }) => app)).toEqual(["Warp", "iTerm2"]);
  expect(speedRatios(["Warp", "iTerm2"], extra)[0]).toBe(1);
});

// oracle-change: Illustrator joined the map test on December 25, so all three scores were worked out again.
// oracle-change: One Mac session on Dec 28 timed all four drawing apps, so it replaces the three-app and Inkscape tests.
it("grades Illustrator, Inkscape, VectorCraft and SVG-Edit on one map", () => {
  // oracle-change: The December 30 rerun of the four drawing apps, read from the recordings, is published.
  const guide = alternatives.find((page) => page.slug === "illustrator");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(65.2426, 4);
  const speed = (app: string) =>
    rows.find((row) => row.app === app)?.performance;
  expect(speed("VectorCraft")).toBeCloseTo(99.27, 4);
  expect(speed("Inkscape")).toBeCloseTo(58.0033, 4);
  expect(speed("SVG-Edit")).toBeCloseTo(76.1029, 4);
  expect(fieldwork?.additionalTrials ?? []).toHaveLength(0);
  expect(fieldwork?.trial?.method).toContain("Separate AI readers");
});

it("grades compression and conversion across all three apps without pooling the old local test", () => {
  const guide = alternatives.find((page) => page.slug === "tinypng");
  const review = reviews.find((r) => r.id === "squoosh");
  assert(guide && review);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  // oracle-change: The December 30 retiming of the compressors moved Squoosh from D 47.8 to C 50.2.
  expect(originalScores.performance).toBeCloseTo(12.64, 2);
  expect(rows.find((r) => r.id === "squoosh")?.performance).toBeCloseTo(
    50.22,
    2,
  );
  expect(rows.find((r) => r.id === "mazanoke")?.performance).toBe(100);
  expect(reviewReport(review).score.performance).toBeCloseTo(50.22, 2);
  expect(fieldwork?.additionalTrials?.[0]?.graded).toBeFalsy();
  expect(fieldwork?.trial?.method).toContain("synthetic 6000 × 3200 PNG");
});
it("uses the same two-Mac sync test for all three apps and keeps Nextcloud separate", () => {
  const guide = alternatives.find((page) => page.slug === "dropbox");
  const review = reviews.find((r) => r.id === "syncthing");
  assert(guide && review);
  const { originalScores, rows } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(73.2, 1);
  expect(rows.find((r) => r.app === "Syncthing")?.performance).toBeCloseTo(
    76.6,
    1,
  );
  expect(rows.find((r) => r.app === "Google Drive")?.performance).toBeCloseTo(
    14.8,
    1,
  );
  // oracle-change: Syncthing’s large-file time moved 17% between the tests, so Nextcloud keeps its own grade.
  // oracle-change: Nextcloud’s grade now comes from the Dec 28 test that also has Dropbox.
  expect(rows.find((r) => r.app === "Nextcloud")?.performance).toBeCloseTo(
    57.16,
    2,
  );
  // oracle-change: The grade no longer comes from a Linux test, so no note says it does.
  expect(
    rows.find((r) => r.app === "Nextcloud")?.performanceNote,
  ).toBeUndefined();
  expect(reviewReport(review).score.performance).toBeCloseTo(76.6, 1);
});

// oracle-change: AppFlowy, Notion and AFFiNE ran the same three jobs on one Mac on December 27, so one test grades all three.
// oracle-change: AppFlowy’s import now ends when its completion notice appears, not when it disappears.
it("grades Notion, AppFlowy and AFFiNE from one test", () => {
  const guide = alternatives.find((page) => page.slug === "notion");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(14.03, 2);
  const app = (id: string) => rows.find((row) => row.id === id);
  expect(app("appflowy")?.performance).toBeCloseTo(95.69, 2);
  expect(app("affine")?.performance).toBeCloseTo(53.86, 2);
  expect(fieldwork?.trial?.method).toContain(
    "Notion kept 12,346 of them, cutting the paragraph at 100,000 characters",
  );
  const review = reviews.find((item) => item.id === "appflowy");
  assert(review);
  expect(reviewReport(review).score.performance).toBeCloseTo(95.69, 2);
  expect(reviewReport(review).score.performanceNote).toBeUndefined();
});

// oracle-change: InvokeAI ran the Midjourney test’s three jobs on the same Mac, so all three apps share one test.
it("grades Midjourney, ComfyUI and InvokeAI from one test", () => {
  const guide = alternatives.find((page) => page.slug === "midjourney");
  assert(guide);
  const { originalScores, rows } = guideScores(guide);
  expect(originalScores.performance).toBe(100);
  const speed = (id: string) => rows.find((row) => row.id === id)?.performance;
  // oracle-change: InvokeAI’s own times on these jobs replace the grade linked from its December 25 test.
  expect(speed("invokeai")).toBeCloseTo(7.56, 2);
  expect(speed("comfyui")).toBeCloseTo(5.72, 2);
  const review = reviews.find((item) => item.id === "comfyui");
  assert(review);
  expect(reviewReport(review).score.performance).toBeCloseTo(5.72, 2);
  expect(reviewReport(review).score.performanceNote).toBeUndefined();
});

// oracle-change: Lightroom Classic and darktable were timed beside RawTherapee on December 25. The page lists Lightroom Classic as Adobe Lightroom.
// oracle-change: LightCraft joined on December 26 and has five rounds, like the other apps.
// oracle-change: All four were timed again on one Mac on December 31.
it("grades Lightroom Classic and darktable on the Lightroom guide", () => {
  const guide = alternatives.find((page) => page.slug === "lightroom");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(35.0208, 4);
  expect(originalScores.performanceNote).toContain(
    "These results cover Lightroom Classic, the desktop app included in the same Adobe plan.",
  );
  const speed = (id: string) => rows.find((row) => row.id === id)?.performance;
  expect(speed("darktable")).toBeCloseTo(66.8803, 4);
  expect(speed("lightcraft")).toBeCloseTo(9.8728, 4);
  const desktop = fieldwork?.additionalTrials?.find((trial) =>
    trial.runs.some(({ app }) => app === "RapidRAW"),
  );
  assert(desktop?.apart);
  const editors = desktop.runs.map(({ app }) => app);
  expect(editors).toEqual([
    "RapidRAW",
    "darktable",
    "RawTherapee",
    "LightCraft Desktop",
  ]);
  expect(
    speedScores(editors, desktop).map((result) => result?.score.toFixed(2)),
  ).toEqual(["76.64", "70.53", "28.38", "49.77"]);
  assert(fieldwork?.trial);
  const names = ["darktable", "Lightroom Classic", "RawTherapee", "LightCraft"];
  expect(
    matchedTasks(names, fieldwork.trial).map(({ values }) => values),
  ).toEqual([
    [926, 9013, 421, 3694],
    [2034, 2872, 16188, 7113],
    [16639, 8747, 66232, 389002],
  ]);
  const review = reviews.find((item) => item.id === "lightcraft");
  assert(review);
  const report = reviewReport(review);
  expect(report.score.performance).toBeCloseTo(9.8728, 4);
  // oracle-change: Keep the fix in the translated grade note and the compact timing in details.
  expect(report.score.performanceNote).toContain(
    "LightCraft’s speed grade covers the Agent-Native web edition with a fix for large RAW exports.",
  );
  expect(fieldwork.trial.detailNotes?.LightCraft).toContain(
    "20 JPEG · Chrome 159 · ≈ 6 min 30 s",
  );
  expect(report.score.performanceNote).not.toContain("159.0.8154.113");
  // oracle-change: The December 31 record names Chrome 159 only.
  expect(fieldwork.trial.method).toContain("Google Chrome 159");
  expect(report.originalScores.performanceNote).toContain(
    "darktable earned a C, and Lightroom Classic, RawTherapee and LightCraft a D.",
  );
});

// oracle-change: All three apps were timed on one Windows PC on December 27.
it("grades SOLIDWORKS, FreeCAD and SolidCraft on one model on one PC", () => {
  const guide = alternatives.find((page) => page.slug === "solidworks");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  const speed = (app: string) =>
    rows.find((row) => row.app === app)?.performance;
  expect(speed("SolidCraft")).toBe(100);
  expect(speed("FreeCAD")).toBeCloseTo(15.866, 2);
  expect(originalScores.performance).toBeCloseTo(12.617, 2);
  assert(fieldwork?.trial);
  expect(
    matchedTasks(["SOLIDWORKS", "FreeCAD", "SolidCraft"], fieldwork.trial).map(
      ({ task, values }) => [task, ...values],
    ),
  ).toEqual([
    ["Open a model with 4,000 parts", 26358, 36558, 12090],
    ["Export the model as STEP", 46095, 8054, 1362],
    ["Move one part by 10 mm", 5335, 11070, 630.5],
  ]);
  for (const [id, name] of [
    ["solidcraft", "SolidCraft"],
    ["freecad", "FreeCAD"],
  ] as const) {
    const review = reviews.find((item) => item.id === id);
    assert(review);
    const report = reviewReport(review);
    expect(report.score.performance).toBe(speed(name));
    expect(report.originalScores.performance).toBe(originalScores.performance);
    expect(report.score.performanceNote).toBeUndefined();
    expect(fieldwork.trial.detailNotes?.[name]).toMatch(
      /^We timed (SolidCraft 0\.71\.0|FreeCAD 26\.3\.0) on Windows\./,
    );
  }
});

// oracle-change: Adobe Audition joined Audacity and SoundCraft in the December 25–26 speed test.
it("grades Adobe Audition, Audacity and SoundCraft with the wait our timer misses, and shows the measured times", () => {
  const guide = alternatives.find((page) => page.slug === "audition");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(97.731, 3);
  const speed = (app: string) =>
    rows.find((row) => row.app === app)?.performance;
  expect(speed("Audacity")).toBeCloseTo(92.792, 3);
  expect(speed("SoundCraft")).toBeCloseTo(43.294, 3);
  assert(fieldwork?.trial);
  expect(
    matchedTasks(
      ["Adobe Audition", "Audacity", "SoundCraft"],
      fieldwork.trial,
    ).map(({ values }) => values),
  ).toEqual([
    [2458.87, 3202.74, 2751.61],
    [6927.32, 6954.29, 49256.49],
    [3151.2, 2841.57, 4688.76],
  ]);
});

// oracle-change: The December 26 long-note test replaces the missing Apple Notes trial and the borrowed AFFiNE score.
it("uses the long-note test on Apple Notes and the Memos review", () => {
  const guide = alternatives.find((page) => page.slug === "apple-notes");
  const memo = reviews.find((item) => item.id === "memos");
  assert(guide && memo);
  const { originalScores, rows } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(88.724, 3);
  expect(rows.find((row) => row.id === "affine")?.performance).toBeCloseTo(
    1.682,
    3,
  );
  expect(rows.find((row) => row.id === "memos")?.performance).toBeCloseTo(
    67.332,
    3,
  );
  expect(reviewReport(memo).score.performance).toBeCloseTo(67.332, 3);
});

// oracle-change: Only the two alternatives could hold 3,000 open tasks in one project.
// oracle-change: The five matched December 27 rounds use the first task’s details as the opening endpoint.
it("keeps the 300-task network grades separate from the 3,000-task local test", () => {
  const guide = alternatives.find((page) => page.slug === "todoist");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(70.7352, 3);
  const network = speedScores(["Todoist", "Vikunja"], fieldwork?.trial);
  // oracle-change: Neither app crosses a letter cutoff when a pair is omitted.
  expect(network.map((result) => result?.range)).toEqual([
    undefined,
    undefined,
  ]);
  expect(network.map((result) => result?.score.toFixed(2))).toEqual([
    "70.74",
    "69.89",
  ]);
  const local = fieldwork?.additionalTrials?.at(0);
  expect(
    speedScores(["Super Productivity", "Vikunja"], local)[1]?.score,
    // oracle-change: One end rule for every speed test (Dec 30): the result complete and readable.
  ).toBeCloseTo(64.34, 2);
  for (const [id, score, apps] of [
    ["super-productivity", 100, ["Super Productivity", "Vikunja"]],
    ["vikunja", 69.8898, ["Todoist", "Vikunja"]],
  ] as const) {
    const review = reviews.find((item) => item.id === id);
    assert(review);
    expect(rows.find((row) => row.id === id)?.performance).toBeCloseTo(
      score,
      3,
    );
    const report = reviewReport(review);
    expect(report.originalScores.performance).toBeCloseTo(70.7352, 3);
    expect(report.score.performance).toBeCloseTo(score, 3);
    expect(report.trials[0]?.runs.map((run) => run.app)).toEqual(apps);
  }
});

// oracle-change: One Mac test on Dec 28 timed OneNote, NoteCraft and AFFiNE together, so it grades all three.
it("grades OneNote, NoteCraft and AFFiNE from one test", () => {
  const guide = alternatives.find((page) => page.slug === "onenote");
  const review = reviews.find((item) => item.id === "notecraft");
  assert(guide && review);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(38.49, 2);
  expect(rows.find((row) => row.id === "notecraft")?.performance).toBe(100);
  expect(rows.find((row) => row.id === "affine")?.performance).toBeCloseTo(
    0.63,
    2,
  );
  const older = fieldwork?.additionalTrials?.at(0);
  assert(older && !older.graded);
  const report = reviewReport(review);
  expect(report.score.performance).toBe(100);
  expect(report.trials[0]?.runs).toEqual(fieldwork?.trial?.runs);
  expect(report.trials[0]?.runs.map((run) => run.app)).toEqual([
    "Microsoft OneNote",
    "NoteCraft",
    "AFFiNE",
  ]);
});

// oracle-change: The Linux trial now has three qualifying tasks for both self-hosted apps.
it("keeps the cloud results separate from the self-hosted Umami comparison", () => {
  const guide = alternatives.find((page) => page.slug === "amplitude");
  const review = reviews.find((item) => item.id === "posthog");
  assert(guide && review);
  const { originalScores, rows } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(67.99, 2);
  expect(rows.find((row) => row.app === "PostHog")?.performance).toBeCloseTo(
    96.04,
    2,
  );
  // oracle-change: The December 30 rerun works every result out fresh in both apps, so Umami is the quicker one.
  expect(rows.find((row) => row.app === "Umami")?.performance).toBe(100);
  const selfHosted = storeFieldwork("en-US", "amplitude")?.additionalTrials?.at(
    0,
  );
  assert(selfHosted);
  const [posthog] = speedScores(["PostHog", "Umami"], selfHosted);
  expect(posthog?.score).toBeCloseTo(76.01, 2);
  expect(posthog?.range?.map((score) => score.toFixed(2))).toEqual([
    "73.85",
    "77.80",
  ]);
  expect(selfHosted.summary).toContain("C (73.85) to B (77.80)");
  const report = reviewReport(review);
  expect(report.score.performance).toBeCloseTo(96.04, 2);
  expect(report.originalScores.performance).toBeCloseTo(67.99, 2);
});

// oracle-change: PowerPoint is now graded against DeckCraft’s web edition. The Mac app’s 31-slide test and Google Slides keep their own grades.
it("grades PowerPoint and Google Slides in separate tests", () => {
  const guide = alternatives.find((page) => page.slug === "powerpoint");
  assert(guide);
  const { rows, originalScores, fieldwork } = guideScores(guide);
  const main = speedScores(
    ["Microsoft PowerPoint", "DeckCraft", "Open Slide"],
    fieldwork?.trial,
  );
  // oracle-change: The December 30 rerun of the three apps in one session is published.
  expect(main[0]?.score).toBeCloseTo(87.19, 2);
  expect(main[2]?.score).toBeCloseTo(41.19, 2);
  expect(main[1]?.score).toBeCloseTo(26.57, 2);
  const macApp = speedScores(
    ["Microsoft PowerPoint", "DeckCraft"],
    fieldwork?.additionalTrials?.[1],
  );
  expect(macApp[0]?.score).toBeCloseTo(71, 2);
  expect(macApp[1]?.score).toBeCloseTo(83.09, 2);
  expect(originalScores.performance).toBe(main[0]?.score);
  const scores = speedScores(
    ["Google Slides", "DeckCraft"],
    fieldwork?.additionalTrials?.[0],
  );
  // oracle-change: DeckCraft was timed again with the build Get installs, which exports PDFs faster.
  // oracle-change: Google Slides’ opening times now end when the button beside the title appears.
  expect(scores[0]?.score).toBeCloseTo(32.243, 3);
  // oracle-change: DeckCraft is back on the December 27 run it shared with Google Slides.
  // oracle-change: DeckCraft now opens sooner than Google Slides in that run.
  expect(scores[1]?.score).toBeCloseTo(46.219, 3);
  expect(rows.find((row) => row.app === "Google Slides")?.performance).toBe(
    scores[0]?.score,
  );
  expect(rows.find((row) => row.app === "DeckCraft")?.performance).toBe(
    main[1]?.score,
  );
  // PowerPoint wasn’t in this test, so its grades stay out of the page’s table.
  const impress = speedScores(
    ["LibreOffice Impress", "DeckCraft", "Open Slide"],
    fieldwork?.additionalTrials?.[3],
  );
  // oracle-change: The three slide apps were timed again, ending when the whole window had settled.
  expect(impress[0]?.score).toBeCloseTo(52.5, 2);
  expect(impress[1]?.score).toBeCloseTo(42.95, 2);
  expect(impress[2]?.score).toBeCloseTo(52.26, 2);
});

// oracle-change: All three coding apps were timed together on December 28, so the page has one test.
// oracle-change: The same three apps were timed again on December 30 with a pixel-change end rule.
it("grades Conductor, T3 Code and Emdash from one test in the guide and T3 Code review", () => {
  const guide = alternatives.find((page) => page.slug === "conductor");
  const review = reviews.find((r) => r.name === "T3 Code");
  assert(guide && review);
  const { rows, originalScores } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(43.61, 2);
  expect(rows.find((row) => row.app === "T3 Code")?.performance).toBeCloseTo(
    86.22,
    2,
  );
  expect(rows.find((row) => row.app === "Emdash")?.performance).toBeCloseTo(
    34.8,
    2,
  );
  expect(reviewReport(review).score.performance).toBeCloseTo(86.22, 2);
});

// oracle-change: Zed completed the December 27 jobs, including the new duplicate removal test.
// oracle-change: All four editors ran the same three jobs on December 28.
it("grades the embedded editor in the same four-app trial on both pages", () => {
  // oracle-change: The December 30 rerun times the finished screen on the same apps and files.
  for (const slug of ["cursor", "vs-code"]) {
    const guide = alternatives.find((g) => g.slug === slug);
    assert(guide);
    const { fieldwork, rows } = guideScores(guide);
    const trial = fieldwork?.trial;
    assert(trial);
    expect(fieldwork.additionalTrials ?? []).toEqual([]);
    expect(
      trial.runs.map((run) => run.tasks.map((task) => task.ms.length)),
    ).toEqual(Array.from({ length: 4 }, () => [3, 3, 3]));
    expect(
      trial.runs.map((run) => run.tasks.map((task) => task.ms[1])),
    ).toEqual([
      [2317, 1091, 2515.5],
      [2623.4, 1444.5, 3206.9],
      [3184.3, 2150.4, 3765.5],
      [250.5, 218.1, 423],
    ]);
    const scores = speedScores(
      ["VS Code", "Cursor", "VS Code (OSS)", "Zed"],
      trial,
    );
    expect(scores.map((r) => r?.score.toFixed(2))).toEqual([
      "19.80",
      "16.75",
      "13.01",
      "100.00",
    ]);
    expect(scores.map((r) => r?.range)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    expect(rows.find((row) => row.app === "Zed")?.performance).toBe(100);
    expect(
      rows.find((row) => row.app === "VS Code (OSS)")?.performance,
    ).toBeCloseTo(13.01, 2);
  }
});

// oracle-change: The five-round December 28 trial supersedes both pairwise tests.
it("grades all three layout apps on the same three jobs and identifies the corrected Scribus input", () => {
  const guide = alternatives.find((page) => page.slug === "indesign");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  assert(fieldwork?.trial);
  expect(
    matchedTasks(
      ["Adobe InDesign", "DesignCraft", "Scribus"],
      fieldwork.trial,
    ).map(({ values }) => values),
  ).toEqual([
    [11778.1, 4265.7, 5648.8],
    [12864.8, 2741.8, 18698.7],
    [1127.2, 1557.7, 2422.8],
  ]);
  expect(fieldwork.trial.summary).toContain("corrected by hand");
  expect(originalScores.performance).toBeCloseTo(43.4, 1);
  const speed = (app: string) =>
    rows.find((row) => row.app === app)?.performance;
  expect(speed("DesignCraft")).toBeCloseTo(92.4, 1);
  expect(speed("Scribus")).toBeCloseTo(39.0, 1);
});

// oracle-change: Pixelmator Pro and Compositor completed the December 25 test. PhotoCraft wasn’t in it.
it("grades Pixelmator Pro and Compositor on one large picture and names the version timed", () => {
  const guide = alternatives.find((page) => page.slug === "pixelmator");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  // oracle-change: The December 28 retest includes work during the save dialog and waits for the final picture.
  expect(originalScores.performance).toBe(100);
  const speed = (app: string) =>
    rows.find((row) => row.app === app)?.performance;
  expect(speed("Compositor")).toBeCloseTo(85.26, 3);
  // oracle-change: The December 31 test with Compositor can’t be linked to this one, so PhotoCraft keeps its earlier letter.
  expect(speed("PhotoCraft")).toBeCloseTo(31.57, 2);
  assert(fieldwork?.trial);
  // oracle-change: The M5 comparison has its own grades and leaves the table above unchanged.
  const layered = fieldwork.additionalTrials?.at(0);
  assert(layered?.apart && layered.graded);
  const ratios = speedRatios(
    ["Pixelmator Pro", "Compositor", "PhotoCraft"],
    layered,
  );
  expect(ratios.map((r) => r && Number((100 / r).toFixed(2)))).toEqual([
    69.73, 88.77, 29.46,
  ]);
  expect(fieldwork.trial.timedVersions).toEqual([
    { app: "Compositor", timed: "1.9.5", checked: "2.1.1" },
  ]);
  expect(
    matchedTasks(["Pixelmator Pro", "Compositor"], fieldwork.trial).map(
      ({ values }) => values,
    ),
  ).toEqual([
    [1805.8, 2643.4],
    // oracle-change: The new PNG medians replace the incomplete December 25 waits.
    [2778.7, 2822.8],
    [1191.1, 1501.9],
  ]);
  // oracle-change: The Compositor review now uses the Photoshop Mac test rather than Pixelmator’s.
  const review = reviews.find(({ id }) => id === "compositor");
  assert(review);
  const { score } = reviewReport(review);
  expect(score.performance).toBeCloseTo(85.49, 2);
  expect(score.performanceHref).toBeUndefined();
  // oracle-change: Version number moves out of visible gradeNotes; method and timedVersions retain 1.9.5 / 2.1.1.
  // oracle-change: The four-app test has no remark beside Compositor’s grade.
  expect(score.performanceNote).toBeUndefined();
});

it("keeps additional tasks outside a matched comparison and withholds invalid measurements", () => {
  // oracle-change: The checked guide leaves these timings out, so this reads the recorded runs.
  const trial = recordedFieldwork("tldraw")?.trial;
  assert.isDefined(trial);
  const names = ["Excalidraw", "tldraw"];
  const view = render(
    <WorkflowTrial
      names={names}
      trial={{
        ...trial,
        runs: trial.runs.map((run, i) => ({
          ...run,
          tasks: [
            ...run.tasks,
            { task: "Print", ms: i ? [0, 2, 3] : [1, 2, 3] },
          ],
        })),
      }}
    />,
  );
  const matched = view.getByRole("figure");
  const separate = view.getByRole("term");
  // oracle-change: Both matched tasks show two bars, with six submillisecond-precision samples per series.
  // oracle-change: App icons set their own width now, so count only the bars.
  expect(matched.querySelectorAll(":not(img)[style*=width]")).toHaveLength(4);
  // oracle-change: The section is now named for what it holds.
  const details = view.getByText("How we timed it").closest("details");
  const milliseconds = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  });
  for (const { tasks } of trial.runs)
    for (const { ms } of tasks) {
      expect(ms).toHaveLength(6);
      expect(details?.textContent).toContain(
        ms.map((t) => milliseconds.format(t) + " ms").join(" · "),
      );
    }
  expect(matched.textContent).toContain("Export 96 rectangles as PNG");
  expect(matched.textContent).toContain(
    "Reload 96 rectangles from a warm cache",
  );
  expect(matched.textContent).not.toContain("Print");
  expect(separate.textContent).toContain("tldrawPrint");
  expect(separate.textContent).not.toContain("Excalidraw");
});

it("links untimed checks to their evidence without implying a speed result", () => {
  // oracle-change: Finder now has paired trials. The standalone ComfyUI check remains untimed.
  // oracle-change: The Midjourney guide dropped this check, so its shape lives here.
  const trial: Trial = {
    summary: "ComfyUI **inverted and resized** three solid colors.",
    method: "One untimed run per color.",
    source: "https://github.com/BuilderIO/agent-native",
    runs: [],
    images: [],
  };
  const view = render(
    <WorkflowTrial names={["Midjourney", "ComfyUI"]} trial={trial} />,
  );
  // oracle-change: Checks without timings retain their result and evidence link inline.
  expect(view.queryByRole("figure")).toBeNull();
  expect(view.container.textContent).toContain(
    trial.summary.replaceAll("**", ""),
  );
  expect(
    view.getByRole("link", { name: "Test details" }).getAttribute("href"),
  ).toBe(trial.source);
});

it("splits blank-line paragraphs in timed and untimed WorkflowTrial summaries", () => {
  const timed: Trial = {
    summary: "**First summary paragraph.**\n\nSecond summary paragraph.",
    method: "Three rounds.",
    source: "https://github.com/BuilderIO/agent-native",
    images: [],
    runs: [
      { app: "A", tasks: [{ task: "Open", ms: [100, 110, 120] }] },
      { app: "B", tasks: [{ task: "Open", ms: [200, 210, 220] }] },
    ],
  };
  const timedView = render(<WorkflowTrial trial={timed} names={["A", "B"]} />);
  const timedParas = [
    ...timedView.container.querySelectorAll("section > div p"),
  ];
  expect(timedParas.map((p) => p.textContent)).toEqual([
    "First summary paragraph.",
    "Second summary paragraph.",
  ]);

  const untimed: Trial = { ...timed, runs: [] };
  const untimedView = render(
    <WorkflowTrial trial={untimed} names={["A", "B"]} />,
  );
  const untimedParas = [...untimedView.container.querySelectorAll("p")];
  expect(untimedParas.slice(0, 2).map((p) => p.textContent)).toEqual([
    "First summary paragraph.",
    "Second summary paragraph.",
  ]);
});

// oracle-change: Times in the chart keep a decimal only to tell two apps apart.
it("shows a matched median in whole milliseconds in the chart", () => {
  // oracle-change: Use synthetic samples in place of the withdrawn browser runs.
  const names = ["A", "B"];
  const trial: Trial = {
    summary: "",
    method: "",
    source: "",
    images: [],
    runs: [
      { app: "A", tasks: [{ task: "Open", ms: [100, 120, 120.01, 140] }] },
      { app: "B", tasks: [{ task: "Open", ms: [200, 210, 220, 230] }] },
    ],
  };
  const view = render(<WorkflowTrial trial={trial} names={names} />);
  expect(within(view.getByRole("figure")).getByText("120 ms")).toBeTruthy();
});

it("keeps five verified fits per app without grading Lucidchart navigation", () => {
  // oracle-change: The checked guide leaves these timings out, so this reads the recorded runs.
  const data = recordedFieldwork("lucidchart");
  assert.isDefined(data?.grid);
  assert.isDefined(data.trial);
  // oracle-change: Equal pointer travel moved the diagrams different distances. Only Fit restored a common view.
  const apps = data.grid.apps;
  expect(speedRatios(apps, data.trial)).toEqual([null, null, null, null]);
  expect(matchedTasks(apps, data.trial)).toEqual([
    {
      task: "Fit the diagram back into view",
      values: [589.69, 65.36, 317.33, 48.17],
    },
  ]);
  for (const { tasks } of data.trial.runs) {
    const fit = tasks.find(
      (item) => item.task === "Fit the diagram back into view",
    );
    expect(fit?.ms).toHaveLength(5);
    expect(fit?.attempts).toBe(12);
  }
});

it("keeps the two-app diagram study separate from the four-app fit check", () => {
  // oracle-change: The checked guide leaves these timings out, so this reads the recorded runs.
  const data = recordedFieldwork("lucidchart");
  const pair = data?.additionalTrials?.at(0);
  assert.isDefined(data?.grid);
  assert.isDefined(pair);
  const names = ["Lucidchart", "Graphviz Online"];
  expect(matchedTasks(data.grid.apps, pair)).toEqual([]);
  expect(speedRatios(names, pair)).toEqual([null, null]);
  expect(matchedTasks(names, pair)).toEqual([
    {
      task: "Reveal Schedules and Target date",
      values: [expect.closeTo(588.708, 3), expect.closeTo(578.4465, 4)],
    },
    { task: "Fit the entire diagram", values: [569.178, 186.549] },
  ]);
  for (const { tasks } of pair.runs) {
    expect(tasks.map(({ ms, attempts }) => [ms.length, attempts])).toEqual([
      [6, 10],
      [5, 18],
    ]);
  }
});

it("shows the isolated Cursor and Zed measurements without a speed grade", () => {
  // oracle-change: The checked guide leaves these timings out, so this reads the recorded runs.
  const trial = recordedFieldwork("cursor")?.trial;
  assert.isDefined(trial);
  const names = ["Cursor", "Zed"];
  expect(matchedTasks(names, trial)).toEqual([
    { task: "Jump to the last line", values: [45.7591045, 70.279479] },
    { task: "Return to the first line", values: [53.5096875, 57.243104] },
  ]);
  expect(speedRatios(names, trial)).toEqual([null, null]);
  const view = render(<WorkflowTrial names={names} trial={trial} />);
  expect(view.getByText(/Different window sizes/)).toBeTruthy();
  expect(view.getByText(/Six of 20 pairs/)).toBeTruthy();
});

it.each([
  "vs-code",
  "cursor",
  "warp",
  "conductor",
  "claude-code",
  "manus",
  "chatgpt",
  "datagrip",
  "tableplus",
  "miro",
  "lucidchart",
  "omnigraffle",
  "tldraw",
  "sibelius",
])("leaves old timings out of the %s guide", (slug) => {
  const data = storeFieldwork("en-US", slug);
  assert.isDefined(data?.grid);
  // oracle-change: Both diagram editors exported in under a second, so the page omits that task.
  const guide = guideData(slug);
  expect(data.trial).toEqual(guide?.trial && withoutQuickTasks(guide.trial));
  expect(data.additionalTrials ?? []).toEqual(
    guide?.additionalTrials?.flatMap(
      (trial) => withoutQuickTasks(trial) ?? [],
    ) ?? [],
  );
});

it("keeps the old database timings out of the archive and the guide", () => {
  // oracle-change: The browser timings were withdrawn from both datasets.
  const recorded = recordedFieldwork("dbdiagram-io");
  assert.isDefined(recorded?.grid);
  expect(recorded.trial).toBeUndefined();
  expect(recorded.additionalTrials).toBeUndefined();
  const data = storeFieldwork("en-US", "dbdiagram-io");
  assert.isDefined(data?.grid);
  // oracle-change: The guide has a new test of drawDB and ChartDB.
  expect(data.trial).toEqual(guideData("dbdiagram-io")?.trial);
  // oracle-change: The withdrawn 1,600-table timings must stay out of the guide.
  expect(data.additionalTrials).toBeUndefined();
  expect(data.additionalTrials).toEqual(
    guideData("dbdiagram-io")?.additionalTrials,
  );
});

// oracle-change: Three shared jobs now grade Final Cut Pro and Kdenlive. The older export and opening times stay ungraded.
// oracle-change: One test on December 27 and 28 timed all four editors and replaced the two-editor test.
it("grades all four editors on the Final Cut Pro page from one test", () => {
  const data = storeFieldwork("en-US", "final-cut-pro");
  assert.isDefined(data?.trial);
  const [exporting, others, ...rest] = data.additionalTrials ?? [];
  assert.isDefined(exporting);
  // oracle-change: A December 28 test without Final Cut Pro adds times that set no grade.
  assert.isDefined(others);
  expect(others.graded).toBeUndefined();
  expect(others.runs.map(({ app }) => app)).not.toContain("Final Cut Pro");
  expect(rest).toEqual([]);
  const timed = ["Final Cut Pro", "Kdenlive", "FilmCraft", "Shotcut"];
  expect(data.trial.runs.map(({ app }) => app)).toEqual(timed);
  expect(matchedTasks(timed, data.trial).map(({ values }) => values)).toEqual(
    [
      // oracle-change: Our own 60 ms pause inside Final Cut Pro’s double-click no longer counts toward opening.
      [1338.1, 4003.5, 687.8, 5469.3],
      [3323.8, 2046.8, 1589.8, 2278.6],
      [5840, 16610.1, 73576.5, 32341.7],
    ].map((row) => row.map((value) => expect.closeTo(value, 1))),
  );
  const editors = ["Final Cut Pro", "Kdenlive", "Shotcut"];
  expect(exporting.unranked).toBe(true);
  expect(matchedTasks(editors, exporting).map(({ values }) => values)).toEqual([
    [42800, 98700, 186100],
  ]);
  const guide = alternatives.find((page) => page.slug === "final-cut-pro");
  assert(guide);
  const { originalScores, rows } = guideScores(guide);
  // oracle-change: Without that pause Final Cut Pro scores 75.08, close to the C/B line.
  expect(originalScores.performance).toBeCloseTo(75.08, 2);
  expect(originalScores.performanceRange?.map((v) => v.toFixed(1))).toEqual([
    "74.8",
    "75.1",
  ]);
  const speed = (app: string) =>
    rows.find((row) => row.app === app)?.performance;
  expect(speed("Kdenlive")).toBeCloseTo(41.29, 2);
  expect(speed("FilmCraft")).toBeCloseTo(43.22, 2);
  expect(speed("Shotcut")).toBeCloseTo(29.8, 2);
});

it("uses the same PSD import and PNG write observations for all three native editors", () => {
  // oracle-change: Most of these are too quick for the page, so this reads the recorded runs.
  const trial = recordedFieldwork("photoshop")?.trial;
  assert.isDefined(trial);
  const apps = trialNames({ trial });
  expect(apps).toEqual(["Photoshop", "PhotoCraft", "Compositor"]);
  const rows = matchedTasks(apps, trial);
  expect(rows.map((row) => row.task)).toEqual([
    "Open a 340 MB PSD",
    "Write PNG after Save",
  ]);
  expect(rows.map((row) => row.values)).toEqual(
    [
      [378.908, 418.804, 1209.352],
      [215.449, 400.59, 407.583],
    ].map((r) => r.map((v) => expect.closeTo(v, 3))),
  );
  const extras = recordedFieldwork("photoshop")?.additionalTrials;
  // oracle-change: The editors ran in a fixed order with too much spread, so the times have no grade.
  expect(speedRatios(apps, trial, extras)).toEqual([null, null, null]);
  // oracle-change: Only opening the PSD takes any of them a second, and one task isn’t enough for a grade.
  const valid = { ...trial, unranked: false };
  expect(gradedTasks(apps, valid, extras).map(({ task }) => task)).toEqual([
    "Open a 340 MB PSD",
  ]);
  expect(speedRatios(apps, valid, extras)).toEqual([null, null, null]);
});

// oracle-change: The new Linux runs grade GIMP. The older diagnostic stays off the page.
it("grades GIMP on the Photoshop page using three Linux jobs", () => {
  expect(recordedFieldwork("photoshop")?.trial?.runs).toHaveLength(3);
  const guide = alternatives.find((page) => page.slug === "photoshop");
  assert(guide);
  const { rows, fieldwork } = guideScores(guide);
  const trial = [fieldwork?.trial, ...(fieldwork?.additionalTrials ?? [])].find(
    (test) => test?.runs.some((run) => run.app === "GIMP"),
  );
  assert(trial);
  expect(trial.platform).toBe("linux");
  expect(trial.runs.map(({ app }) => app)).toEqual(["GIMP", "PhotoCraft"]);
  expect(
    matchedTasks(["GIMP", "PhotoCraft"], trial).map(({ values }) => values),
  ).toEqual([
    [8524.22, 12517.22],
    [9444.14, 10925.34],
    [8929.38, 19123.57],
  ]);
  // oracle-change: The Linux rounds stay on record. The table takes GIMP’s grade from the December 30 test with Photoshop.
  expect(rows.find((row) => row.app === "GIMP")?.performance).toBeCloseTo(
    28.35,
    2,
  );
  expect(fieldwork?.trial?.unranked).not.toBe(true);
});

// oracle-change: The five Mac mini rounds grade Compositor A (100) and PhotoCraft C (56.32) on this trial.
it("grades Compositor and PhotoCraft on the Photoshop page using three Mac jobs", () => {
  const guide = alternatives.find((page) => page.slug === "photoshop");
  assert(guide);
  const { rows, fieldwork } = guideScores(guide);
  const trial = fieldwork?.trial;
  assert(trial);
  expect(trial.platform).toBe("mac");
  expect(trial.runs.map(({ app }) => app)).toEqual([
    "Compositor",
    "PhotoCraft",
  ]);
  expect(
    matchedTasks(["Compositor", "PhotoCraft"], trial).map(
      ({ values }) => values,
    ),
  ).toEqual([
    // oracle-change: Five rounds on one Mac mini replace the three on the M5 Pro.
    [1946, 6551],
    [1838, 3327],
    [3985, 4159],
  ]);
  expect(rows.find((row) => row.app === "Compositor")?.performance).toBeCloseTo(
    85.49,
    2,
  );
  // oracle-change: PhotoCraft’s grade comes from the December 30 test with Photoshop.
  expect(rows.find((row) => row.app === "PhotoCraft")?.performance).toBeCloseTo(
    28.91,
    2,
  );
});

// oracle-change: One December 28 test now grades all four apps on the Photoshop page.
it("grades Photoshop, Compositor, GIMP and PhotoCraft from their Mac test", () => {
  const guide = alternatives.find((page) => page.slug === "photoshop");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  const trial = fieldwork?.additionalTrials?.find((t) =>
    ["Photoshop", "GIMP"].every((name) => t.runs.some((r) => r.app === name)),
  );
  assert(trial);
  // oracle-change: Compositor ran in the same test as the other three.
  const apps = ["Photoshop", "Compositor", "PhotoCraft", "GIMP"];
  expect(trial.runs.map(({ app }) => app)).toEqual(apps);
  // oracle-change: The December 30 rounds, timed from the recorded press, replace December 28.
  expect(originalScores.performance).toBeCloseTo(100, 2);
  for (const id of ["compositor", "photocraft"]) {
    const review = reviews.find((item) => item.id === id);
    assert(review);
    expect(reviewReport(review).originalScores.performance).toBeCloseTo(100, 2);
  }
  const speed = (app: string) =>
    rows.find((row) => row.app === app)?.performance;
  expect(speed("Compositor")).toBeCloseTo(85.49, 2);
  expect(speed("GIMP")).toBeCloseTo(28.35, 2);
  expect(speed("PhotoCraft")).toBeCloseTo(28.91, 2);
});

it("keeps launch and the excluded saves separate from the three-editor study", () => {
  // oracle-change: Saving is too quick for the page, so this reads the recorded runs.
  const extra = recordedFieldwork("photoshop")?.additionalTrials ?? [];
  const launch = extra.find(
    (t) => t.runs[0]?.tasks[0]?.task === "Launch to Open dialog",
  );
  assert.isDefined(launch);
  expect(launch.unranked).toBe(true);
  expect(
    matchedTasks(["Photoshop", "PhotoCraft", "Compositor"], launch)[0]?.values,
  ).toEqual([3898.734, 1000.68, 1193.09]);
  const save = extra.find(
    (t) => t.runs[0]?.tasks[0]?.task === "Save a layered PSD",
  );
  assert.isDefined(save);
  expect(save.runs[0]?.tasks[0]?.attempts).toBe(5);
  expect(
    matchedTasks(["Photoshop", "PhotoCraft"], save).map((r) => r.values),
  ).toEqual([
    [820.844, 755.542],
    [129.212, 132.261],
  ]);
});

// oracle-change: ArmorPaint 1.1 was timed on Linux on December 26 (three rounds on a second machine of the same type, verified within 0.7% on Material Maker) and added alongside TextureCraft and Material Maker; ArmorPaint scores A (94.2), TextureCraft moves from A to C (68.2), and Material Maker scores D (19.6).
// oracle-change: Substance 3D Painter was timed against TextureCraft on a Mac on December 27, so both take their grades from that test.
// oracle-change: The December 28 Mac session, with a matched bake, replaces the December 27 times.
// oracle-change: The December 30 Mac rerun, with an 8-of-255 end rule, replaces the December 28 times.
// oracle-change: The December 30 Linux rerun times TextureCraft’s web edition, which Get installs, with ArmorPaint and Material Maker on one machine; ArmorPaint scores A (100) and Material Maker D (15.4).
it("grades Painter and TextureCraft from a Mac test, and ArmorPaint and Material Maker from a Linux one", () => {
  const guide = alternatives.find(
    (page) => page.slug === "substance-3d-painter",
  );
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  assert(fieldwork?.trial);
  expect(fieldwork.trial.platform).toBe("mac");
  const linux = fieldwork.additionalTrials?.[0];
  assert(linux);
  expect(linux.platform).toBe("linux");
  expect(linux.runs.map(({ app }) => app)).toEqual([
    "ArmorPaint",
    "TextureCraft (Linux)",
    "Material Maker",
  ]);
  expect(
    matchedTasks(
      ["ArmorPaint", "TextureCraft (Linux)", "Material Maker"],
      linux,
    ).map(({ values }) => values),
  ).toEqual([
    [1234, 13866, 12667],
    [2033, 2793459, 25200],
    [2900, 24034, 7267],
  ]);
  expect(rows.find((row) => row.app === "ArmorPaint")?.performance).toBeCloseTo(
    100,
    2,
  );
  expect(
    rows.find((row) => row.app === "TextureCraft")?.performance,
  ).toBeCloseTo(78.5, 1);
  expect(
    rows.find((row) => row.app === "Material Maker")?.performance,
  ).toBeCloseTo(15.4, 1);
  expect(originalScores.performance).toBeCloseTo(68.9, 1);
  const review = reviews.find((item) => item.id === "texturecraft");
  assert(review);
  // oracle-change: The faster-bake web build was timed against the Mac app on December 31, 2026.
  expect(reviewReport(review).score.performance).toBeCloseTo(21.18, 1);
  expect(reviewReport(review).trials[0]?.runs[0]?.app).toBe("TextureCraft");
});

// oracle-change: Graphviz Online now has its own Mac session; only Mermaid borrows the Linux score.
it("links the Linux flowchart grades to their own test across guides, reviews and rankings", () => {
  const ranked = benchmarkRows();
  for (const [slug, id, name] of [
    ["lucidchart", "mermaid", "Mermaid Live Editor"],
  ] as const) {
    const guide = alternatives.find((g) => g.slug === slug);
    const review = reviews.find((r) => r.id === id);
    assert(guide && review);
    const { rows, fieldwork } = guideScores(guide);
    const trial = fieldwork?.additionalTrials?.find((t) => t.apart);
    assert(trial?.apart);
    expect(trial.runs.map((run) => run.tasks.length)).toEqual([3, 3]);
    const [graphviz, mermaid] = speedScores(
      ["Graphviz Online", "Mermaid Live Editor"],
      trial,
    );
    expect(graphviz?.score).toBeCloseTo(16.4, 1);
    expect(mermaid?.score).toBe(100);
    const score = 100;
    const row = rows.find((item) => item.app === name);
    expect(row?.performance).toBeCloseTo(score, 2);
    expect(row?.performanceNote).toContain(guide.name + " wasn’t in this test");
    expect(reviewReport(review).score.performance).toBeCloseTo(score, 2);
    expect(ranked.find((item) => item.id === id)?.performance).toBeCloseTo(
      score,
      2,
    );
    const miro = alternatives.find((item) => item.slug === "miro");
    assert(miro);
    const mermaidRow = guideScores(miro).rows.find(
      (item) => item.id === "mermaid",
    );
    expect(mermaidRow?.performance).toBe(100);
    expect(mermaidRow?.performanceNote).toContain("Miro wasn’t in this test");
  }
});

// oracle-change: PhotoCraft’s earlier letter on the Pixelmator page replaces the linked one.
it("keeps PhotoCraft’s Pixelmator letter apart from later Compositor tests", () => {
  const guide = alternatives.find((page) => page.slug === "pixelmator");
  assert(guide);
  const row = guideScores(guide).rows.find((item) => item.app === "PhotoCraft");
  assert(row);
  // The retimed 604 MB test grades PhotoCraft a C, and neither it nor the
  // December 31 test may move this page’s letter up.
  expect(
    speedScores(["Compositor", "PhotoCraft"], photocraftCompositorTrial)[1]
      ?.score,
  ).toBeCloseTo(56.32, 2);
  expect(
    speedScores(["Compositor", "PhotoCraft"], compositorPhotocraftTrial)[1]
      ?.score,
  ).toBeCloseTo(54.8, 1);
  expect(row.performance).toBeCloseTo(31.57, 2);
  expect(row.performanceNote).toContain("not a new result");
  expect(row.performanceHref).toBeUndefined();
  expect(() =>
    speedScores(
      ["Pixelmator Pro", "Compositor", "PhotoCraft"],
      pixelmatorTrial,
      [
        {
          ...compositorPhotocraftTrial,
          apart: false,
          linkThrough: "Compositor",
        },
      ],
    ),
  ).toThrow("moved too far: Open a 10,240");
});

// oracle-change: Wispr Flow ran in a separate session and cannot set the baseline.
it("keeps the later Wispr Flow session out of the local dictation comparison", () => {
  const trial = storeFieldwork("en-US", "wispr-flow")?.trial;
  assert(trial?.apart);
  const names = ["Handy", "Hex", "OpenWhispr", "Wispr Flow"];
  expect(trial.runs.map((run) => run.app)).toEqual(names.slice(0, 3));
  expect(trial.summary).toContain("separate session");
  const scores = speedScores(names, trial);
  expect(scores[0]?.score).toBe(100);
  expect(scores[1]?.score).toBeCloseTo(46.64, 2);
  expect(scores[2]?.score).toBeCloseTo(24.56, 2);
  expect(scores[3]).toBeNull();
});

// oracle-change: Superhuman now has its own paired trial. Gmail and Mail retain the Gmail retest.
it("keeps the seven-search Superhuman comparison separate from Gmail", () => {
  const page = alternatives.find((item) => item.slug === "superhuman");
  const gmail = alternatives.find((item) => item.slug === "gmail");
  const mail = reviews.find((item) => item.id === "mail");
  assert(page && gmail && mail);
  const trial = storeFieldwork("en-US", "superhuman")?.trial;
  assert(trial);
  for (const run of trial.runs)
    expect(run.tasks.map((t) => t.actions ?? 1)).toEqual([1, 1, 7]);
  const report = guideScores(page);
  // oracle-change: A December 30 rerun on an M2 Pro replaces the December 27 times.
  expect(report.originalScores.performance).toBeCloseTo(92.7867, 4);
  expect(report.rows.find((row) => row.id === "mail")?.performance).toBeCloseTo(
    52.354,
    4,
  );
  expect(reviewReport(mail).score.performance).toBeCloseTo(90.84, 2);
  expect(
    guideScores(gmail).rows.find((row) => row.id === "mail")?.performance,
  ).toBeCloseTo(90.84, 2);
});

it("grades local calendars separately from Google Calendar and Thunderbird mail", () => {
  const guide = alternatives.find((page) => page.slug === "google-calendar");
  const review = reviews.find((item) => item.id === "calendar");
  assert(guide && review);
  const { originalScores, rows } = guideScores(guide);
  // oracle-change: A December 31 rerun on an M2 Pro replaces the December 27 times.
  expect(originalScores.performance).toBeCloseTo(65.24, 2);
  expect(
    rows.find((row) => row.app === "Agent-Native Calendar")?.performance,
    // oracle-change: The December 31 hosted rerun replaces the local test; Google finds events sooner.
  ).toBeCloseTo(76.29, 2);
  expect(
    rows.find((row) => row.app === "Thunderbird")?.performance,
    // oracle-change: Google Calendar now opens December sooner than Thunderbird.
  ).toBeCloseTo(94.19, 2);
  // oracle-change: Same hosted rerun.
  expect(reviewReport(review).score.performance).toBeCloseTo(76.29, 2);
});

// oracle-change: One Mac test with a 240-bar score now grades all three apps. The 1,920-bar test is shown without grades.
it("grades Sibelius First, MuseScore Studio and LilyPond from one Mac test", () => {
  const guide = alternatives.find((g) => g.slug === "sibelius");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(86.64, 2);
  expect(
    rows.find((r) => r.app === "MuseScore Studio")?.performance,
  ).toBeCloseTo(95.89, 2);
  expect(
    rows.find((r) => r.app === "LilyPond and Frescobaldi")?.performance,
  ).toBeCloseTo(14.41, 2);
  expect(fieldwork?.additionalTrials?.some((t) => t.graded)).toBe(false);
});

// oracle-change: A December 28 Mac session times all three apps on the same graph and replaces the two-app run.
// oracle-change: The review grades Get’s web edition against Material Maker on Linux.
// oracle-change: The December 30 rerun stops the clock at the finished result, not at self-dismissing notices.
// oracle-change: The web edition’s test moved from Linux with three jobs to a Mac with four.
it("keeps the MaterialCraft web grade apart from the Mac comparison", () => {
  const guide = alternatives.find(
    (page) => page.slug === "substance-3d-designer",
  );
  const review = reviews.find((item) => item.id === "materialcraft");
  assert(guide && review);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(83.05, 2);
  expect(rows.find((r) => r.app === "MaterialCraft")?.performance).toBeCloseTo(
    31.98,
    2,
  );
  const web = reviewReport(review).score;
  expect(web.performance).toBeCloseTo(26.56, 2);
  // The note under the grade quotes this Overall.
  expect(appValues(guideScore(web)).overall).toBeCloseTo(51.53, 2);
  expect(review.gradeNote).toContain("51.5, where C starts at 50");
  expect(rows.find((r) => r.app === "Material Maker")?.performance).toBeCloseTo(
    39.64,
    2,
  );
  expect(fieldwork?.additionalTrials?.[0]?.graded).toBe(true);
  assert(fieldwork?.trial);
  expect(
    matchedTasks(
      ["Substance 3D Designer", "MaterialCraft Mac app", "Material Maker"],
      fieldwork.trial,
    ).map(({ values }) => values),
  ).toEqual([
    [2522.2, 3863.8, 2091.3],
    [385.8, 1425.8, 154.4],
    [550.9, 2013.6, 10447.6],
  ]);
});

// oracle-change: One December 28 session times TablePlus, DBeaver and DbGate together on PostgreSQL.
// oracle-change: These times now start when the mouse button is released, so each clicked run is 40 ms shorter.
it("grades TablePlus, DBeaver and DbGate from one test", () => {
  const guide = alternatives.find((page) => page.slug === "tableplus");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(fieldwork?.additionalTrials ?? []).toEqual([]);
  expect(originalScores.performance).toBeCloseTo(67.46, 1);
  expect(rows.find((r) => r.app === "DBeaver")?.performance).toBeCloseTo(
    24.51,
    1,
  );
  expect(rows.find((r) => r.app === "DbGate")?.performance).toBeCloseTo(
    72.47,
    1,
  );
});

// Grades in one column compare only when one test ties them together. A second
// test needs `linkThrough`. These pages mixed tests before that rule, so the list
// only shrinks. It includes grades borrowed from another page’s test.
it("keeps unlinked speed tests out of a speed column", () => {
  const mixed: Record<string, string[]> = {
    figma: ["Agent-Native Design", "OpenPencil"],
    photoshop: ["GIMP"],
    "google-photos": ["Ente Photos"],
    miro: ["Mermaid Live Editor"],
    // oracle-change: Inkscape, Scribus, Emdash, DbGate, Nextcloud and Univer lost links that don’t meet the job-by-job rule.
    // oracle-change: Inkscape ran in the Illustrator test on Dec 28.
    // oracle-change: Scribus ran in the shared December 28 layout test.
    dropbox: ["Nextcloud"],
    // oracle-change: AutoCAD’s page now grades all four apps from one session.
    // oracle-change: Both editor pages now use the four-app test.
    manus: ["Hermes Agent"],
    // oracle-change: Ableton Live’s page now grades all three apps from one session.
    // oracle-change: One Mac test now grades all three Sibelius page apps, so none is unlinked.
    // oracle-change: HyperFrames now ran the same three tasks as After Effects.
    // oracle-change: Painter was timed on a Mac, so the earlier Linux test of these two is the unlinked one.
    "substance-3d-painter": ["ArmorPaint", "Material Maker"],
    // oracle-change: All four Final Cut Pro page editors are now timed in one test.
    // oracle-change: GenOffice Docs now ran in the five-app Word test.
    // oracle-change: GenOffice Sheets now ran in the Excel test.
    excel: ["Univer Sheets"],
    // oracle-change: Calc and Univer are both linked through GridCraft.
    "google-sheets": ["GridCraft"],
    // oracle-change: Open Slide now ran in the PowerPoint test.
    powerpoint: ["Google Slides"],
    // oracle-change: ONLYOFFICE now ran the same three tasks as Acrobat.
    // oracle-change: AFFiNE now ran in the OneNote test.
    // oracle-change: Only StackEdit’s grade still comes from a separate test.
    typora: ["StackEdit"],
    amplitude: ["Umami"],
    lucidchart: ["Excalidraw", "Mermaid Live Editor", "drawDB"],
    // oracle-change: All four browsers on the Google Chrome page are now timed in one test.
    // oracle-change: Nextcloud was retimed on Macs and is linked to the Dropbox test through Syncthing.
    // oracle-change: ChatGPT’s page now grades all four apps from one session.
    superhuman: ["Thunderbird"],
    loom: ["Cap"],
    "google-calendar": ["Agent-Native Calendar"],
    todoist: ["Super Productivity"],
    gmail: ["Thunderbird"],
    pixelmator: ["PhotoCraft"],
    "premiere-pro": ["FilmCraft", "Kdenlive", "Shotcut"],
    capcut: ["CapCut", "Concat"],
    // oracle-change: The desktop test is now linked to the WordCraft test through Google Docs.
  };
  const found: Record<string, string[]> = {};
  for (const guide of alternatives) {
    const apps = new Set<string>();
    const views = [
      undefined,
      ...reviews.filter((review) => review.original === guide.slug),
    ];
    for (const review of views) {
      const { fieldwork, rows, originalScores } = guideScores(guide, review);
      const trial = fieldwork?.trial;
      if (!trial) continue;
      const timed = new Map(
        [
          ...rows.map((row) => ({ ...row, name: row.app })),
          originalScores,
        ].flatMap((row) =>
          row.performance === null
            ? []
            : [[trial.timedAs?.[row.name] ?? row.name, row] as const],
        ),
      );
      const names = [
        ...new Set([
          ...trialNames(fieldwork),
          ...(fieldwork.additionalTrials ?? []).flatMap((test) =>
            test.graded && test.fullGroup
              ? test.runs.map((run) => run.app)
              : [],
          ),
        ]),
      ];
      const unlinked = unlinkedSpeeds(
        names,
        trial,
        fieldwork.additionalTrials,
        trial.timedAs?.[guide.name] ?? guide.name,
      );
      for (const [name, row] of timed)
        if (unlinked.includes(name) || "performanceHref" in row)
          apps.add(row.name);
    }
    if (apps.size) found[guide.slug] = [...apps].sort();
  }
  expect(found).toEqual(mixed);
});
