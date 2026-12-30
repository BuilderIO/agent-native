// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";

import storeModOrder from "../../../../mods/desktop/store/store-mod-order.json";
import { appGroups } from "./store-content";
import { guideModSelection, modsInOrder } from "./store-mod-order";
import { ModsBrowser, ReviewMods, StoreMods } from "./store-mods";
import {
  modImage,
  mods,
  modsForApp,
  modsInGroup,
  modVideo,
  publicMods,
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
  return "/apps/mods/" + mod.id + "/";
}

function browser(props: { term?: string; appId?: Mod["app"] | "all" }) {
  return render(
    <MemoryRouter>
      <ModsBrowser term={props.term ?? ""} appId={props.appId ?? "all"} />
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

// oracle-change: one list holds every mod once, by category and then by app, instead of shelves with a random pair.
it("lists every public mod once under its category and app", () => {
  const { container } = browser({});
  expectEachModOnce(container, publicMods);
  const shelves = [
    ...container.querySelectorAll('section[aria-labelledby^="category-"]'),
  ];
  expect(shelves.map((shelf) => shelf.getAttribute("aria-labelledby"))).toEqual(
    appGroups.map(({ id }) => "category-" + id),
  );
  for (const [index, { id }] of appGroups.entries()) {
    const listed = [
      ...(shelves[index]?.querySelectorAll('[id^="mod-"]') ?? []),
    ].map((item) => item.id);
    expect(listed.sort()).toEqual(
      modsInGroup(id)
        .map((mod) => "mod-" + mod.id)
        .sort(),
    );
  }
});

it("leaves out the mods of retired apps", () => {
  const { container } = browser({});
  expect(publicMods.length).toBeLessThan(mods.length);
  expect(container.querySelector('[id^="mod-mailspring-"]')).toBeNull();
});

it("gives two large cards to each app with four or more mods, clips first", () => {
  const { container } = browser({});
  const pairs = promoPairs(container);
  const large = [...new Set(publicMods.map((mod) => mod.app))].filter(
    (app) => modsForApp(app).length >= 4,
  );
  expect(large).toContain("mail");
  expect(
    pairs.map((ids) => mods.find((mod) => mod.id === ids[0])?.app).sort(),
  ).toEqual([...large].sort());
  for (const ids of pairs) {
    const cards = mods.filter((mod) => ids.includes(mod.id));
    expect(cards).toHaveLength(2);
    expect(new Set(cards.map((mod) => mod.app)).size).toBe(1);
    expect(cards.every((mod) => modImage(mod))).toBe(true);
    const clips = modsForApp(cards[0]?.app ?? "").filter((mod) =>
      modVideo(mod),
    );
    expect(cards.filter((mod) => modVideo(mod))).toHaveLength(
      Math.min(2, clips.length),
    );
  }
});

it("features J3 Code with its video on the T3 shelf and guide cards", () => {
  const list = modsForApp("t3");
  expect(modsInOrder(list)[0]?.id).toBe("j3-code");
  expect(storeModOrder.byApp.t3[0]).toBe("j3-code");
  expect(storeModOrder.featured).toContain("j3-code");
  const [lead] = guideModSelection(["t3"], list).featured;
  expect(lead).toMatchObject({
    mod: { id: "j3-code" },
    clip: { src: expect.stringContaining("/mods/j3-code.mp4") },
  });
});

it("marks Linux-only mods in a review", () => {
  for (const [appId, count] of [
    // oracle-change: Compact rows and large cards both show the host restriction.
    ["immich", modsForApp("immich").length],
    ["squoosh", 0],
  ] as const) {
    const { queryAllByText } = render(
      <MemoryRouter>
        <ReviewMods appId={appId} name={appId} />
      </MemoryRouter>,
    );
    // oracle-change: The first two examples have Get. Each remaining row has View.
    expect(queryAllByText("store.viewDetails")).toHaveLength(
      modsForApp(appId).length - 2,
    );
    expect(queryAllByText(/store\.linuxOnly$/)).toHaveLength(count);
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
      <ModsBrowser term="" appId="all" />
    </MemoryRouter>,
  );
  const marked = [...container.querySelectorAll("[data-highlighted]")];
  expect(marked.map((item) => item.id)).toEqual(["mod-jspaint-tile-preview"]);
  expect(scroll.mock.contexts).toEqual(marked);
});

it("renders the complete unique default listing on the server", () => {
  const html = renderToString(
    <MemoryRouter>
      <ModsBrowser term="" appId="all" />
    </MemoryRouter>,
  ).replaceAll("&amp;", "&");
  for (const mod of publicMods) {
    expect(html.split('href="' + modHref(mod) + '"')).toHaveLength(2);
  }
});

// oracle-change: Mail has four mods, so it has two cards like every other app of that size.
it.each(["calendar", "clips", "design"] as const)(
  "lists every %s mod without a large card",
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

it("keeps search compact", () => {
  const { container } = browser({ term: "sidebar" });
  expect(container.querySelector("#mod-simple-sidebar")).toBeTruthy();
  expect(promoPairs(container)).toEqual([]);
});

it("suggests only an app's other mods on a mod page", () => {
  const squoosh = modsForApp("squoosh");
  const current = squoosh.at(0);
  if (!current) throw new Error("Missing Squoosh mods");
  const { container } = render(
    <MemoryRouter>
      <StoreMods appId="squoosh" current={current} />
    </MemoryRouter>,
  );
  expect(
    [...container.querySelectorAll('[id^="mod-"]')]
      .map((item) => item.id)
      .sort(),
  ).toEqual(
    squoosh
      .filter((mod) => mod !== current)
      .map((mod) => "mod-" + mod.id)
      .sort(),
  );
});

// oracle-change: An app with more than four mods shows four large and the others as icons, on app and mod pages.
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
    // oracle-change: Only the two top mods are shown as large cards.
    expect(container.querySelectorAll("[data-mods=large] > *")).toHaveLength(2);
    // oracle-change: The other mods are compact rows, no longer icons.
    expect(container.querySelectorAll("[data-mods=rows] > *")).toHaveLength(
      list.length - 2 - Number(Boolean(current)),
    );
    unmount();
  }
});

// oracle-change: The corrected workbook has all three item labels and nine monthly values.
it.each([
  ["gridcraft-compare-sheets", "4c908da83a", "f9d753c7d5"],
  ["gridcraft-unpivot-columns", "f2799d147c", "ddf8121bda"],
])(
  "uses the corrected workbook and matching poster for %s",
  (id, video, poster) => {
    const mod = publicMods.find((entry) => entry.id === id);
    if (!mod) throw new Error(id);
    expect(modImage(mod)).toBe(
      "/store-preview/mods/" + id + ".webp?v=" + poster,
    );
    expect(modVideo(mod)?.src).toBe(
      "/store-preview/mods/" + id + ".mp4?v=" + video,
    );
    expect(modVideo(mod)?.alone?.poster).toBe(modImage(mod));
  },
);

it("leads FigCraft with Explode layers, Classic UI, Stress test text and Compare gaps across website and shared order", () => {
  const ordered = modsInOrder(modsForApp("figcraft"));
  expect(ordered.slice(0, 4).map((mod) => mod.id)).toEqual([
    "figcraft-explode-layers",
    "figcraft-classic-tools",
    "figcraft-stress-test-text",
    "figcraft-compare-gaps",
  ]);
  expect(storeModOrder.byApp.figcraft.slice(0, 4)).toEqual([
    "figcraft-explode-layers",
    "figcraft-classic",
    "figcraft-stress-test-text",
    "figcraft-compare-gaps",
  ]);
  for (const mod of ordered.slice(0, 4)) {
    expect(modVideo(mod)).toMatchObject({ width: 1280, height: 800 });
  }
});
