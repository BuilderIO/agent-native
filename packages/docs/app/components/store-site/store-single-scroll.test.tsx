// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { AppDetail } from "./store-apps";
import { apps } from "./store-content";
import { modsForApp } from "./store-mods-data";

vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => ({ locale: "en-US" }),
  useT: () => (key: string, options?: { defaultValue?: string }) =>
    options?.defaultValue ?? key,
}));
afterEach(cleanup);

function renderApp(id: string) {
  const app = apps.find((entry) => entry.id === id);
  if (!app) throw new Error("Missing app " + id);
  return render(
    <MemoryRouter>
      <AppDetail app={app} />
    </MemoryRouter>,
  );
}

const follows = (a: Element, b: Element) =>
  !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

it("renders Overview then Mods on one page with a sticky anchor bar", () => {
  const { container } = renderApp("dbeaver");
  const nav = container.querySelector("nav");
  const overview = container.querySelector("#overview");
  const mods = container.querySelector("#mods");
  if (!nav || !overview || !mods) throw new Error("Missing section");
  expect(nav.className).toContain("sticky");
  expect(
    Array.from(nav.querySelectorAll("a"), (a) => a.getAttribute("href")),
  ).toEqual(["#overview", "#mods"]);
  expect(follows(overview, nav)).toBe(true);
  expect(follows(nav, mods)).toBe(true);
});

it("lists promo tile mods before compact rows and never repeats installs copy", () => {
  const { container } = renderApp("dbeaver");
  const ordered = Array.from(
    container.querySelectorAll("#mods [id^='mod-']"),
    (node) => node.id.slice(4),
  );
  expect(ordered.slice().sort()).toEqual(
    modsForApp("dbeaver")
      .map((mod) => mod.id)
      .sort(),
  );
  // oracle-change: an app leads with one pair of large cards, however many mods have a picture.
  const cards = Array.from(
    container.querySelectorAll("#mods [id^='mod-']:has(.store-poster)"),
    (node) => node.id.slice(4),
  );
  expect(cards).toHaveLength(2);
  expect(ordered.slice(0, 2)).toEqual(cards);
  expect(ordered.length).toBeGreaterThan(2);
  const details = container.querySelectorAll(
    "#mods [id^='mod-'] [data-listing-details]",
  );
  expect(details).toHaveLength(ordered.length);
  expect(new Set(Array.from(details, (row) => row.className)).size).toBe(1);
  expect(container.textContent).not.toMatch(/Installs .* first/);
});

it("skips the bar for apps without mods", () => {
  const app = apps.find((entry) => !modsForApp(entry.id).length);
  if (!app) return;
  const { container } = renderApp(app.id);
  expect(container.querySelector("nav a[href='#mods']")).toBeNull();
});
