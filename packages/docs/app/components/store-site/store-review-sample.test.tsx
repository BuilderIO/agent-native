// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { figmaTrial } from "./guides/figma-performance";
import { AppDetail } from "./store-apps";
import { storeApps } from "./store-content";
import { psdGrade } from "./store-file-fidelity";
import { featureReport } from "./store-photo-report-data";
import { reviewSampleCopy, reviewSamples } from "./store-review-samples";

const language = vi.hoisted(() => ({ locale: "en-US" }));
vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => language,
  useT: () => (key: string) => key,
}));
afterEach(() => {
  cleanup();
  language.locale = "en-US";
});

function sampleOf(id: string) {
  const sample = reviewSamples[id];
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

const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ??
  Number.NaN;

it.each([
  ["figcraft", "figma"],
  ["photocraft", "photoshop"],
])("shows the same feature support for %s as its review", (id, slug) => {
  const report = featureReport(slug, id);
  const { apps, features } = sampleOf(id);
  const expected = features.map((feature) => {
    const row = report?.rows.find((entry) => entry.id === feature.id);
    return {
      name: row?.name,
      values: apps.map((app) => row?.values[report?.apps.indexOf(app) ?? -1]),
    };
  });
  expect(features.map(({ name, values }) => ({ name, values }))).toEqual(
    expected,
  );
});

it("shows the times and file results of the reviews", () => {
  const times = sampleOf("figcraft").chart.groups.map(({ bars }) =>
    bars.map(({ value }) => value),
  );
  const [app, peer] = figmaTrial.runs;
  expect(times).toEqual(
    app?.tasks.map(({ ms }, i) =>
      [ms, peer?.tasks[i]?.ms ?? []].map((runs) =>
        Number((median(runs) / 1000).toFixed(1)),
      ),
    ),
  );
  const files = sampleOf("photocraft").chart.groups.flatMap(({ bars }) =>
    bars.map(({ value }) => value),
  );
  expect(files.reduce((sum, value) => sum + value, 0)).toBe(psdGrade.total);
  expect(files.at(-1)).toBe(psdGrade.total - psdGrade.passed);
});

it.each(Object.keys(reviewSamples))(
  "links %s to its full review from About and the sample",
  (id) => {
    const name = open(id);
    const paths = [reviewSampleCopy.link(name), reviewSampleCopy.explore].map(
      (label) => screen.getByRole("link", { name: label }).getAttribute("href"),
    );
    expect(paths).toEqual([`/apps/reviews/${id}/`, `/apps/reviews/${id}/`]);
  },
);

it.each([
  ["openpencil", "en-US"],
  ["figcraft", "fr-FR"],
])("leaves %s in %s as it was", (id, locale) => {
  language.locale = locale;
  open(id);
  expect(
    screen.queryByRole("link", { name: reviewSampleCopy.explore }),
  ).toBeNull();
});
