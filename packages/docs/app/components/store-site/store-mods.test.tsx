// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { hasModDetail } from "./store-mod-details";
import { ModsBrowser, StoreMods } from "./store-mods";
import { mods, modsForApp, showcasePairs, type Mod } from "./store-mods-data";

vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => ({ locale: "en-US" }),
  useT: () => (key: string, options?: { defaultValue?: string }) =>
    options?.defaultValue ?? key,
}));
afterEach(cleanup);

function modHref(mod: Mod) {
  return hasModDetail(mod)
    ? "/apps/mods/" + mod.id + "/"
    : "/apps/?tab=mods&mod=" + mod.id;
}

function browser(props: {
  term?: string;
  selected?: Mod;
  appId?: Mod["app"] | "all";
}) {
  return render(
    <MemoryRouter>
      <ModsBrowser
        term={props.term ?? ""}
        selected={props.selected}
        appId={props.appId ?? "all"}
      />
    </MemoryRouter>,
  );
}

function hrefCounts(container: HTMLElement) {
  const counts = new Map<string, number>();
  for (const link of container.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    const href = link.getAttribute("href") ?? "";
    counts.set(href, (counts.get(href) ?? 0) + 1);
  }
  return counts;
}

function expectEachModOnce(container: HTMLElement, list: readonly Mod[]) {
  const counts = hrefCounts(container);
  for (const mod of list) expect(counts.get(modHref(mod))).toBe(1);
}

function promoPairs(container: HTMLElement) {
  const grids = new Map<Element, string[]>();
  for (const wrapper of container.querySelectorAll('[id^="mod-"]')) {
    const parent = wrapper.parentElement;
    if (!parent) throw new Error("Promo tile without a grid");
    grids.set(parent, [
      ...(grids.get(parent) ?? []),
      wrapper.id.replace("mod-", ""),
    ]);
  }
  return [...grids.values()];
}

it("intersperses large screenshot pairs through the default Mods page", () => {
  const { container } = browser({});
  expectEachModOnce(container, mods);
  expect(promoPairs(container)).toEqual(showcasePairs.map((pair) => [...pair]));
  for (const wrapper of container.querySelectorAll('[id^="mod-"]')) {
    const link = wrapper.querySelector<HTMLAnchorElement>("a[href]");
    expect(link?.getAttribute("href")?.includes(wrapper.id.slice(4))).toBe(
      true,
    );
    expect(link?.tabIndex).toBeGreaterThanOrEqual(0);
    expect(
      wrapper.querySelector('img[src*="/store-preview/mods/"]'),
    ).toBeTruthy();
  }
  const grids = [...container.querySelectorAll('[id^="mod-"]:first-child')];
  // oracle-change: Desktop interleaves seven pairs, including both ComfyUI workflows.
  expect(grids).toHaveLength(7);
  for (const grid of grids) {
    expect(grid.parentElement?.nextElementSibling?.tagName).toBe("SECTION");
  }
});

it("renders the complete unique default listing on the server", () => {
  const html = renderToString(
    <MemoryRouter>
      <ModsBrowser term="" selected={undefined} appId="all" />
    </MemoryRouter>,
  ).replaceAll("&amp;", "&");
  for (const mod of mods) {
    expect(html.split('href="' + modHref(mod) + '"')).toHaveLength(2);
  }
});

it.each(["mail", "calendar", "clips", "design"] as const)(
  "lists every %s mod without promoting it in the Store",
  (appId) => {
    const { container } = browser({ appId });
    expectEachModOnce(container, modsForApp(appId));
    expect(promoPairs(container)).toEqual([]);
  },
);

it("keeps a single app filter to its own mods without interspersed pairs", () => {
  const list = modsForApp("figcraft");
  const { container } = browser({ appId: "figcraft" });
  expectEachModOnce(container, list);
  expect(promoPairs(container).length).toBeLessThanOrEqual(1);
  const foreign = mods.filter((mod) => mod.app !== "figcraft");
  const counts = hrefCounts(container);
  for (const mod of foreign) expect(counts.get(modHref(mod)) ?? 0).toBe(0);
});

it("keeps search compact and suggests only siblings below the selected mod", () => {
  const search = browser({ term: "sidebar" });
  expect(promoPairs(search.container)).toEqual([]);
  const squoosh = modsForApp("squoosh");
  const selected = squoosh.find(
    (mod) => mod.id === "squoosh-batch-compression",
  );
  if (!selected) throw new Error("Missing Squoosh showcase mod");
  search.unmount();
  const { container } = browser({ selected, appId: "squoosh" });
  expect(container.querySelector("article")).toBeTruthy();
  // oracle-change: Show a short shelf of other Squoosh mods after the selection.
  const related = container.querySelector("#mods");
  expect(related?.querySelectorAll('[id^="mod-"]').length).toBeGreaterThan(0);
  expect(related?.querySelector("#mod-" + selected.id)).toBeNull();
  for (const card of related?.querySelectorAll('[id^="mod-"]') ?? []) {
    expect(squoosh.some((mod) => card.id === "mod-" + mod.id)).toBe(true);
  }
});

// oracle-change: App pages have two lead cards and screenshot rows. Mod detail pages retain four suggestions.
it("keeps every OpenPencil mod reachable on app and mod pages", () => {
  const list = modsForApp("openpencil");
  const selected = list.find((mod) => mod.id === "openpencil-remap-fonts");
  if (!selected) throw new Error("Missing Remap fonts");
  for (const current of [undefined, selected]) {
    const { container, unmount } = render(
      <MemoryRouter>
        <StoreMods appId="openpencil" {...(current ? { current } : {})} />
      </MemoryRouter>,
    );
    expectEachModOnce(
      container,
      list.filter((mod) => mod !== current),
    );
    const featured = current ? 4 : 2;
    expect(container.querySelectorAll('div[id^="mod-"]')).toHaveLength(
      featured,
    );
    expect(container.querySelectorAll('a[id^="mod-"]')).toHaveLength(
      list.length - featured - Number(Boolean(current)),
    );
    unmount();
  }
});
