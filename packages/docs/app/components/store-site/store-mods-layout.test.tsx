// @vitest-environment jsdom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, fireEvent, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, assert, expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { loader as loadGuide } from "../../routes/apps.alternatives.$slug";
import { loader as loadReview } from "../../routes/apps.reviews.$slug";
import { reviews } from "./guides";
import { StoreAlternatives } from "./store-alternatives";
import { alternatives } from "./store-alternatives-data";
import { AppDetail } from "./store-apps";
import { storeApps } from "./store-content";
import { ModHost } from "./store-mods";
import { type Mod, modsForApp, publicMods } from "./store-mods-data";
import { StoreReview } from "./store-review";

const siteUrl = "https://www.agent-native.com";
afterEach(cleanup);

const show = (page: ReactNode) =>
  render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>{page}</MemoryRouter>
    </AgentNativeI18nProvider>,
  ).container;

/** Up to four large, and past four mods every other one as a named icon. */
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
  const icons = shown("icons");
  expect(large.length).toBeLessThanOrEqual(4);
  expect(icons).toHaveLength(Math.max(0, list.length - 4));
  if (list.length > 4) expect(large).toHaveLength(4);
  for (const icon of icons) {
    expect(icon.querySelectorAll("img")).toHaveLength(1);
    expect(icon.querySelector("a[href]")?.textContent).not.toBe("");
  }
}

const mostMods = (id: string) => modsForApp(id).length > 4;

it("has apps on both sides of the limit", () => {
  const counts = storeApps.map(({ id }) => modsForApp(id).length);
  expect(counts).toContain(1);
  expect(counts).toContain(4);
  expect(Math.max(...counts)).toBeGreaterThan(4);
});

it.each(storeApps)("shows up to four large mods on $id's page", (app) => {
  expectFourLarge(show(<AppDetail app={app} />), modsForApp(app.id));
});

it.each(reviews)("shows up to four large mods in the $id review", (review) => {
  const report = loadReview({
    params: { slug: review.id },
    request: new Request(siteUrl + review.path),
  });
  assert("score" in report);
  expectFourLarge(show(<StoreReview {...report} />), modsForApp(review.id));
});

it.each(alternatives)(
  "shows up to four large mods per app in the $slug guide",
  async ({ slug, path }) => {
    const page = await loadGuide({
      params: { slug },
      request: new Request(siteUrl + path),
    });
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
