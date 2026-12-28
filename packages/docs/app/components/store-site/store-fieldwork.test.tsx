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
import { concatWindowNote, startScreens } from "./guides/capcut-performance";
import { guideData } from "./guides/comparisons";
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
import { appGrades, GradeTable } from "./store-grade-table";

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
  // oracle-change: Allow 100 ms for each repeated action in the measured total.
  expect(originalScores.performance).toBeCloseTo(74.22043, 4);
  const viewing = fieldwork?.additionalTrials?.at(0);
  assert(viewing?.apart);
  const [figma, figcraft] = speedRatios(["Figma", "FigCraft"], viewing);
  assert(figma && figcraft);
  expect(100 / figma).toBeCloseTo(74.22043, 4);
  expect(100 / figcraft).toBeCloseTo(100, 4);
  const speed = (id: string) => rows.find((row) => row.id === id)?.performance;
  expect(speed("figcraft")).toBe(100);
  // oracle-change: The editing grades come from the Dec 28 paste, duplicate and export test.
  expect(speed("openpencil")).toBeCloseTo(25.78, 1);
  expect(speed("design")).toBeCloseTo(12.45, 1);
  const summary = fieldwork?.trial?.summary;
  // oracle-change: The method now describes the made-up drawings used on Dec 28.
  expect(fieldwork?.trial?.method).toContain(
    "The drawings were simple made-up shapes",
  );
  expect(fieldwork?.trial?.method).toContain("Figma wasn’t in this test.");
  expect(summary).toContain("Agent-Native Design (which we make)");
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
  expect(row?.performanceNote).toContain("1,600 notes");
  expect(reviewReport(review).score.performance).toBe(100);
  expect(reviewReport(review).score.performanceNote).toContain("1,600 notes");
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

it("grades OmniGraffle on the guide and Graphviz review from the separate Mac test", () => {
  const guide = alternatives.find((g) => g.slug === "omnigraffle");
  const review = reviews.find((r) => r.id === "graphviz");
  assert(guide && review);
  const { originalScores, fieldwork } = guideScores(guide);
  const trial = fieldwork?.additionalTrials?.find((t) => t.platform === "mac");
  assert(trial?.apart);
  expect(
    speedScores(["OmniGraffle", "Excalidraw"], trial).map((r) =>
      r?.score.toFixed(2),
    ),
  ).toEqual(["5.68", "100.00"]);
  expect(originalScores.performance).toBeCloseTo(5.67888, 4);
  expect(reviewReport(review).originalScores.performance).toBeCloseTo(
    5.67888,
    4,
  );
});

// oracle-change: The December 27 online trial now sets both grades. The offline trial stays separate.
it("uses all five and seven PDF rounds and retains the separate seating chart grade", () => {
  const guide = alternatives.find((page) => page.slug === "lucidchart");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(22.59, 2);
  const current = rows.find((row) => row.app === "draw.io");
  expect(current?.performance).toBeCloseTo(74.86, 2);
  expect(current?.performanceRange?.map((n) => n.toFixed(1))).toEqual([
    "71.9",
    "83.3",
  ]);
  const old = fieldwork?.additionalTrials?.at(1);
  const [score] = speedScores(["draw.io", "Excalidraw"], old);
  expect(score?.score).toBeCloseTo(90.0128, 3);
  expect(score?.range?.[0]).toBeCloseTo(89.8966, 3);
  expect(score?.range?.[1]).toBeCloseTo(92.9546, 3);
  expect(old?.gradeNotes?.["draw.io"]).toContain("Without round one");
});

// oracle-change: The new three-app test includes the wait for a usable page.
it("grades three diagram editors on the same 1,600 tables", () => {
  const guide = alternatives.find((page) => page.slug === "dbdiagram-io");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(74.4, 1);
  expect(fieldwork?.additionalTrials ?? []).toHaveLength(0);
  const speed = (id: string) => rows.find((row) => row.id === id)?.performance;
  const summary = fieldwork?.trial?.summary;
  expect(speed("drawdb")).toBeCloseTo(19.3, 1);
  expect(speed("chartdb")).toBeCloseTo(38.3, 1);
  expect(summary).toContain("ChartDB was ready first after renaming");
  expect(summary).toContain("Smaller diagrams may behave differently.");
  expect(summary).toContain("1,600");
});

// oracle-change: The Mac trial now grades Outlook and Thunderbird separately from MailCraft on Linux.
it("keeps Outlook’s Mac mail results separate from MailCraft on Linux", () => {
  const guide = alternatives.find((page) => page.slug === "outlook");
  assert(guide);
  const { originalScores, rows } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(74.78, 2);
  const data = storeFieldwork("en-US", "outlook");
  assert(data?.trial);
  for (const run of data.trial.runs)
    expect(run.tasks.map((t) => t.actions)).toEqual([1, 7, 7]);
  const [outlook] = speedScores(
    ["Microsoft Outlook", "Thunderbird"],
    data.trial,
  );
  expect(outlook?.range?.[0]).toBeCloseTo(74.65, 2);
  expect(outlook?.range?.[1]).toBeCloseTo(75.59, 2);
  expect(
    speedScores(["MailCraft", "Thunderbird"], data.additionalTrials?.[0])[1]
      ?.score,
  ).toBeCloseTo(12.87, 2);
  const row = (id: string) => rows.find((item) => item.id === id);
  expect(row("mailcraft")?.performance).toBe(100);
  expect(row("mailcraft")?.performanceNote).toContain(
    "not the browser or Mac edition",
  );
  const thunderbird = rows.find((item) => item.app === "Thunderbird");
  expect(thunderbird?.performance).toBeCloseTo(94.72, 2);
});

// oracle-change: The December 27 Mac test times all three editors on the same three jobs.
it("grades MarkText, Typora and Zettlr from one Mac test", () => {
  const data = storeFieldwork("en-US", "typora");
  assert(data?.trial);
  const apps = ["MarkText", "Typora", "Zettlr"];
  expect(speedScores(apps, data.trial).map((s) => s?.score.toFixed(1))).toEqual(
    ["29.2", "38.5", "74.8"],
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
// oracle-change: Google Docs and WordCraft completed three jobs on the same Word file.
it("grades Google Docs and WordCraft from the test of the two", () => {
  const guide = alternatives.find((page) => page.slug === "google-docs");
  assert(guide);
  const { rows, originalScores, fieldwork } = guideScores(guide);
  const scores = speedScores(["Google Docs", "WordCraft"], fieldwork?.trial);
  // oracle-change: The Mac 21 run saves a Word file in both apps, and replaces the download jobs.
  expect(scores[0]?.score).toBeCloseTo(10.4, 2);
  expect(scores[1]?.score).toBe(100);
  // oracle-change: LibreOffice Writer ran the same jobs on that Mac, and the desktop apps join job by job.
  expect(originalScores.performance).toBeCloseTo(7.3, 1);
  for (const [app, score] of [
    ["WordCraft", 78.6],
    ["LibreOffice Writer", 63.3],
    ["GenOffice Docs", 29.1],
    ["ONLYOFFICE Document Editor", 11.9],
  ] as const) {
    expect(rows.find((row) => row.app === app)?.performance).toBeCloseTo(
      score,
      1,
    );
  }
});

// oracle-change: The long document has separate grades and leaves all four illustrated Word scores intact.
it("grades GenOffice Docs and Writer separately from the illustrated Word test", () => {
  const guide = alternatives.find((page) => page.slug === "word");
  assert(guide);
  const { originalScores, rows } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(30.48, 2);
  const speed = (app: string) =>
    rows.find((row) => row.app === app)?.performance;
  expect(speed("WordCraft")).toBeCloseTo(82.63, 2);
  expect(speed("LibreOffice Writer")).toBeCloseTo(80.67, 2);
  expect(speed("ONLYOFFICE Document Editor")).toBeCloseTo(6.89, 2);
  // oracle-change: Use the separate 2,400-page test for GenOffice Docs.
  expect(speed("GenOffice Docs")).toBeCloseTo(8.912773, 5);
  const separate = guideScores(guide).fieldwork?.additionalTrials?.at(0);
  assert(separate?.apart);
  const [docs, writer] = speedRatios(
    ["GenOffice Docs", "LibreOffice Writer"],
    separate,
  );
  assert(docs && writer);
  expect(100 / docs).toBeCloseTo(8.912773, 5);
  expect(100 / writer).toBe(100);
});

// oracle-change: CADCraft, LibreCAD and QCAD Community completed their own Linux test on December 26.
it("grades the Linux CAD apps apart and keeps the Mac grades", () => {
  const guide = alternatives.find((page) => page.slug === "autocad");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(32.24, 2);
  expect(originalScores).not.toHaveProperty("performanceRange");
  const speed = (app: string) =>
    rows.find((row) => row.app === app)?.performance;
  expect(speed("CADCraft")).toBe(100);
  // oracle-change: LibreCAD’s grade now comes from its December 27 Mac test.
  expect(speed("LibreCAD")).toBeCloseTo(66.7336503462, 8);
  expect(speed("QCAD Community")).toBeCloseTo(17.10129660541, 8);
  expect(fieldwork?.trial?.runs.map(({ tasks }) => tasks.length)).toEqual([
    4, 4,
  ]);
  // oracle-change: LibreCAD’s Mac test is listed before the Linux one.
  const linux = fieldwork?.additionalTrials?.at(1);
  assert(linux);
  const linuxApps = ["CADCraft", "LibreCAD", "QCAD Community"];
  expect(100 / (speedRatios(linuxApps, linux)[0] ?? 0)).toBeCloseTo(
    86.42428144738,
    8,
  );
  const mac = fieldwork?.trial?.source;
  for (const [id, sources, apps, score] of [
    ["cadcraft", [mac], ["AutoCAD", "CADCraft"], 100],
    // oracle-change: LibreCAD’s review takes its grade from the new Mac test.
    [
      "librecad",
      [fieldwork?.additionalTrials?.at(0)?.source, linux.source],
      ["CADCraft", "LibreCAD"],
      66.73,
    ],
    ["qcad", [linux.source], linuxApps, 17.1],
  ] as const) {
    const review = reviews.find((item) => item.id === id);
    assert(review);
    const report = reviewReport(review);
    expect(report.trials.map((trial) => trial.source)).toEqual(sources);
    expect(report.trials[0]?.runs.map(({ app }) => app).sort()).toEqual(
      [...apps].sort(),
    );
    expect(report.originalScores.performance).toBeCloseTo(32.24, 2);
    expect(report.score.performance).toBeCloseTo(score, 2);
  }
});

it("grades Univer Sheets through GridCraft on a Mac and keeps GridCraft's Excel grade", () => {
  const guide = alternatives.find((page) => page.slug === "google-sheets");
  assert(guide);
  const { rows, originalScores, fieldwork } = guideScores(guide);
  const speed = (app: string) =>
    rows.find((row) => row.app === app)?.performance;
  // oracle-change: Linked tests are now scaled job by job and need the same jobs and close shared times.
  // oracle-change: Univer Sheets was rerun within 15% of GridCraft, so it’s on Google Sheets’ scale.
  expect(speed("Univer Sheets")).toBeCloseTo(4.747, 2);
  // oracle-change: LibreOffice Calc ran the same three jobs against GridCraft’s web edition on December 28.
  expect(speed("LibreOffice Calc")).toBeCloseTo(54.86, 2);
  // oracle-change: Google Sheets and GridCraft’s web edition completed three jobs on the same workbook.
  const scores = speedScores(["Google Sheets", "GridCraft"], fieldwork?.trial);
  expect(scores[0]?.score).toBeCloseTo(71.12, 2);
  expect(scores[1]?.score).toBeCloseTo(67.58, 2);
  // oracle-change: Calc’s faster recalculating now counts for every app in the column.
  expect(originalScores.performance).toBeCloseTo(26.11, 2);
  const excelGuide = alternatives.find((page) => page.slug === "excel");
  assert(excelGuide);
  expect(speed("GridCraft")).toBe(
    guideScores(excelGuide).rows.find((row) => row.app === "GridCraft")
      ?.performance,
  );
  const mac = fieldwork?.additionalTrials?.at(0);
  assert(mac);
  expect(mac.apart).toBe(true);
  // oracle-change: Linked tests are now scaled job by job and need the same jobs and close shared times.
  // oracle-change: Univer Sheets was rerun within 15% of GridCraft, so it’s on Google Sheets’ scale.
  expect(mac.linkThrough).toBe("GridCraft");
  expect(fieldwork?.additionalTrials?.at(1)?.linkThrough).toBe("GridCraft");
  expect(mac.runs.map(({ tasks }) => tasks.length)).toEqual([3, 3]);
  expect(
    100 / (speedRatios(["Univer Sheets", "GridCraft"], mac)[0] ?? 0),
  ).toBeCloseTo(19.73833113299, 8);
});

// oracle-change: The December 27 Mac audio test grades Live separately from the December 26 Linux MIDI test.
it("keeps Helio and openDAW MIDI grades separate from Live audio grades", () => {
  const guide = alternatives.find((page) => page.slug === "ableton-live");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBe(100);
  const audio = fieldwork?.additionalTrials?.[0];
  assert(audio?.apart);
  expect(speedScores(["Ableton Live", "openDAW"], audio)[1]?.score).toBeCloseTo(
    // oracle-change: T1–T3 imports end on the first frame with all 16 tracks in place.
    19.4161,
    4,
  );
  const speed = (app: string) =>
    rows.find((row) => row.app === app)?.performance;
  expect(speed("Helio")).toBeCloseTo(100, 2);
  // oracle-change: openDAW takes its grade from the test with Ableton Live, the page’s own product.
  expect(speed("openDAW")).toBeCloseTo(19.42, 2);
  expect(fieldwork?.trial?.runs.map(({ tasks }) => tasks.length)).toEqual([
    3, 3,
  ]);
});

// oracle-change: Adobe Acrobat and PdfCraft completed the December 26 test. ONLYOFFICE wasn’t in it.
it("grades Adobe Acrobat and PdfCraft on one 600-page PDF and uses the separate PDF test for ONLYOFFICE", () => {
  const guide = alternatives.find((page) => page.slug === "acrobat");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(52.52, 2);
  expect(originalScores).not.toHaveProperty("performanceRange");
  const speed = (app: string) =>
    rows.find((row) => row.app === app)?.performance;
  expect(speed("PdfCraft")).toBeCloseTo(98.36, 2);
  // oracle-change: ONLYOFFICE completed the separate test against PdfCraft.
  expect(speed("ONLYOFFICE Document Editor")).toBeCloseTo(70.047861, 5);
  const separate = fieldwork?.additionalTrials?.at(0);
  assert(separate?.apart);
  const [office, pdfcraft] = speedRatios(
    separate.runs.map(({ app }) => app),
    separate,
  );
  assert(office && pdfcraft);
  expect(100 / office).toBeCloseTo(70.047861, 5);
  expect(100 / pdfcraft).toBe(100);
  expect(fieldwork?.trial?.runs.map(({ tasks }) => tasks.length)).toEqual([
    3, 3,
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
  expect(originalScores.performance).toBeCloseTo(57.65, 2);
  expect(originalScores.performanceNote).toBe(
    "CapCut opens projects from its home screen and builds its editor in that time. FilmCraft, Shotcut and Kdenlive already had an empty editor open. Concat also starts on a home screen and builds its editor when a project opens. Without the opening job, CapCut would get a B. CapCut had an A before FilmCraft and Concat joined, because the score compares each app with the fastest app in each job.",
  );
  const timed = rows.filter((row) => row.performance !== null);
  expect(timed.map((row) => row.app).sort()).toEqual([
    "Concat",
    "FilmCraft",
    "Kdenlive",
    "Shotcut",
  ]);
  const speed = (app: string) => timed.find((row) => row.app === app);
  expect(speed("Concat")?.performance).toBeCloseTo(56.16, 2);
  expect(speed("FilmCraft")?.performance).toBeCloseTo(85.27, 2);
  expect(speed("Shotcut")?.performance).toBeCloseTo(23.93, 2);
  expect(speed("Kdenlive")?.performance).toBeCloseTo(14.98, 2);
  expect(speed("Shotcut")?.performanceNote).toContain(
    "Shotcut would score 45.1 instead of 23.9, still a D.",
  );
  expect(originalScores.performanceNote).not.toContain("Opening");
  const view = render(
    <WorkflowTrial trial={trial} names={trialNames(fieldwork)} />,
  );
  // oracle-change: The result now comes first and how we timed it is in the details.
  expect(
    view
      .getByText(/We timed FilmCraft 0\.21\.1/, { selector: "p" })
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
  expect(source.performanceNote).toBe(macApp + concatWindowNote);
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
  expect(own?.performanceNote).toBe(macApp);
  expect(own && "performanceHref" in own && own.performanceHref).toBeFalsy();
  const review = reviews.find((item) => item.id === "filmcraft");
  assert(review);
  const { score } = reviewReport(review);
  expect(score.performance).toBe(source.performance);
  expect(score.performanceNote).toContain(startScreens);
  expect(score.performanceNote?.split(macApp)).toHaveLength(2);
  expect(score.performanceNote).not.toContain("Concat");
  expect(reviewReport(review).originalScores.performanceNote).toContain(
    "Premiere Pro’s speed grade comes from a separate test with FilmCraft, Kdenlive and Shotcut.",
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
    expect(score.performanceNote?.includes("“Opening” message")).toBe(
      id === "shotcut",
    );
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

// oracle-change: All three apps completed the December 26 deck test, which replaces the December 24 one.
it("grades Pitch, Open Slide and DeckCraft on one 93-slide deck", () => {
  const guide = alternatives.find((page) => page.slug === "pitch");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  // oracle-change: The 465-slide test has its own grades and leaves the table’s alone.
  const long = fieldwork?.additionalTrials?.[0];
  assert(long?.apart);
  const scores = speedScores(["Pitch", "DeckCraft"], long);
  expect(scores[0]?.score).toBeCloseTo(37.6, 1);
  expect(scores[1]?.score).toBeCloseTo(96.5, 1);
  expect(originalScores.performance).toBeCloseTo(19.46, 2);
  const timed = rows.filter((row) => row.performance !== null);
  // The rows are in order of their overall scores.
  expect(timed.map((row) => row.app)).toEqual(["DeckCraft", "Open Slide"]);
  expect(timed[0]?.performance).toBeCloseTo(46.72, 2);
  expect(timed[1]?.performance).toBe(100);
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
it("grades Illustrator, VectorCraft and SVG-Edit on one map", () => {
  const guide = alternatives.find((page) => page.slug === "illustrator");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(84.0653, 4);
  const speed = (app: string) => rows.find((row) => row.app === app);
  expect(speed("VectorCraft")?.performance).toBe(100);
  expect(speed("SVG-Edit")?.performance).toBeCloseTo(80.731, 4);
  // The work between steps is told for all three apps, never for one alone.
  expect(fieldwork?.trial?.method).toContain(
    "All three apps kept using the processor between steps",
  );
  expect(fieldwork?.trial?.method).not.toContain("SVG-Edit also kept working");
});

it("grades compression and conversion across all three apps without pooling the old local test", () => {
  const guide = alternatives.find((page) => page.slug === "tinypng");
  const review = reviews.find((r) => r.id === "squoosh");
  assert(guide && review);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(12.83, 2);
  expect(rows.find((r) => r.id === "squoosh")?.performance).toBeCloseTo(
    47.76,
    2,
  );
  expect(rows.find((r) => r.id === "mazanoke")?.performance).toBe(100);
  expect(reviewReport(review).score.performance).toBeCloseTo(47.76, 2);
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
  expect(rows.find((r) => r.app === "Nextcloud")?.performance).toBeCloseTo(
    64.23,
    2,
  );
  expect(rows.find((r) => r.app === "Nextcloud")?.performanceNote).toContain(
    "Linux",
  );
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
it("grades Lightroom Classic and darktable on the Lightroom guide", () => {
  const guide = alternatives.find((page) => page.slug === "lightroom");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(32.1733, 4);
  expect(originalScores.performanceNote).toContain(
    "These results cover Lightroom Classic, the desktop app included in the same Adobe plan.",
  );
  const speed = (id: string) => rows.find((row) => row.id === id)?.performance;
  expect(speed("darktable")).toBeCloseTo(67.8991, 4);
  expect(speed("lightcraft")).toBeCloseTo(7.3048, 4);
  assert(fieldwork?.trial);
  const names = ["darktable", "Lightroom Classic", "RawTherapee", "LightCraft"];
  expect(
    matchedTasks(names, fieldwork.trial).map(({ values }) => values),
  ).toEqual([
    [495, 5579, 196, 4447],
    [1527, 2592, 16574, 5975],
    [16073, 8314, 66213, 391252],
  ]);
  const review = reviews.find((item) => item.id === "lightcraft");
  assert(review);
  const report = reviewReport(review);
  expect(report.score.performance).toBeCloseTo(7.3048, 4);
  // oracle-change: Timing details move out of visible gradeNotes into detailNotes/Show all timings.
  expect(report.score.performanceNote).toContain(
    "LightCraft’s grade comes from a patched build that fixes its large-RAW export crash.",
  );
  expect(fieldwork.trial.detailNotes?.LightCraft).toContain(
    "exporting 20 full-size JPEGs in Chrome took about six and a half minutes",
  );
  expect(report.score.performanceNote).not.toContain("159.0.8154.113");
  expect(fieldwork.trial.method).toContain("Google Chrome 159.0.8154.113");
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
  ).toBeCloseTo(70.102, 3);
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

// oracle-change: OneNote was timed against NoteCraft on December 27. The December 26 test keeps grading the alternatives.
it("grades OneNote against NoteCraft without changing the NoteCraft and AFFiNE grades", () => {
  const guide = alternatives.find((page) => page.slug === "onenote");
  const review = reviews.find((item) => item.id === "notecraft");
  assert(guide && review);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(12.99, 1);
  expect(rows.find((row) => row.id === "notecraft")?.performance).toBe(100);
  expect(rows.find((row) => row.id === "affine")?.performance).toBeCloseTo(
    10.699,
    3,
  );
  const report = reviewReport(review);
  expect(report.score.performance).toBe(100);
  expect(report.trials[0]?.runs).toEqual(fieldwork?.trial?.runs);
  expect(report.trials[0]?.runs.map((run) => run.app)).toEqual([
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
  // oracle-change: Umami was retimed on a Mac with ten times the page views on December 27.
  expect(rows.find((row) => row.app === "Umami")?.performance).toBeCloseTo(
    83.46,
    2,
  );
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
  // oracle-change: The main test now has Open Slide and saves a .pptx instead of duplicating.
  expect(main[0]?.score).toBeCloseTo(92.95, 2);
  expect(main[2]?.score).toBeCloseTo(40.74, 2);
  expect(main[1]?.score).toBeCloseTo(25.36, 2);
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
  expect(scores[0]?.score).toBeCloseTo(35.843, 3);
  expect(scores[1]?.score).toBeCloseTo(45.503, 3);
  expect(rows.find((row) => row.app === "Google Slides")?.performance).toBe(
    scores[0]?.score,
  );
  expect(rows.find((row) => row.app === "DeckCraft")?.performance).toBe(
    main[1]?.score,
  );
});

// oracle-change: Conductor and T3 Code now take their grades from the test of the two, and Emdash keeps its terminal test.
it("grades Conductor and T3 Code from their own test in the guide and T3 Code review", () => {
  const guide = alternatives.find((page) => page.slug === "conductor");
  const review = reviews.find((r) => r.name === "T3 Code");
  assert(guide && review);
  const { rows, originalScores } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(51.15, 2);
  expect(rows.find((row) => row.app === "T3 Code")?.performance).toBeCloseTo(
    82.71,
    2,
  );
  // oracle-change: The two tests ran different jobs, so Emdash keeps its own test’s grade.
  expect(rows.find((row) => row.app === "Emdash")?.performance).toBeCloseTo(
    70.93,
    2,
  );
  expect(reviewReport(review).score.performance).toBeCloseTo(82.71, 2);
});

// oracle-change: Zed completed the December 27 jobs, including the new duplicate removal test.
// oracle-change: All four editors ran the same three jobs on December 28.
it("grades the embedded editor in the same four-app trial on both pages", () => {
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
      [2348.51, 1059.75, 2507.95],
      [2549.62, 1382.53, 3129.64],
      [3088.81, 2041.5, 3578.34],
      [161.41, 135.12, 350.49],
    ]);
    const scores = speedScores(
      ["VS Code", "Cursor", "VS Code (OSS)", "Zed"],
      trial,
    );
    expect(scores.map((r) => r?.score.toFixed(2))).toEqual([
      "16.38",
      "13.68",
      "10.70",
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
    ).toBeCloseTo(10.7, 2);
  }
});

// oracle-change: The December 27 Mac test of Scribus and DesignCraft replaces the Linux test for Scribus.
it("grades InDesign and DesignCraft on one long book and Scribus in a separate Mac test", () => {
  const guide = alternatives.find((page) => page.slug === "indesign");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(34.556, 3);
  const speed = (app: string) =>
    rows.find((row) => row.app === app)?.performance;
  expect(speed("DesignCraft")).toBe(100);
  expect(speed("Scribus")).toBeCloseTo(35.576, 3);
  assert(fieldwork?.trial);
  expect(
    matchedTasks(["Adobe InDesign", "DesignCraft"], fieldwork.trial).map(
      ({ values }) => values,
    ),
  ).toEqual([
    [11390.4, 4209.4],
    [1178, 624.7],
    [14602.1, 2488.7],
  ]);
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
  // oracle-change: PhotoCraft uses the Compositor result, not a Pixelmator timing.
  expect(speed("PhotoCraft")).toBeCloseTo(60.16, 2);
  assert(fieldwork?.trial);
  // oracle-change: The M5 comparison has its own grades and leaves the table above unchanged.
  const layered = fieldwork.additionalTrials?.at(0);
  assert(layered?.apart && layered.graded);
  const ratios = speedRatios(
    ["Pixelmator Pro", "Compositor", "PhotoCraft"],
    layered,
  );
  expect(ratios.map((r) => r && Number((100 / r).toFixed(2)))).toEqual([
    51.96, 92.36, 79.9,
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
  expect(score.performance).toBeCloseTo(100, 2);
  expect(score.performanceHref).toBeUndefined();
  // oracle-change: Version number moves out of visible gradeNotes; method and timedVersions retain 1.9.5 / 2.1.1.
  // oracle-change: Compositor’s grade now comes from its test with Photoshop.
  expect(score.performanceNote).toContain(
    "This comparison covers opening a large PSD, saving a PNG and resizing it in Compositor and Photoshop on one Mac.",
  );
  expect(score.performanceNote).not.toContain("1.9.5");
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
  const details = view.getByText("Methodology").closest("details");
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

it("rounds a matched median to two decimal places in the chart", () => {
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
  expect(within(view.getByRole("figure")).getByText("120.01 ms")).toBeTruthy();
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
  const [exporting, ...rest] = data.additionalTrials ?? [];
  assert.isDefined(exporting);
  expect(rest).toEqual([]);
  const timed = ["Final Cut Pro", "Kdenlive", "FilmCraft", "Shotcut"];
  expect(data.trial.runs.map(({ app }) => app)).toEqual(timed);
  expect(matchedTasks(timed, data.trial).map(({ values }) => values)).toEqual(
    [
      [1398.1, 4003.5, 687.8, 5469.3],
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
  expect(originalScores.performance).toBeCloseTo(73.99, 2);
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
  // oracle-change: The Linux rounds stay on record. The table takes GIMP’s grade from the test with Photoshop.
  expect(rows.find((row) => row.app === "GIMP")?.performance).toBeCloseTo(
    55.22,
    2,
  );
  expect(fieldwork?.trial?.unranked).not.toBe(true);
});

// oracle-change: Mac runs grade Compositor (A, 100) and PhotoCraft (C, 60.16) on the Photoshop page.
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
    [1561.9, 3632.1],
    [1565.2, 3331.6],
    [3872.0, 4171.7],
  ]);
  expect(rows.find((row) => row.app === "Compositor")?.performance).toBeCloseTo(
    100.0,
    2,
  );
  // oracle-change: PhotoCraft’s grade comes from the test with Photoshop.
  expect(rows.find((row) => row.app === "PhotoCraft")?.performance).toBeCloseTo(
    54.88,
    2,
  );
});

// oracle-change: The table takes GIMP’s and PhotoCraft’s grades from the test with Photoshop.
it("grades Photoshop, GIMP and PhotoCraft from their Mac test", () => {
  const guide = alternatives.find((page) => page.slug === "photoshop");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  const trial = fieldwork?.additionalTrials?.find((t) =>
    ["Photoshop", "GIMP"].every((name) => t.runs.some((r) => r.app === name)),
  );
  assert(trial);
  const apps = ["Photoshop", "GIMP", "PhotoCraft"];
  expect(trial.runs.map(({ app }) => app)).toEqual(apps);
  const scores = speedRatios(apps, trial).map((ratio) => ratio && 100 / ratio);
  expect(scores[0]).toBe(100);
  expect(scores[1]).toBeCloseTo(55.22, 2);
  expect(scores[2]).toBeCloseTo(54.88, 2);
  // oracle-change: Photoshop's grade now comes from its head-to-head test with Compositor on larger files.
  expect(originalScores.performance).toBeCloseTo(69.36, 2);
  for (const id of ["compositor", "photocraft"]) {
    const review = reviews.find((item) => item.id === id);
    assert(review);
    expect(reviewReport(review).originalScores.performance).toBeCloseTo(
      69.36,
      2,
    );
  }
  const speed = (app: string) =>
    rows.find((row) => row.app === app)?.performance;
  expect(speed("GIMP")).toBeCloseTo(55.22, 2);
  expect(speed("PhotoCraft")).toBeCloseTo(54.88, 2);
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
    "TextureCraft",
    "Material Maker",
  ]);
  expect(
    matchedTasks(["ArmorPaint", "TextureCraft", "Material Maker"], linux).map(
      ({ values }) => values,
    ),
  ).toEqual([
    [1668.5, 2600.1, 8511],
    [2552.6, 5688.1, 24943.8],
    [2628.3, 2096.7, 6404.8],
  ]);
  expect(rows.find((row) => row.app === "ArmorPaint")?.performance).toBeCloseTo(
    94.196,
    2,
  );
  expect(
    rows.find((row) => row.app === "TextureCraft")?.performance,
  ).toBeCloseTo(81.474, 2);
  expect(
    rows.find((row) => row.app === "Material Maker")?.performance,
  ).toBeCloseTo(19.643, 2);
  expect(originalScores.performance).toBeCloseTo(67.451, 2);
});

// oracle-change: Both editors now share the separate Linux score across guides, reviews and rankings.
it("links the Linux flowchart grades to their own test across guides, reviews and rankings", () => {
  const ranked = benchmarkRows();
  for (const [slug, id, name] of [
    ["lucidchart", "mermaid", "Mermaid Live Editor"],
    ["omnigraffle", "graphviz", "Graphviz Online"],
  ] as const) {
    const guide = alternatives.find((g) => g.slug === slug);
    const review = reviews.find((r) => r.id === id);
    assert(guide && review);
    const { rows, fieldwork } = guideScores(guide);
    const trial =
      slug === "lucidchart"
        ? fieldwork?.additionalTrials?.find((t) => t.apart)
        : fieldwork?.trial;
    assert(trial?.apart);
    expect(trial.runs.map((run) => run.tasks.length)).toEqual([3, 3]);
    const [graphviz, mermaid] = speedScores(
      ["Graphviz Online", "Mermaid Live Editor"],
      trial,
    );
    expect(graphviz?.score).toBeCloseTo(16.4, 1);
    expect(mermaid?.score).toBe(100);
    const score = id === "graphviz" ? 16.39 : 100;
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

it.each([
  // oracle-change: Google Docs and GenOffice Docs now share a test, so that row needs no link.
  ["pixelmator", "PhotoCraft", 60.16, "Compositor"],
] as const)(
  "links %s to the test that graded %s",
  (slug, name, score, against) => {
    const guide = alternatives.find((page) => page.slug === slug);
    assert(guide);
    const row = guideScores(guide).rows.find((item) => item.app === name);
    assert(row);
    expect(row.performance).toBeCloseTo(score, 2);
    expect(row.performanceNote).toContain(against);
    expect(row.performanceHref).toContain("#performance");
  },
);

// oracle-change: Wispr Flow completed all three recordings in a later session on the same Mac.
it("grades four dictation apps including the later Wispr Flow session", () => {
  const trial = storeFieldwork("en-US", "wispr-flow")?.trial;
  assert(trial?.apart);
  expect(trial.runs.map((run) => run.app)).toEqual([
    "Handy",
    "Hex",
    "OpenWhispr",
    "Wispr Flow",
  ]);
  expect(trial.ownSession).toEqual(["Wispr Flow"]);
  const scores = speedScores(
    ["Handy", "Hex", "OpenWhispr", "Wispr Flow"],
    trial,
  );
  expect(scores[0]?.score).toBe(100);
  expect(scores[1]?.score).toBeCloseTo(46.64, 2);
  expect(scores[2]?.score).toBeCloseTo(24.56, 2);
  expect(scores[3]?.score).toBeCloseTo(57.31, 2);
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
  expect(report.originalScores.performance).toBeCloseTo(85.5987, 4);
  expect(report.rows.find((row) => row.id === "mail")?.performance).toBeCloseTo(
    50.5271,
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
  // oracle-change: The direct calendar comparison uses one launch and two five-action jobs.
  expect(originalScores.performance).toBeCloseTo(80.67, 2);
  expect(
    rows.find((row) => row.app === "Agent-Native Calendar")?.performance,
  ).toBeCloseTo(100, 2);
  expect(
    rows.find((row) => row.app === "Thunderbird")?.performance,
  ).toBeCloseTo(100, 2);
  expect(reviewReport(review).score.performance).toBeCloseTo(100, 2);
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
it("uses the matched Mac graph for Designer, MaterialCraft and Material Maker and leaves the separate web comparison ungraded", () => {
  const guide = alternatives.find(
    (page) => page.slug === "substance-3d-designer",
  );
  const review = reviews.find((item) => item.id === "materialcraft");
  assert(guide && review);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  expect(originalScores.performance).toBeCloseTo(90.81, 2);
  expect(rows.find((r) => r.app === "MaterialCraft")?.performance).toBeCloseTo(
    34.69,
    2,
  );
  expect(reviewReport(review).score.performance).toBeCloseTo(34.69, 2);
  expect(rows.find((r) => r.app === "Material Maker")?.performance).toBeCloseTo(
    40.5,
    2,
  );
  expect(fieldwork?.additionalTrials?.[0]?.unranked).toBe(true);
  assert(fieldwork?.trial);
  expect(
    matchedTasks(
      ["Substance 3D Designer", "MaterialCraft", "Material Maker"],
      fieldwork.trial,
    ).map(({ values }) => values),
  ).toEqual([
    [2528, 3948, 2076],
    [392, 1451, 241],
    [602, 2179, 10565],
  ]);
});

it("grades DbGate on the paired MySQL runs and keeps the original TablePlus and DBeaver grades", () => {
  const guide = alternatives.find((page) => page.slug === "tableplus");
  assert(guide);
  const { originalScores, rows, fieldwork } = guideScores(guide);
  const pair = fieldwork?.additionalTrials?.find((trial) =>
    trial.runs.some(({ app }) => app === "DbGate"),
  );
  assert(pair);
  expect(
    matchedTasks(["TablePlus", "DbGate"], pair).map(({ values }) => values),
  ).toEqual([
    [5014, 4917],
    [3832, 4268],
    [23210, 7738],
  ]);
  expect(speedScores(["TablePlus", "DbGate"], pair)[1]?.score).toBeCloseTo(
    97.3,
    2,
  );
  // oracle-change: The two tests ran different jobs, so DbGate keeps its own test’s grade.
  expect(rows.find(({ app }) => app === "DbGate")?.performance).toBeCloseTo(
    97.3,
    2,
  );
  expect(originalScores.performance).toBeCloseTo(70.75, 2);
  expect(rows.find(({ app }) => app === "DBeaver")?.performance).toBeCloseTo(
    42.15,
    2,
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
    illustrator: ["Inkscape"],
    indesign: ["Scribus"],
    conductor: ["Emdash"],
    tableplus: ["DbGate"],
    dropbox: ["Nextcloud"],
    autocad: ["LibreCAD", "QCAD Community"],
    // oracle-change: Both editor pages now use the four-app test.
    manus: ["Hermes Agent"],
    "ableton-live": ["Helio"],
    // oracle-change: One Mac test now grades all three Sibelius page apps, so none is unlinked.
    "after-effects": ["HyperFrames"],
    // oracle-change: Painter was timed on a Mac, so the earlier Linux test of these two is the unlinked one.
    "substance-3d-painter": ["ArmorPaint", "Material Maker"],
    // oracle-change: All four Final Cut Pro page editors are now timed in one test.
    word: ["GenOffice Docs"],
    excel: ["GenOffice Sheets", "Univer Sheets"],
    // oracle-change: Calc and Univer are both linked through GridCraft.
    "google-sheets": ["GridCraft"],
    // oracle-change: Open Slide now ran in the PowerPoint test.
    powerpoint: ["Google Slides"],
    acrobat: ["ONLYOFFICE Document Editor"],
    onenote: ["AFFiNE"],
    // oracle-change: Only StackEdit’s grade still comes from a separate test.
    typora: ["StackEdit"],
    amplitude: ["Umami"],
    lucidchart: ["Excalidraw", "Mermaid Live Editor", "drawDB"],
    omnigraffle: ["Graphviz Online"],
    // oracle-change: All four browsers on the Google Chrome page are now timed in one test.
    // oracle-change: Nextcloud was retimed on Macs and is linked to the Dropbox test through Syncthing.
    chatgpt: ["Gemini", "Jan"],
    superhuman: ["Thunderbird"],
    outlook: ["MailCraft"],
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
