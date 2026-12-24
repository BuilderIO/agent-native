// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, assert, expect, it, onTestFinished, vi } from "vitest";

import { ShellSettledProvider } from "../../shell-ready";
import { appGroups } from "./store-content";
import { hasModDetail } from "./store-mod-details";
import { hostApp } from "./store-mod-hosts";
import { ModsBrowser, ReviewMods, StoreMods } from "./store-mods";
import { modName } from "./store-mods-copy";
import {
  everydayMods,
  mods,
  modsForApp,
  modsInGroup,
  type Mod,
} from "./store-mods-data";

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
        action={() => null}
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
  // oracle-change: compact rows now carry the same ids, so only cards in divs are promos.
  for (const wrapper of container.querySelectorAll('div[id^="mod-"]')) {
    const parent = wrapper.parentElement;
    if (!parent) throw new Error("Promo tile without a grid");
    grids.set(parent, [
      ...(grids.get(parent) ?? []),
      wrapper.id.replace("mod-", ""),
    ]);
  }
  return [...grids.values()];
}

// oracle-change: each shelf leads with a mod from the everyday list.
// oracle-change: the default Mods page now has one Discover-style shelf per category instead of seven showcase pairs between app lists.
it("shelves every mod once under its app's Store category", () => {
  const { container } = browser({});
  expectEachModOnce(container, mods);
  const shelves = [...container.querySelectorAll("section section")];
  expect(shelves.map((shelf) => shelf.getAttribute("aria-labelledby"))).toEqual(
    appGroups.map(({ id }) => "category-" + id),
  );
  for (const [index, { id }] of appGroups.entries()) {
    const shelf = shelves.at(index);
    if (!shelf) throw new Error("Missing the " + id + " shelf");
    const list = modsInGroup(id);
    const cards = [...shelf.querySelectorAll('div[id^="mod-"]')];
    const rows = [...shelf.querySelectorAll('ul a[id^="mod-"]')];
    expect(cards).toHaveLength(2);
    for (const card of cards)
      expect(everydayMods.some((mod) => card.id === "mod-" + mod.id)).toBe(
        true,
      );
    expect([...cards, ...rows].map((item) => item.id).sort()).toEqual(
      list.map((mod) => "mod-" + mod.id).sort(),
    );
    for (const row of rows) {
      const mod = list.find((item) => row.id === "mod-" + item.id);
      const app = mod && hostApp(mod.app);
      assert(app);
      expect(row.textContent).toContain(app.name + " · ");
    }
  }
});

it("never pairs two cards from the same app or with the same name", () => {
  const { container } = render(
    <ShellSettledProvider value={true}>
      <MemoryRouter>
        <ModsBrowser
          term=""
          selected={undefined}
          appId="all"
          action={() => null}
        />
      </MemoryRouter>
    </ShellSettledProvider>,
  );
  const pairs = promoPairs(container).map((ids) =>
    mods.filter((mod) => ids.includes(mod.id)),
  );
  expect(pairs).toHaveLength(appGroups.length);
  for (const pair of pairs)
    expect(new Set(pair.map((mod) => modName(mod.id))).size).toBe(2);
  for (const pair of pairs.slice(0, -1))
    expect(new Set(pair.map((mod) => mod.app)).size).toBe(2);
});

it("marks Linux-only mods in a review", () => {
  for (const [appId, count] of [
    ["immich", modsForApp("immich").length],
    ["squoosh", 0],
  ] as const) {
    const { queryAllByText } = render(
      <MemoryRouter>
        <ReviewMods appId={appId} />
      </MemoryRouter>,
    );
    expect(queryAllByText("Get mod")).toHaveLength(modsForApp(appId).length);
    expect(queryAllByText("Linux only")).toHaveLength(count);
    cleanup();
  }
});

it("marks a linked mod in its row", () => {
  onTestFinished(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
  });
  const scroll = vi.fn();
  HTMLElement.prototype.scrollIntoView = scroll;
  const { container } = render(
    <MemoryRouter initialEntries={["/apps/mods/#mod-jspaint-tile-preview"]}>
      <ModsBrowser
        term=""
        selected={undefined}
        appId="all"
        action={() => null}
      />
    </MemoryRouter>,
  );
  const marked = [...container.querySelectorAll("[data-highlighted]")];
  expect(marked.map((item) => item.id)).toEqual(["mod-jspaint-tile-preview"]);
  expect(marked[0]?.closest("ul")).toBeTruthy();
  expect(scroll.mock.contexts).toEqual(marked);
});

it("renders the complete unique default listing on the server", () => {
  const html = renderToString(
    <MemoryRouter>
      <ModsBrowser
        term=""
        selected={undefined}
        appId="all"
        action={() => null}
      />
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
    // oracle-change: Count cards by their poster; a row that plays a clip is a div too.
    const items = [...container.querySelectorAll('[id^="mod-"]')];
    const cards = items.filter((item) => item.querySelector(".store-poster"));
    expect(cards).toHaveLength(featured);
    expect(items.length - cards.length).toBe(
      list.length - featured - Number(Boolean(current)),
    );
    unmount();
  }
});
