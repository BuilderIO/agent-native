// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { reviewReport } from "../../lib/store-review.server";
import { reviewFor } from "./guides";
import { AppDetail } from "./store-apps";
import { storeApps } from "./store-content";
import { development } from "./store-development";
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
  expect(samples).toHaveLength(48);
  const pages = buildStorePages("true");
  for (const id of samples) {
    const review = reviewFor(id);
    if (!review) throw new Error("Missing review: " + id);
    const { grid } = reviewReport(review);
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
    const { chart, releases } = sample;
    if (releases) expect(markdown).toContain(reviewSampleCopy.count(releases));
    if (chart) expect(markdown).toContain(chart.label);
    if (releases && "counted" in releases) {
      expect(development(review.name)?.releases).toMatchObject(releases);
    }
    if (!chart) continue;
    const total = chart.bars.reduce((sum, bar) => sum + bar.value, 0);
    expect(chart.label).toContain(String(total));
    const counts = chart.bars.map((bar) => bar.value);
    const results = review.compatibility.table?.rows
      .flatMap(
        (row) =>
          row.cells?.map((cell) =>
            typeof cell === "object" ? cell.text : cell,
          ) ?? [],
      )
      .join(" ");
    if (id === "photocraft") continue; // Checked against the individual PSDs below.
    if (id === "calendar") {
      expect(review.snag).toContain("rejected all four");
      expect(counts).toEqual([0, 4]);
    } else if (id === "notecraft") {
      expect(results).toContain("two of five notebooks");
      expect(counts).toEqual([3, 2]);
    } else if (id === "materialcraft") {
      expect(results).toContain("7 of 12 kept our change, 4 looked right");
      expect(counts).toEqual([4, 8]);
    } else if (id === "figcraft") {
      expect(results).toContain("19 of 21 imported");
      expect(results).toContain("5 of 19 matched");
      expect(counts).toEqual([5, 14, 2]);
    } else {
      const part = id === "lightcraft" ? counts[1] : counts[0];
      expect(results, id).toContain(part + " of " + total);
      if (id === "vectorcraft") expect(counts).toEqual([11, 1, 8]);
      if (id === "pdfcraft") expect(counts).toEqual([10, 7, 6]);
    }
  }
});
it("shows the file results of the PhotoCraft review", () => {
  const { chart } = sampleOf("photocraft");
  if (!chart) throw new Error("Missing PSD results");
  const files = chart.bars.map(({ value }) => value);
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
  // oracle-change: OpenPencil now has a sample. Mail still lacks a second part.
  ["mail", "en-US"],
  ["openpencil", "fr-FR"],
  ["figcraft", "fr-FR"],
])("leaves %s in %s as it was", (id, locale) => {
  language.locale = locale;
  const name = open(id);
  expect(
    screen.queryByRole("link", { name: reviewSampleCopy.more(name) }),
  ).toBeNull();
});
