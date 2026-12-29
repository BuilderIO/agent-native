// @vitest-environment jsdom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, fireEvent, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, assert, expect, it } from "vitest";

import { docsI18nCatalog, loadDocsMessages } from "../../i18n";
import { buildAlternativesPages } from "../../lib/alternatives-pages.server";
import { loader as loadGuide } from "../../routes/apps.alternatives.$slug";
import { loader as loadReview } from "../../routes/apps.reviews.$slug";
import { reviews } from "./guides";
import { StoreAlternatives } from "./store-alternatives";
import { alternatives } from "./store-alternatives-data";
import { AppDetail } from "./store-apps";
import { apps, storeApps } from "./store-content";
import { ModHost } from "./store-mods";
import {
  isReleasedMod,
  type Mod,
  modsForApp,
  publicMods,
} from "./store-mods-data";
import { modName } from "./store-mods-text";
import { buildStorePages } from "./store-pages";
import { StoreReview } from "./store-review";

const siteUrl = "https://www.agent-native.com";
afterEach(cleanup);

const show = (page: ReactNode) =>
  render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>{page}</MemoryRouter>
    </AgentNativeI18nProvider>,
  ).container;

/** Up to two large, and past two mods every other one as a compact row. */
function expectTwoLarge(
  page: ParentNode,
  list: readonly Mod[],
  expectedFeatures?: number,
) {
  const ids = list.map((mod) => "mod-" + mod.id);
  // oracle-change: The scrolling list wraps each compact row in a list item.
  const shown = (kind: string) =>
    [...page.querySelectorAll(`[data-mods=${kind}] [id^="mod-"]`)].filter(
      (item) => ids.includes(item.id),
    );
  const all = [...page.querySelectorAll('[id^="mod-"]')]
    .map((item) => item.id)
    .filter((id) => ids.includes(id));
  expect(all.sort()).toEqual(ids.sort());
  const large = shown("large");
  const rows = shown("rows");
  expect(large.length).toBeLessThanOrEqual(2);
  // oracle-change: The two featured mods lead. Smaller lists can use compact rows to avoid repeating media.
  const expectedLarge =
    expectedFeatures ?? (list.length > 2 ? 2 : list.length - rows.length);
  expect(large).toHaveLength(expectedLarge);
  // oracle-change: The mods that were icons are rows with a name, a summary and a button.
  expect(rows).toHaveLength(list.length - large.length);
  for (const row of rows) {
    expect(row.getAttribute("href")).toBeTruthy();
    expect(row.querySelectorAll("[data-card-action]")).toHaveLength(1);
    expect(row.querySelector("video")).toBeNull();
  }
}

const markdownPages = [
  ...buildStorePages(undefined),
  ...buildAlternativesPages(undefined),
];

/** The Markdown copy lists the large mods first, then the rows. */
function expectSameOrder(
  page: ParentNode,
  list: readonly Mod[],
  path: string,
  heading: string,
) {
  // oracle-change: Include items in the horizontal list in the order comparison.
  const names = [...page.querySelectorAll('[data-mods] [id^="mod-"]')].flatMap(
    (item) =>
      list
        .filter((mod) => item.id === "mod-" + mod.id)
        .map(({ id }) => modName(id)),
  );
  const markdown = markdownPages.find((entry) => entry.path === path)?.markdown;
  const bullets = markdown
    ?.split("\n## " + heading + "\n")[1]
    ?.split("\n")
    .filter((line) => line.startsWith("- "))
    .slice(0, list.length)
    .map((line) => line.replace(/^- \[?/, "").split(/\]\(| · /)[0]);
  expect(bullets).toEqual(names);
}

const mostMods = (id: string) => modsForApp(id).length > 4;

it("has apps on both sides of the limit", () => {
  const counts = storeApps.map(({ id }) => modsForApp(id).length);
  expect(counts).toContain(1);
  expect(counts).toContain(4);
  expect(Math.max(...counts)).toBeGreaterThan(4);
});

it.each(storeApps)("shows up to two large mods on $id's page", (app) => {
  const container = show(<AppDetail app={app} />);
  const list = modsForApp(app.id);
  expectTwoLarge(container, list);
  if (mostMods(app.id))
    expectSameOrder(container, list, `/apps/store/${app.id}/`, "Mods");
});

it.each(["lapce", "codeedit", "mailspring", "chrome-devtools", "storybook"])(
  "shows German mod names on the %s Store page",
  async (id) => {
    const app = apps.find((entry) => entry.id === id);
    assert(app);
    const messages = await loadDocsMessages("de-DE");
    assert(messages);
    const { container } = render(
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale="de-DE"
        initialMessages={messages}
      >
        <MemoryRouter initialEntries={["/de-de/apps/store/" + id + "/"]}>
          <AppDetail app={app} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
    const mods = modsForApp(id);
    expect(mods.length).toBeGreaterThan(0);
    for (const mod of mods) {
      const label = messages.store.modNames[mod.id];
      expect(label).not.toEqual(modName(mod.id));
      expect(container.querySelector("#mod-" + mod.id)?.textContent).toContain(
        label,
      );
    }
  },
);

it.each(reviews)("shows up to two large mods in the $id review", (review) => {
  const report = loadReview({
    params: { slug: review.id },
    request: new Request(siteUrl + review.path),
  });
  assert("score" in report);
  const { questions, ...props } = report;
  const container = show(
    <StoreReview {...props} {...(questions && { questions })} />,
  );
  const mods = modsForApp(review.id);
  // oracle-change: Reviews omit withdrawn mods and mods for paused apps.
  // oracle-change: Calendar already shows Conflict preview in the review. Meeting briefs has no footage.
  expectTwoLarge(
    container,
    mods.filter(isReleasedMod),
    review.id === "calendar" ? 1 : undefined,
  );
  for (const mod of mods.filter((item) => !isReleasedMod(item))) {
    expect(container.querySelector("#mod-" + mod.id)).toBeNull();
  }
});

it.each(alternatives)(
  "keeps two featured slots independent of the compact filters in the $slug guide",
  async ({ slug, path }) => {
    // oracle-change: The browser gets copies of the page's mods, so the test uses copies too.
    const page = structuredClone(
      await loadGuide({
        params: { slug },
        request: new Request(siteUrl + path),
      }),
    );
    assert("tasks" in page);
    const container = show(<StoreAlternatives page={page} />);
    const hosts = [...new Set(page.tasks.map(({ mod }) => mod.app))];
    const shelf = container.querySelector("#editor-mods")?.closest("section");
    // oracle-change: Before any click, every available mod appears exactly once across the mixed shelf.
    const mixed = [...(shelf?.querySelectorAll('[id^="mod-"]') ?? [])].map(
      (el) => el.id,
    );
    expect(mixed.sort()).toEqual(
      page.tasks.map(({ mod }) => "mod-" + mod.id).sort(),
    );
    // oracle-change: Compare all hosts together, then filter only the mods left after featuring.
    const featured = () =>
      [...(shelf?.querySelectorAll('[data-mods="large"] article') ?? [])].map(
        (el) => el.id,
      );
    const initial = featured();
    expectTwoLarge(
      container,
      page.tasks.map(({ mod }) => mod),
    );
    const remaining = page.tasks.filter(
      ({ mod }) => !initial.includes("mod-" + mod.id),
    );
    const buttons = [
      ...(shelf?.querySelectorAll("button[aria-pressed]") ?? []),
    ];
    const count = new Set(remaining.map(({ mod }) => mod.app)).size;
    expect(buttons).toHaveLength(count > 1 ? count + 1 : 0);
    for (const host of hosts) {
      const list = page.tasks.flatMap(({ mod }) =>
        mod.app === host ? [mod] : [],
      );
      const name = storeApps.find(({ id }) => id === host)?.name;
      if (list.length > 2)
        expectSameOrder(container, list, path, "Mods for " + name);
    }
    for (const button of buttons.slice(1)) {
      fireEvent.click(button);
      expect(featured()).toEqual(initial);
      const expected = remaining.filter(
        ({ host }) => host === button.textContent,
      );
      expect(expected.length).toBeGreaterThan(0);
      const visible = [
        ...(shelf?.querySelectorAll('[data-mods="rows"] [id^="mod-"]') ?? []),
      ].map((el) => el.id);
      expect(visible.sort()).toEqual(
        expected.map(({ mod }) => "mod-" + mod.id).sort(),
      );
    }
  },
);

it.each(publicMods.filter((mod) => mostMods(mod.app)))(
  "shows up to two large mods beside $id",
  (mod) => {
    expectTwoLarge(
      show(<ModHost mod={mod} />),
      modsForApp(mod.app).filter((item) => item !== mod),
    );
  },
);
