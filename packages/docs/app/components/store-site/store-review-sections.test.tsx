// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, assert, expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { reviewReport } from "../../lib/store-review.server";
import { reviewFor, reviews } from "./guides";
import type { AppGuide } from "./guides/types";
import { StoreReview } from "./store-review";

afterEach(cleanup);

/** The grades in the table and beside the sections’ headings, by section. */
function grades(review: AppGuide) {
  const { container } = render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>
        <StoreReview {...reviewReport(review)} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  const table = container.querySelector("[role=region] > table");
  const row = table?.querySelector("tbody tr");
  assert(table && row);
  const columns = [...table.querySelectorAll("thead th")].map(
    (column) => column.textContent,
  );
  const sections = [
    ["Features", "#matrix"],
    ["Compatibility", "#file-compatibility"],
    ["Performance", "#performance"],
  ].flatMap(([column = "", id = ""]) => {
    const section = container.querySelector(id);
    return section ? [{ column, section }] : [];
  });
  return {
    table: sections.map(({ column }) => {
      // The RAW-only guide names its Compatibility column after what it tested.
      const header =
        column === "Compatibility" && columns.includes("RAW support")
          ? "RAW support"
          : column;
      const cell = [...row.children].at(columns.indexOf(header));
      // The link holds the grade. The panel after it explains the grade.
      const shown = cell?.querySelector("a") ?? cell;
      return [column, shown?.querySelector(".tabular-nums")?.textContent];
    }),
    headings: sections.map(({ column, section }) => [
      column,
      section.querySelector("h2 + .tabular-nums")?.textContent,
    ]),
  };
}

it.each(reviews)(
  "shows the table’s grades beside the $name review’s headings",
  (review) => {
    const { table, headings } = grades(review);
    // oracle-change: T3 and OpenCode grade saved files, not switching workflows.
    const unlettered =
      review.id === "opencode" || review.id === "t3" ? "Compatibility" : "";
    expect(headings).toEqual(
      table.map(([column, grade]) => [
        column,
        column === unlettered ? undefined : grade,
      ]),
    );
  },
);

it("shows Brave story breaks as separate paragraphs", () => {
  const brave = reviewFor("brave");
  assert(brave);
  const { container } = render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>
        <StoreReview {...reviewReport(brave)} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  const paragraphs = [...container.querySelectorAll("p")].map(
    (node) => node.textContent,
  );
  const separate = (first: string, second: string) =>
    paragraphs.some((text) => text.includes(first)) &&
    paragraphs.some((text) => text.includes(second)) &&
    !paragraphs.some((text) => text.includes(first) && text.includes(second));
  expect(
    separate(
      "nothing extra to install",
      "You may still see ads on Brave’s own start page",
    ),
  ).toBe(true);
  expect(
    separate(
      "Last updated December 2026",
      // oracle-change: Brave’s bookmark import is now tested.
      "We tried importing bookmarks",
    ),
  ).toBe(true);
});

it("shows Brave’s Performance grade beside the heading", () => {
  const brave = reviewFor("brave");
  assert(brave);
  const { headings } = grades(brave);
  expect(headings).toContainEqual([
    "Performance",
    expect.stringMatching(/^[A-D][\d.]+$/),
  ]);
});

it("keeps T3’s saved-file score in the table only", () => {
  const t3 = reviewFor("t3");
  assert(t3);
  const { table, headings } = grades(t3);
  expect(table).toContainEqual(["Compatibility", "A100"]);
  expect(headings).toContainEqual(["Compatibility", undefined]);
});

it("shows T3’s first project step alongside the project picker", () => {
  const t3 = reviewFor("t3");
  assert(t3);
  const { container } = render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>
        <StoreReview {...reviewReport(t3)} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  expect(container.textContent).toContain(
    "Open the same Git folder in T3 Code, choose an agent and send a small task.",
  );
  expect(
    container.querySelector('img[src*="t3-existing-project"]'),
  ).toBeTruthy();
});
