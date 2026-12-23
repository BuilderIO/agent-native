// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { benchmarkRows } from "../../lib/store-report.server";
import { benchmarkHref } from "./benchmark-pages";
import { heldApps, heldMarkdown } from "./held-ranking";
import { HeldBenchmarks } from "./store-benchmarks-held";

afterEach(cleanup);

const show = () =>
  render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>
        <HeldBenchmarks />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );

it("keeps the published scores, places and weights", () => {
  const view = show();
  const text = view.container.textContent;
  expect(text).toContain("So far that’s 2 of these 15.");
  expect(text).not.toContain("“so far”");
  expect(
    view
      .getAllByRole("slider")
      .map((slider) => (slider as HTMLInputElement).valueAsNumber),
  ).toEqual([40, 20, 20, 10, 10]);
  for (const name of [
    "DBeaver, DataGrip, Overall 91.9, Features A · 92.9/100, Compatibility Doesn’t apply, Performance A · 100/100, Development A · 100/100, User feedback C · 64/100",
    "PhotoCraft, Adobe Photoshop, Overall 77.7, Features C · 72.2/100, Compatibility B · 77.3/100, Performance B · 83/100, Development A · 100/100, User feedback C · 67.5/100",
  ])
    expect(view.getByRole("link", { name })).toBeTruthy();
  const lines = heldMarkdown().filter((line) => line.startsWith("- ["));
  expect(lines).toHaveLength(15);
  expect(lines[0]).toContain("Overall · A · 91.9/100; Features · A · 92.9/100");
  expect(lines[1]).toContain("Overall · B · 77.7/100; Features · C · 72.2/100");
  expect(
    lines.filter((line) => line.includes("Overall · Not yet graded")),
  ).toHaveLength(13);
});

it("links every app to the page that has its grades now", () => {
  const view = show();
  const rows = benchmarkRows();
  for (const app of heldApps) {
    // The app is still compared with the same original there.
    expect(rows.find(({ id }) => id === app.id)?.slug).toBe(app.slug);
    expect(
      view
        .getAllByRole("link")
        .filter((link) => link.getAttribute("href") === benchmarkHref(app))
        .length,
    ).toBeGreaterThan(0);
  }
});

it("filters by category and moves the weights", () => {
  const view = show();
  fireEvent.click(view.getByRole("button", { name: "Creative" }));
  expect(view.container.textContent).toContain("So far that’s 1 of these 4.");
  expect(view.queryByRole("link", { name: /^DBeaver/ })).toBeNull();
  fireEvent.change(view.getByRole("slider", { name: "Development" }), {
    target: { value: "100" },
  });
  expect(
    view.getByRole("link", { name: /^PhotoCraft, .*Overall 100,/ }),
  ).toBeTruthy();
});
