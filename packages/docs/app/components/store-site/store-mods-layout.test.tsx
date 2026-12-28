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

/** Up to four large, and past four mods every other one as a compact row. */
function expectFourLarge(page: ParentNode, list: readonly Mod[]) {
  const ids = list.map((mod) => "mod-" + mod.id);
  const shown = (kind: string) =>
    [...page.querySelectorAll(`[data-mods=${kind}] > *`)].filter((item) =>
      ids.includes(item.id),
    );
  const all = [...page.querySelectorAll('[id^="mod-"]')]
    .map((item) => item.id)
    .filter((id) => ids.includes(id));
  expect(all.sort()).toEqual(ids.sort());
  const large = shown("large");
  const rows = shown("rows");
  expect(large.length).toBeLessThanOrEqual(4);
  // oracle-change: A review shows one mod's video above the list, so one fewer can be large there.
  const example = page.querySelectorAll("[data-mod-example]").length;
  expect(large.length).toBeGreaterThanOrEqual(
    list.length > 4 ? 4 - example : 0,
  );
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
  const names = [...page.querySelectorAll("[data-mods] > *")].flatMap((item) =>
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

it.each(storeApps)("shows up to four large mods on $id's page", (app) => {
  const container = show(<AppDetail app={app} />);
  const list = modsForApp(app.id);
  expectFourLarge(container, list);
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

it.each(reviews)("shows up to four large mods in the $id review", (review) => {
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
  expectFourLarge(container, mods.filter(isReleasedMod));
  for (const mod of mods.filter((item) => !isReleasedMod(item))) {
    expect(container.querySelector("#mod-" + mod.id)).toBeNull();
  }
});

it.each(alternatives)(
  "shows up to four large mods per app in the $slug guide",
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
    for (const host of hosts) {
      const list = page.tasks.flatMap(({ mod }) =>
        mod.app === host ? [mod] : [],
      );
      // One app shows at a time, behind a button with its name.
      const name = storeApps.find(({ id }) => id === host)?.name;
      const shelf = container.querySelector("#editor-mods")?.closest("section");
      const button = [
        ...(shelf?.querySelectorAll("button[aria-pressed]") ?? []),
      ].find((item) => item.textContent === name);
      if (hosts.length > 1) {
        assert(button);
        fireEvent.click(button);
      }
      expectFourLarge(container, list);
      if (list.length > 4)
        expectSameOrder(container, list, path, "Mods for " + name);
    }
  },
);

it.each(publicMods.filter((mod) => mostMods(mod.app)))(
  "shows up to four large mods beside $id",
  (mod) => {
    expectFourLarge(
      show(<ModHost mod={mod} />),
      modsForApp(mod.app).filter((item) => item !== mod),
    );
  },
);
