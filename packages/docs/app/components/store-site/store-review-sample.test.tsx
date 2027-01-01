// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, assert, beforeEach, expect, it, vi } from "vitest";

import { reviewReport } from "../../lib/store-review.server";
import { reviewFor } from "./guides";
import { highlightsFor } from "./guides/highlights";
import { AppDetail } from "./store-apps";
import {
  feedbackFor,
  feedbackSummary,
  reportKinds,
} from "./store-community-data";
import { storeApps } from "./store-content";
import { psdGrade } from "./store-file-fidelity";
import { buildStorePages } from "./store-pages";
import { FeatureReport } from "./store-photo-report";
import { assembleFeatureRows } from "./store-photo-report-data";
import { reviewSampleCopy, reviewSample } from "./store-review-samples";

const language = vi.hoisted(() => ({ locale: "en-US" }));
vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => language,
  useT: () => (key: string) => key,
}));
afterEach(() => {
  cleanup();
  history.replaceState(null, "", "/");
  language.locale = "en-US";
});

// jsdom has no layout or scrolling methods.
beforeEach(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn();
});

function sampleOf(id: string) {
  const review = reviewFor(id);
  const sample = review && reviewSample(review);
  if (!sample) throw new Error("Missing sample: " + id);
  return sample;
}

function open(id: string) {
  const app = storeApps.find((entry) => entry.id === id);
  if (!app) throw new Error("Missing app: " + id);
  render(
    <MemoryRouter>
      <AppDetail app={app} />
    </MemoryRouter>,
  );
  return app.name;
}

// oracle-change: All eligible listings now show the same rows as their own review,
// including reviews with their own answers or an incomplete release history.
const samples = storeApps.flatMap(({ id }) => {
  const review = reviewFor(id);
  return review && reviewSample(review) ? [id] : [];
});

it("matches each listing to its review and the dated release record", () => {
  expect(samples).toEqual(
    storeApps.map(({ id }) => id).filter((id) => reviewFor(id)),
  );
  const pages = buildStorePages("true");
  for (const id of samples) {
    const review = reviewFor(id);
    if (!review) throw new Error("Missing review: " + id);
    const report = reviewReport(review);
    const { grid } = report;
    const sample = sampleOf(id);
    expect(sample.apps).toEqual(grid.apps);
    expect(sample.count).toBe(
      assembleFeatureRows(review.original, grid)?.rows.length,
    );
    expect(sample.features).toHaveLength(3);
    for (const feature of sample.features) {
      expect(grid.rows.find((row) => row.id === feature.id)).toMatchObject(
        feature,
      );
    }
    const markdown = pages.find(
      (page) => page.path === "/apps/store/" + id + "/",
    )?.markdown;
    expect(markdown).toContain(reviewSampleCopy.more(review.name));
    expect(markdown).toContain(review.path + "#feature-table");
    const { chart, note } = sample;
    const reports =
      note?.heading === "What users say"
        ? feedbackFor(report, review.name)
        : undefined;
    const counts = reports && feedbackSummary(reports).counts;
    expect(note?.anchor).toBe(reports ? "#reports-" + id : undefined);
    expect(note?.reports && feedbackSummary(note.reports).counts).toEqual(
      counts,
    );
    const captions = [
      ...(reports
        ? ["[Read more from users](" + review.path + "#reports-" + id + ")"]
        : []),
      ...(counts
        ? [counts.map((n, i) => n + " " + reportKinds[i]).join(", ")]
        : []),
      ...(note ? [note.heading, note.text] : []),
      ...(chart ? [chart.label] : []),
    ];
    for (const caption of captions) expect(markdown).toContain(caption);
  }
});

it.each(["figcraft", "photocraft"])(
  "links to user reports instead of release dates for %s",
  (id) => {
    open(id);
    expect(
      screen
        .getByRole("link", { name: "Read more from users" })
        .getAttribute("href"),
    ).toContain("#reports-" + id);
    expect(
      screen.getByRole("heading", { name: "What users say" }),
    ).toBeTruthy();
  },
);
it("summarizes FilmCraft’s editing strengths and the risk of missing media", () => {
  const { note } = sampleOf("filmcraft");
  expect(note?.text).toContain("Premiere");
  expect(note?.text).toContain("reconnecting missing footage");
  expect(note?.text).not.toMatch(/one user|another/i);
  expect(note?.anchor).toBe("#reports-filmcraft");
});

it("keeps T3 feedback alongside the linked takeaway", () => {
  open("t3");
  expect(screen.getByRole("heading", { name: "What users say" })).toBeTruthy();
  expect(
    screen.getByText(/computer running your agents has to stay awake/),
  ).toBeTruthy();
  expect(
    screen.getByRole("link", { name: "Read more" }).getAttribute("href"),
  ).toBe("/apps/reviews/t3/#recommendation");
  expect(
    screen
      .getByRole("link", { name: "Read more from users" })
      .getAttribute("href"),
  ).toBe("/apps/reviews/t3/#reports-t3");
});

it("uses review evidence for each short note", () => {
  const notes = samples.filter((id) => sampleOf(id).note);
  // oracle-change: Kdenlive now has a Store listing with a review sample.
  expect(notes).toContain("kdenlive");
  expect(notes).toHaveLength(54);
  for (const id of notes) {
    const { note } = sampleOf(id);
    const review = reviewFor(id);
    const source =
      note?.heading === "What users say"
        ? highlightsFor(id).length || review?.feedback
        : review?.verdict;
    expect(source).toBeTruthy();
  }
});

it.each([
  ["vectorcraft", "What users say", "missed pen strokes"],
  ["audacity", "Best for / Watch for", "fan noise"],
])("shows the review’s short note for %s", (id, heading, detail) => {
  open(id);
  expect(screen.getByRole("heading", { name: heading })).toBeTruthy();
  expect(screen.getByText(new RegExp(detail))).toBeTruthy();
  expect(
    screen.queryByRole("heading", { name: "Active development" }),
  ).toBeNull();
});

it("links to VectorCraft’s feedback and labels the three counted outcomes", () => {
  open("vectorcraft");
  const more = screen.getByRole("link", { name: "Read more from users" });
  expect(more.getAttribute("href")).toBe(
    "/apps/reviews/vectorcraft/#reports-vectorcraft",
  );
  expect(
    screen.getByRole("img", {
      name: "24 feedback.barPositive, 13 feedback.barMixed, 9 feedback.barNegative",
    }),
  ).toBeTruthy();
});

function chartOf(id: string) {
  const { chart } = sampleOf(id);
  if (!chart) throw new Error("Missing chart: " + id);
  return chart;
}

// oracle-change: The exact counts moved into the method, which the page still shows.
function fileResults(id: string) {
  const review = reviewFor(id);
  const tableText =
    review?.compatibility.table?.rows.flatMap(
      (row) =>
        row.cells?.map((cell) =>
          typeof cell === "object" ? cell.text : cell,
        ) ?? [],
    ) ?? [];
  const methodText =
    review?.method?.flatMap((parts) =>
      parts.map((part) => (typeof part === "string" ? part : part.text)),
    ) ?? [];
  return [...tableText, ...methodText].join(" ");
}

const charts = samples.filter((id) => sampleOf(id).chart);
it.each(charts)("labels the full sample size for %s", (id) => {
  const { bars, label } = chartOf(id);
  expect(label).toContain(
    String(bars.reduce((sum, bar) => sum + bar.value, 0)),
  );
});

// These reviews describe more than one outcome or give the counts in words.
const detailed = [
  // oracle-change: The public release now exports all seven photos at full size.
  { id: "lightcraft", counts: [7, 0], evidence: ["7/7", "9504 × 6336"] },
  { id: "notecraft", counts: [3, 2], evidence: ["two of five notebooks"] },
  {
    id: "materialcraft",
    counts: [4, 8],
    // oracle-change: The shorter label keeps both counts.
    evidence: ["7 of 12 kept edits, 4 looked right"],
  },
  {
    id: "figcraft",
    counts: [5, 14, 2],
    evidence: ["19 of 21 imported", "5 of 19 matched"],
  },
  { id: "vectorcraft", counts: [11, 1, 8], evidence: ["11 of 20"] },
  { id: "pdfcraft", counts: [10, 7, 6], evidence: ["10 of 23"] },
];
it.each(detailed)(
  "matches the individual outcomes for $id",
  ({ id, counts, evidence }) => {
    expect(chartOf(id).bars.map((bar) => bar.value)).toEqual(counts);
    for (const phrase of evidence) expect(fileResults(id)).toContain(phrase);
  },
);

const simple = charts.filter(
  (id) =>
    id !== "photocraft" &&
    id !== "calendar" &&
    !detailed.some((row) => row.id === id),
);
it.each(simple)("matches the reported fraction for %s", (id) => {
  const { bars } = chartOf(id);
  const total = bars.reduce((sum, bar) => sum + bar.value, 0);
  const outcome = bars.at(0);
  if (!outcome) throw new Error("Missing chart outcome: " + id);
  expect(fileResults(id)).toContain(outcome.value + " of " + total);
});

it("shows all four rejected calendar imports", () => {
  // oracle-change: The review says every file was rejected, and the chart gives the count.
  expect(reviewFor("calendar")?.snag).toContain(
    "rejected every file with repeating events we tried",
  );
  expect(chartOf("calendar").bars.map((bar) => bar.value)).toEqual([0, 4]);
});

it("shows the file results of the PhotoCraft review", () => {
  const files = chartOf("photocraft").bars.map(({ value }) => value);
  expect(files.reduce((sum, value) => sum + value, 0)).toBe(psdGrade.total);
  expect(files.at(-1)).toBe(psdGrade.total - psdGrade.passed);
});

it.each(["figcraft", "photocraft", "openpencil", "calendar", "immich"])(
  "links %s to its full review and its whole feature table",
  (id) => {
    const name = open(id);
    const path = `/apps/reviews/${id}/`;
    const href = (label: string | RegExp) =>
      screen.getByRole("link", { name: label }).getAttribute("href");
    expect(href(reviewSampleCopy.more(name))).toBe(path);
    expect(href(/^See all \d+ features$/)).toBe(path + "#feature-table");
  },
);

it.each(["figcraft", "photocraft", "stackedit", "drawdb"])(
  "opens every row of the %s table from its link, and only then",
  (id) => {
    const review = reviewFor(id);
    if (!review) throw new Error("Missing review: " + id);
    const count = sampleOf(id).count;
    const table = (
      <FeatureReport slug={review.original} grid={reviewReport(review).grid} />
    );
    // oracle-change: Real feature IDs can also end in "-notes", as in drawDB.
    const shown = () =>
      document.querySelectorAll(
        'tr[id^="matrix-"]:not([hidden]) > th[scope="row"]',
      ).length;
    render(table);
    expect(shown()).toBeLessThan(count);
    cleanup();

    history.replaceState(null, "", "#feature-table");
    render(table);
    expect(shown()).toBe(count);

    fireEvent.click(screen.getByRole("button", { name: /^Show first/ }));
    expect(shown()).toBeLessThan(count);
    fireEvent(window, new PopStateEvent("popstate"));
    expect(shown()).toBe(count);
  },
);

it.each([
  ["hex", "en-US"],
  ["openpencil", "fr-FR"],
  ["figcraft", "fr-FR"],
])("leaves %s in %s as it was", (id, locale) => {
  language.locale = locale;
  const name = open(id);
  expect(
    screen.queryByRole("link", { name: reviewSampleCopy.more(name) }),
  ).toBeNull();
});

it("keeps the verdict and real user feedback beside the file result", () => {
  open("designcraft");
  const path = "/apps/reviews/designcraft/";
  expect(
    screen.getByRole("link", { name: "Read more" }).getAttribute("href"),
  ).toBe(path + "#recommendation");
  expect(
    screen
      .getByRole("link", { name: "Read more from users" })
      .getAttribute("href"),
  ).toBe(path + "#reports-designcraft");
  const result = screen.getByRole("link", { name: /InDesign layouts.*5\/16/ });
  expect(result.getAttribute("href")).toBe(path + "#file-compatibility");
  const target = result.getAttribute("aria-controls");
  assert(target);
  expect(document.getElementById(target)?.textContent).toContain("IDML");
});

it("links each extra feedback summary to a real review section", () => {
  for (const id of samples) {
    const sample = sampleOf(id);
    if (!sample.userNote) continue;
    const review = reviewFor(id);
    assert(review, id);
    expect(feedbackFor(reviewReport(review), review.name)).toBeTruthy();
    expect(sample.userNote.anchor).toBe("#reports-" + id);
  }
});

it("keeps a written-out cell under its own app on the Zen review", () => {
  const review = reviewFor("zen");
  if (!review) throw new Error("Missing review: zen");
  const { grid } = reviewReport(review);
  // The guide's table has Arc first; the review puts Zen first.
  expect(grid.apps).toEqual(["Zen", "Arc"]);
  const rows = grid.rows.filter((row) => row.shown?.length);
  expect(rows).toHaveLength(2);
  for (const row of rows) {
    expect(row.shown).toEqual([1]);
    expect(row.reasons).toEqual(["", "Arc has shut down"]);
    expect(row.values[0]).toBe("verified");
  }
});
