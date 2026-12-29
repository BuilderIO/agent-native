// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { Link, MemoryRouter, Route, Routes, useNavigate } from "react-router";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";

import frFR from "../../i18n/fr-FR";
import { ShellSettledProvider } from "../../shell-ready";
import { StoreSeedProvider } from "../../store-seed";
import { AppDetail } from "./store-apps";
import {
  apps,
  featuredApps,
  firstPartyNames,
  homeCatalog,
  homeRows,
  storeApps,
} from "./store-content";
import { storeHubMeta } from "./store-meta";
import { StoreModDetail } from "./store-mod-detail";
import { modsInGroup, publicMods } from "./store-mods-data";
import { storeSharePath } from "./store-pages";
import { Rail } from "./store-rail";
import { featuredPicks } from "./store-shelf";
import { StorePages } from "./store-test-pages";
import { FeaturedApps } from "./store-tiles";

vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => ({ locale: "fr-FR" }),
  useT: () => (key: string) => {
    if (key.startsWith("store.summaries.")) {
      const id = key.slice(
        "store.summaries.".length,
      ) as keyof typeof frFR.store.summaries;
      return frFR.store.summaries[id];
    }
    return key === "store.develop" ? "Développement" : key;
  },
}));

// oracle-change: Some listing pictures are kept with our guides and samples.
const appPictures =
  'img[src^="/store-preview/"]:not([src^="/store-preview/icons/"])';

afterEach(cleanup);
// jsdom has no layout or scrolling methods.
beforeEach(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn();
});

function mockRailScrolling() {
  onTestFinished(() => {
    Reflect.deleteProperty(HTMLUListElement.prototype, "scrollTo");
  });
  HTMLUListElement.prototype.scrollTo = function (
    this: HTMLUListElement,
    options: ScrollToOptions | number = {},
  ) {
    if (typeof options !== "number" && options.left !== undefined)
      this.scrollLeft = options.left;
  };
}

it("shows each app once and accepts a localized category in search", () => {
  const { container } = render(<StorePages at="/apps/?tab=apps" />);
  const links = () =>
    Array.from(container.querySelectorAll('a[href*="/apps/store/"]'), (a) =>
      a.getAttribute("href"),
    );
  expect(links()).toHaveLength(storeApps.length);
  for (const [id, name] of Object.entries({
    mail: "Agent-Native Mail",
    calendar: "Agent-Native Calendar",
    clips: "Agent-Native Clips",
    design: "Agent-Native Design",
    mailcraft: "MailCraft",
  })) {
    const listing = container.querySelector(
      `a[href="/fr-fr/apps/store/${id}/"]`,
    );
    expect(listing?.textContent).toContain(name);
  }
  expect(new Set(links())).toEqual(
    new Set(storeApps.map((app) => "/fr-fr/apps/store/" + app.id + "/")),
  );
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "développement" },
  });
  expect(links()).toContain("/fr-fr/apps/store/t3/");
  expect(links()).toContain("/fr-fr/apps/store/opencode/");
  expect(links()).toContain("/fr-fr/apps/store/plannotator/");
  expect(links()).not.toContain("/fr-fr/apps/store/mail/");
  for (const [provider, id] of [
    ["Gmail", "mail"],
    ["Google", "calendar"],
  ]) {
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: provider },
    });
    expect(links()).toContain(`/fr-fr/apps/store/${id}/`);
  }
});

it("finds a mod for an app that has no listing of its own", () => {
  const { container } = render(<StorePages at="/apps/?tab=apps&q=VS%20Code" />);
  const hrefs = Array.from(container.querySelectorAll("a[href]"), (a) =>
    a.getAttribute("href"),
  );
  expect(hrefs).toContain("/fr-fr/apps/store/code-server/");
  expect(hrefs).toContain("/fr-fr/apps/mods/vscode-canvas/");
  expect(hrefs).not.toContain("/fr-fr/apps/store/vscode/");
});

const appLinks = (root: Element) =>
  Array.from(
    root.querySelectorAll<HTMLAnchorElement>('a[href*="/apps/"]'),
    (link) => link.pathname + link.search,
  );

function seeded(seed: number, at: string, settled: boolean) {
  return (
    <StoreSeedProvider value={seed}>
      <ShellSettledProvider value={settled}>
        <StorePages at={at} />
      </ShellSettledProvider>
    </StoreSeedProvider>
  );
}

// oracle-change: one server-drawn seed replaces the curated first render and the browser's own shuffle.
// oracle-change: the Mods page keeps one order, so people find a mod where they last saw it.
it.each([
  ["/apps/", 6],
  ["/apps/?category=creative", 6],
  ["/apps/mods/", 1],
])(
  "keeps the server's order on %s through hydration for every seed",
  (at, count) => {
    const orders = new Set<string>();
    for (const seed of [0, 1, 7, 123_456_789, 2 ** 31, 2 ** 32 - 1]) {
      const container = document.createElement("div");
      container.innerHTML = renderToString(seeded(seed, at, false));
      document.body.append(container);
      const order = appLinks(container);
      orders.add(order.join());
      const errors = vi.spyOn(console, "error");
      const view = render(seeded(seed, at, false), {
        container,
        hydrate: true,
      });
      expect(appLinks(container)).toEqual(order);
      view.rerender(seeded(seed, at, true));
      expect(appLinks(container)).toEqual(order);
      expect(errors).not.toHaveBeenCalled();
      errors.mockRestore();
      view.unmount();
      container.remove();
    }
    expect(orders.size).toBe(count);
  },
);

it("keeps the Apps selection across filters and mixes the same catalog on the homepage", () => {
  const { container } = render(seeded(42, "/apps/", true));
  const featured = () =>
    appLinks(screen.getByRole("region", { name: "store.featured" })).filter(
      (href) => href.includes("/apps/store/"),
    );
  const picks = featured();
  // oracle-change: the Featured carousel now spans four desktop pages.
  expect(picks).toHaveLength(8);
  expect(new Set(picks).size).toBe(8);
  const promos = Array.from(
    container.querySelectorAll<HTMLAnchorElement>(
      'a[href*="/apps/store/"]:has(h3)',
    ),
    (link) => link.pathname,
  );
  expect(new Set(promos).size).toBe(promos.length);
  // oracle-change: Apps and Mods are separate pages, so the category links replace the tabs.
  fireEvent.click(screen.getByRole("link", { name: "Développement" }));
  fireEvent.click(screen.getByRole("link", { name: "store.discover" }));
  expect(featured()).toEqual(picks);

  const home = document.createElement("div");
  home.innerHTML = renderToString(
    <StoreSeedProvider value={42}>
      <MemoryRouter>
        <FeaturedApps />
      </MemoryRouter>
    </StoreSeedProvider>,
  );
  const catalog = appLinks(home);
  // oracle-change: the homepage leads with a varied set of demos, including HyperFrames.
  const demos = catalog.slice(0, 8);
  expect(demos[0]).toContain("/hyperframes/");
  expect(demos.join(" ")).not.toMatch(/\/(zen|ghostty)\//);
  expect(
    catalog.slice(8, 17).filter((link) => link.endsWith("craft/")).length,
  ).toBeLessThanOrEqual(5);
  expect(catalog.sort()).toEqual(
    [...featuredApps, ...homeRows]
      .map((app) => "/fr-fr/apps/store/" + app.id + "/")
      .sort(),
  );
});

// oracle-change: editorial tiers replace the category lottery across both Stores.
it("leads with six Tier 1 apps and rotates two Tier 2 apps across visits", () => {
  const seen = new Set();
  for (let seed = 0; seed < 200; seed++) {
    const picks = featuredPicks(seed);
    expect(new Set(picks).size).toBe(8);
    expect(picks.slice(0, 6).every((app) => featuredApps.includes(app))).toBe(
      true,
    );
    expect(picks.slice(6).every((app) => homeRows.includes(app))).toBe(true);
    picks.forEach((app) => seen.add(app));
  }
  expect(seen).toEqual(new Set(homeCatalog));
});

it("returns to the same Featured page on Back, but starts a new visit at the first app", () => {
  mockRailScrolling();
  function Detail() {
    const navigate = useNavigate();
    return (
      <>
        <button onClick={() => void navigate(-1)}>Back</button>
        <Link to="/">Home</Link>
      </>
    );
  }
  const { container } = render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<FeaturedApps />} />
        <Route path="/fr-fr/apps/store/:app/" element={<Detail />} />
      </Routes>
    </MemoryRouter>,
  );
  const carousel = () => {
    const list = container.querySelector("ul");
    if (!list) throw new Error("Missing Featured carousel");
    return list;
  };
  const openApp = () => {
    const link = carousel().querySelector("li:nth-child(3) a");
    if (!link) throw new Error("Missing second page");
    fireEvent.click(link);
  };
  carousel().scrollLeft = 840;
  openApp();
  fireEvent.click(screen.getByText("Back"));
  expect(carousel().scrollLeft).toBe(840);
  openApp();
  fireEvent.click(screen.getByText("Home"));
  expect(carousel().scrollLeft).toBe(0);
});

it("keeps Zen and Zed in large tiles and branded apps in rows after hydration", () => {
  const { container } = render(
    <ShellSettledProvider value>
      <StorePages at="/apps/" />
    </ShellSettledProvider>,
  );
  const checkTiles = () => {
    // oracle-change: a tile with a clip has the link in its title, not around it.
    for (const id of ["zen", "zed"]) {
      const link = `a[href$="/store/${id}/"]`;
      expect(container.querySelector(`${link} h3, h3 ${link}`)).toBeTruthy();
    }
    for (const id of ["storybook", ...Object.keys(firstPartyNames)]) {
      const row = container.querySelector(`a[href$="/store/${id}/"]`);
      expect(row).toBeTruthy();
      expect(row?.querySelector("h3")).toBeNull();
    }
  };
  checkTiles();
  fireEvent.click(screen.getByRole("link", { name: "store.browseAll" }));
  checkTiles();
});

it("defers app tiles outside the first visible pair", () => {
  const { container } = render(<StorePages at="/apps/?tab=apps" />);
  const tiles = container.querySelectorAll(appPictures);
  expect(tiles.length).toBeGreaterThan(2);
  tiles.forEach((image, index) => {
    expect(image.getAttribute("loading")).toBe(index < 2 ? "eager" : "lazy");
  });
});

it("loads the first app screenshot eagerly and defers the rest", () => {
  const app = storeApps.find((entry) => entry.id === "photocraft");
  if (!app) throw new Error("Missing PhotoCraft listing");
  const { container } = render(
    <MemoryRouter>
      <AppDetail app={app} />
    </MemoryRouter>,
  );
  const shots = container.querySelectorAll(
    'img[src^="/store-preview/apps/photocraft"]',
  );
  // oracle-change: One large picture opens the page, with a preview of each of the three.
  expect(Array.from(shots, (shot) => shot.getAttribute("loading"))).toEqual([
    "eager",
    "lazy",
    "lazy",
    "lazy",
  ]);
});

function openMod(id: string) {
  const mod = publicMods.find((entry) => entry.id === id);
  if (!mod) throw new Error("Missing mod " + id);
  return render(
    <MemoryRouter>
      <StoreModDetail mod={mod} />
    </MemoryRouter>,
  );
}

it("opens the localized installer chooser from a mod's page", () => {
  openMod("simple-sidebar");

  // oracle-change: The mod download names the desktop app it installs.
  expect(
    screen
      .getByRole("link", { name: "store.modDetail.get" })
      .getAttribute("href"),
  ).toBe("/fr-fr/download/#store=mod/simple-sidebar");
});

it.each(["mail", "calendar"] as const)("doesn't call %s open source", (id) => {
  const listing = apps.find((app) => app.id === id);
  if (!listing) throw new Error("Missing listing");
  const { container } = render(
    <MemoryRouter>
      <AppDetail app={listing} />
    </MemoryRouter>,
  );
  const tagline = container.querySelector("h1")?.nextElementSibling;
  expect(tagline?.textContent).toBe(
    {
      mail: frFR.store.summaries.mail,
      calendar: frFR.store.summaries.calendar,
    }[id],
  );
});

it.each(["design", "clips"])(
  "links %s to its localized page and public source",
  (id) => {
    const listing = apps.find((app) => app.id === id);
    if (!listing) throw new Error("Missing listing");
    render(
      <MemoryRouter>
        <AppDetail app={listing} />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("link", { name: "store.view" }).getAttribute("href"),
    ).toBe("/fr-fr/apps/" + id + "/");
    expect(
      screen.getByRole("link", { name: "store.source" }).getAttribute("href"),
    ).toBe(
      "https://github.com/BuilderIO/agent-native/tree/main/templates/" + id,
    );
  },
);

it("shows the clip of an app that has no listing picture", () => {
  const listing = apps.find((app) => app.id === "opencut");
  if (!listing) throw new Error("Missing listing");
  const { container } = render(
    <MemoryRouter>
      <AppDetail app={listing} />
    </MemoryRouter>,
  );
  expect(container.innerHTML).toContain("/store-preview/apps/opencut-clip.");
});

it("says which apps are built with Agent-Native", () => {
  const labels = new Map<string, string>();
  for (const app of apps) {
    const { unmount } = render(
      <MemoryRouter>
        <AppDetail app={app} />
      </MemoryRouter>,
    );
    const href = screen
      .queryByRole("link", { name: "store.builtWith" })
      ?.getAttribute("href");
    if (href) labels.set(app.id, href);
    unmount();
  }
  expect([...labels.keys()].sort()).toEqual(
    Object.keys(firstPartyNames).sort(),
  );
  expect([...new Set(labels.values())]).toEqual(["/fr-fr/framework/"]);
});

it.each([true, false])(
  "hydrates localized app links with Store enabled=%s",
  async (enabled) => {
    vi.stubEnv("VITE_STORE_SITE", enabled ? undefined : "false");
    const fig = apps.find((app) => app.id === "figcraft");
    if (!fig) throw new Error("Missing FigCraft listing");
    const container = document.createElement("div");
    container.innerHTML = renderToString(
      <MemoryRouter>
        <AppDetail app={fig} />
      </MemoryRouter>,
    );
    document.body.append(container);
    const path = "/fr-fr/apps/store/figcraft/?preview=store";
    window.history.replaceState(null, "", path);
    try {
      vi.resetModules();
      const { AppDetail: Detail } = await import("./store-apps");
      const { ShellSettledProvider } = await import("../../shell-ready");
      const page = (mounted: boolean) => (
        <MemoryRouter initialEntries={[path]}>
          <ShellSettledProvider value={mounted}>
            <Detail app={fig} />
          </ShellSettledProvider>
        </MemoryRouter>
      );
      const view = render(page(false), { container, hydrate: true });
      view.rerender(page(true));
      const hrefs = Array.from(container.querySelectorAll("a"), (a) =>
        a.getAttribute("href"),
      );
      expect(hrefs).toContain(
        (enabled ? "/fr-fr/download/" : "/fr-fr/download/?preview=store") +
          "#store=app/figcraft",
      );
      expect(hrefs).toContain(
        "/fr-fr/apps/mods/?app=figcraft" + (enabled ? "" : "&preview=store"),
      );
      expect(hrefs).toContain(
        "/fr-fr/apps/mods/figcraft-classic-tools/" +
          (enabled ? "" : "?preview=store"),
      );
      expect(hrefs).toContain(fig.source);
      expect(
        hrefs
          .filter((href) => href?.startsWith("/fr-fr/"))
          .every((href) => href?.includes("preview=store") === !enabled),
      ).toBe(true);
    } finally {
      vi.unstubAllEnvs();
      window.history.replaceState(null, "", "/");
    }
  },
);

it("opens Desktop collection and search links", () => {
  const { container, unmount } = render(
    <StorePages at="/apps/?tab=apps&category=media&q=hyper" />,
  );
  expect(container.querySelector('[href*="/store/hyperframes/"]')).toBeTruthy();
  expect(container.querySelector('[href*="/store/mail/"]')).toBeNull();
  unmount();
  // oracle-change: Mods has its own page, so an Apps search never carries over.
  const page = render(<StorePages at="/apps/mods/" />);
  expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe("");
  // oracle-change: the filters lead to a category, because its section already lists every mod.
  expect(
    within(screen.getByRole("navigation", { name: "store.category" }))
      .getByRole("link", { name: "store.creative" })
      .getAttribute("href"),
  ).toBe("/fr-fr/apps/mods/?category=creative");
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "excalidraw-slides" },
  });
  expect(
    page.container.querySelector('[href*="/apps/mods/excalidraw-slides/"]'),
  ).toBeTruthy();
  expect(
    page.container.querySelector('[href*="/apps/mods/photocraft-darkroom/"]'),
  ).toBeNull();
});
it("leads Discover with apps and links directly into a category", () => {
  const { container } = render(<StorePages at="/apps/" />);
  // oracle-change: Discover keeps all apps in each category, including the Featured picks.
  const shelves = Array.from(container.querySelectorAll("section section"));
  expect(
    shelves
      .slice(0, 3)
      .map((section) => section.querySelector("h2")?.textContent),
  ).toEqual(["store.featured", "store.creative", "Développement"]);
  const categories = shelves.filter((section) =>
    section.getAttribute("aria-labelledby")?.startsWith("category-"),
  );
  const listings = categories.flatMap((section) =>
    Array.from(
      section.querySelectorAll<HTMLAnchorElement>('a[href*="/apps/store/"]'),
      (a) => a.pathname,
    ),
  );
  expect(listings.sort()).toEqual(
    storeApps.map((app) => "/fr-fr/apps/store/" + app.id + "/").sort(),
  );
  for (const section of categories) {
    const images = section.querySelectorAll(appPictures);
    // oracle-change: Communication has one eligible app, so it shows plain rows.
    const single =
      section.getAttribute("aria-labelledby") === "category-communication";
    expect(images).toHaveLength(single ? 0 : 2);
    for (const image of images)
      expect(image.getAttribute("src")).not.toMatch(
        /\/(musescore|helio|syncthing|clips|design|mail|calendar|storybook)\.webp/,
      );
  }
  const picks = (section: Element) =>
    Array.from(
      section.querySelectorAll(appPictures),
      (image) => image.closest("a")?.pathname,
    );
  const creativePicks = picks(
    screen.getByRole("region", { name: "store.creative" }),
  );
  // jsdom has no layout or scrolling methods.
  container.style.overflowY = "auto";
  Object.defineProperty(container, "scrollHeight", { value: 1800 });
  onTestFinished(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
  });
  HTMLElement.prototype.scrollIntoView = vi.fn();
  mockRailScrolling();
  const rail = categories[0]?.querySelector("ul");
  if (!rail) throw new Error("Missing Discover rail");
  rail.scrollLeft = 420;
  container.scrollTop = 850;
  const link = screen.getAllByRole("link", { name: "store.seeAll" }).at(0);
  if (!link) throw new Error("Missing category link");
  expect(link.getAttribute("href")).toBe(
    "/fr-fr/apps/?tab=apps&category=creative",
  );
  fireEvent.click(link);
  // oracle-change: See all opens a page with only this category.
  expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalled();
  const region = screen.getByRole("region", { name: "store.creative" });
  expect(picks(region)).toEqual(creativePicks);
  expect(document.activeElement).toBe(region.querySelector("h2"));
  expect(container.querySelector('[href*="/store/photocraft/"]')).toBeTruthy();
  expect(
    container.querySelector('[href*="/store/super-productivity/"]'),
  ).toBeNull();
  container.scrollTop = 0;
  fireEvent.click(screen.getByText("Browser back"));
  expect(container.scrollTop).toBe(850);
  expect(
    screen.getByRole("region", { name: "store.creative" }).querySelector("ul")
      ?.scrollLeft,
  ).toBe(420);
  expect(document.activeElement).toBe(
    screen.getAllByRole("link", { name: "store.seeAll" })[0],
  );
});

it.each([
  ["pdfcraft-find-blanks", "pdfcraft"],
  ["code-server-route-comments", "code-server"],
  ["gridcraft-compare-sheets", "gridcraft"],
  ["pireel-import-captions", "pireel"],
  ["opendesign-check-tap-targets", "opendesign"],
  ["presenton-flag-overflow", "presenton"],
  ["syncthing-test-ignores", "syncthing"],
  ["excalidraw-highlight-words", "excalidraw"],
  ["mail-compose-dock", "mail"],
  ["calendar-conflict-preview", "calendar"],
  ["excalidraw-slides", "excalidraw"],
  ["photocraft-darkroom", "photocraft"],
  ["excalidraw-code-window", "excalidraw"],
])(
  // oracle-change: an old address for a mod opens the mod's own page.
  "opens the page of the named mod %s even with stale catalog filters",
  (mod, app) => {
    const old = "/apps/?tab=mods&mod=" + mod + "&install=true&app=mail&q=stale";
    expect(storeSharePath(new URL(old, "https://www.agent-native.com"))).toBe(
      "/apps/mods/" + mod + "/",
    );
    const { container } = openMod(mod);
    const host = container.querySelector("header a")?.getAttribute("href");
    // oracle-change: the link into Desktop moved from beside Get into the Get dialog.
    vi.stubGlobal("fetch", async () => new Response(null, { status: 503 }));
    fireEvent.click(screen.getByRole("link", { name: "store.modDetail.get" }));
    expect(
      screen
        .getByRole("link", { name: "store.openInAgentNative" })
        .getAttribute("href"),
    ).toBe("agentnative-app://store/mod/" + mod);
    expect(host).toBe("/fr-fr/apps/store/" + app + "/");
  },
);

it.each(["excalidraw", "posthog", "figcraft", "openpencil", "design", "clips"])(
  "offers one localized Get action before the source link for %s",
  (id) => {
    const app = storeApps.find((app) => app.id === id);
    if (!app) throw new Error("Missing Store listing");
    render(
      <MemoryRouter>
        <AppDetail app={app} />
      </MemoryRouter>,
    );
    const source = screen.getByRole("link", { name: "store.source" });
    expect(source.getAttribute("href")).toBe(app.source);
    // oracle-change: Source is a secondary reference below the app actions.
    const links = screen.getAllByRole("link");
    expect(links.indexOf(source)).toBeGreaterThan(
      links.indexOf(screen.getByRole("link", { name: "store.all" })),
    );
    // oracle-change: Opening an existing installation is now a choice inside the Get dialog.
    expect(
      links.filter((link) =>
        link.getAttribute("href")?.startsWith("agentnative-app:"),
      ),
    ).toHaveLength(0);
    const download = screen.getByRole("link", { name: "downloadPage.getApp" });
    // oracle-change: Download now retains the selected public listing.
    expect(download.getAttribute("href")).toBe(
      "/fr-fr/download/#store=app/" + id,
    );
    // oracle-change: The single Get action opens the installer dialog.
    expect(download.getAttribute("aria-haspopup")).toBe("dialog");
    expect(links.indexOf(download)).toBeLessThan(links.indexOf(source));
    expect(screen.queryByText(/store\.(web|desktop|project)\b/)).toBeNull();
    expect(screen.queryByRole("link", { name: "store.open" })).toBeNull();
  },
);

it.each([
  ["openpencil", ["design", "figcraft"]],
  ["figcraft", ["design", "openpencil"]],
  ["photocraft", ["compositor"]],
  ["compositor", ["photocraft"]],
] as const)("lists only direct alternatives below %s", (id, peers) => {
  const app = storeApps.find((entry) => entry.id === id);
  if (!app) throw new Error("Missing Store listing");
  render(
    <MemoryRouter>
      <AppDetail app={app} />
    </MemoryRouter>,
  );
  const section = screen.getByRole("region", {
    name: "store.otherAlternatives",
  });
  const product =
    id === "openpencil" || id === "figcraft" ? "figma" : "photoshop";
  // oracle-change: The primary guide follows the app overview. Only related guides remain in the collection.
  const read = screen.getByRole("link", { name: "store.fullComparison" });
  expect(read.getAttribute("href")).toBe(
    "/fr-fr/apps/alternatives/" + product + "/",
  );
  const reading = screen.queryByRole("region", { name: "alternatives.hub" });
  const links = (root: Element) =>
    Array.from(root.querySelectorAll("a"), (link) =>
      link.getAttribute("href"),
    ).sort((a, b) => String(a).localeCompare(String(b)));
  expect(reading ? links(reading) : []).toEqual(
    product === "photoshop" ? ["/fr-fr/apps/alternatives/pixelmator/"] : [],
  );
  expect(links(section)).toEqual(
    peers.map((peer) => "/fr-fr/apps/store/" + peer + "/").sort(),
  );
});

it("keeps Get on phones and links to Remap fonts only in Mods", async () => {
  const ua = vi.spyOn(navigator, "userAgent", "get").mockReturnValue("iPhone");
  onTestFinished(() => ua.mockRestore());
  const app = storeApps.find((entry) => entry.id === "openpencil");
  if (!app) throw new Error("Missing OpenPencil");
  const { container } = render(
    <MemoryRouter>
      <AppDetail app={app} />
    </MemoryRouter>,
  );
  // oracle-change: Get now offers the publisher and the desktop handoff on phones.
  const get = screen.getByRole("link", { name: "downloadPage.getApp" });
  expect(get.getAttribute("aria-haspopup")).toBe("dialog");
  fireEvent.click(get);
  expect(
    screen
      .getByRole("link", { name: /downloadPage.appOnly/ })
      .getAttribute("href"),
  ).toBe(app.publisherDownload);
  fireEvent.click(screen.getByRole("button", { name: /downloadPage.getVia/ }));
  expect(await screen.findByText("downloadPage.emailTitle")).toBeTruthy();
  expect(container.querySelector('a[href^="agentnative-app:"]')).toBeNull();
  const links = container.querySelectorAll('a[href*="openpencil-remap-fonts"]');
  expect(links).toHaveLength(1);
  expect(links[0]?.closest("#mods")).toBeTruthy();
});

it("shows DBeaver’s recording first and credits the query results when selected", () => {
  const app = storeApps.find((entry) => entry.id === "dbeaver");
  if (!app) throw new Error("Missing DBeaver");
  const { container } = render(
    <MemoryRouter>
      <AppDetail app={app} />
    </MemoryRouter>,
  );
  // oracle-change: The ferry recording now precedes the credited query results.
  const previews = [
    ...container.querySelectorAll("figure button[aria-pressed]"),
  ];
  const sources = previews.map((button) =>
    button.querySelector("img")?.getAttribute("src"),
  );
  expect(sources[0]).toContain("/apps/dbeaver-clip.webp?v=");
  expect(sources[1]).toContain("/apps/dbeaver.webp?v=");
  expect(sources).toHaveLength(4);
  expect(new Set(sources).size).toBe(4);
  const query = previews.at(1);
  if (!query) throw new Error("Missing query results");
  fireEvent.click(query);
  expect(query.getAttribute("aria-pressed")).toBe("true");
  screen.getByRole("link", { name: "Postgres Professional" });
});

// oracle-change: Every app page with several pictures shows clickable previews beside the first one.
it("opens each of an app’s three pictures from its preview", () => {
  const app = storeApps.find((entry) => entry.id === "gridcraft");
  if (!app) throw new Error("Missing GridCraft");
  const { container } = render(
    <MemoryRouter>
      <AppDetail app={app} />
    </MemoryRouter>,
  );
  const previews = [
    ...container.querySelectorAll("figure button[aria-pressed]"),
  ];
  expect(previews).toHaveLength(3);
  const first = previews.at(0);
  const second = previews.at(1);
  if (!first || !second) throw new Error("Missing previews");
  const sources = previews.map((preview) =>
    preview.querySelector("img")?.getAttribute("src"),
  );
  expect(new Set(sources).size).toBe(3);
  expect(first.getAttribute("aria-pressed")).toBe("true");
  expect(container.querySelector("figure video")).not.toBeNull();

  fireEvent.click(second);
  expect(second.getAttribute("aria-pressed")).toBe("true");
  expect(container.querySelector("figure > a img")?.getAttribute("src")).toBe(
    sources[1],
  );
});

it("offers the Linux x64 download on the Immich listing", () => {
  const app = storeApps.find((app) => app.id === "immich");
  if (!app) throw new Error("Missing Immich listing");
  render(
    <MemoryRouter>
      <AppDetail app={app} />
    </MemoryRouter>,
  );
  expect(
    screen
      .getByRole("link", { name: "downloadPage.getApp" })
      .getAttribute("href"),
  ).toBe("/fr-fr/download/#store=app/immich");
  expect(screen.queryByRole("link", { name: "header.download" })).toBeNull();
});

it.each([
  ["code-server-modern-workbench", "app/code-server"],
  // oracle-change: Desktop retired settings-only offers and added these editor tools.
  ["codeedit-review-changes", "?tab=apps&q=codeedit"],
  ["compositor-compare-edits", "?tab=apps&q=compositor"],
  ["helio-arpeggio-patterns", "?tab=apps&q=helio"],
  ["lapce-review-changes", "?tab=apps&q=lapce"],
  ["rustyfiles-compare-folders", "?tab=apps&q=rustyfiles"],
  ["audacity-detect-plosives", "app/audacity"],
  ["musescore-check-page-turns", "app/musescore"],
])(
  "opens the Desktop host for mods chosen inside their app (%s)",
  (mod, path) => {
    openMod(mod);
    // oracle-change: the link into Desktop moved from beside Get into the Get dialog.
    vi.stubGlobal("fetch", async () => new Response(null, { status: 503 }));
    fireEvent.click(screen.getByRole("link", { name: "store.modDetail.get" }));
    expect(
      screen
        .getByRole("link", {
          name: path.startsWith("?") ? "downloadPage.findApp" : "store.open",
        })
        .getAttribute("href"),
    ).toBe("agentnative-app://store/" + path);
  },
);

it("resolves an incoming search without offering a Desktop action", () => {
  render(
    <StorePages
      at={"/apps/?tab=apps&category=develop&q=T3%20Code&install=true&mod=wrong"}
    />,
  );
  expect(screen.getByRole("searchbox").getAttribute("value")).toBe("T3 Code");
  expect(
    screen.queryByRole("link", { name: "store.modDetail.get" }),
  ).toBeNull();
  expect(screen.queryByRole("link", { name: "header.download" })).toBeNull();
  // oracle-change: matching mods now name T3 Code too, so look for the app row.
  expect(screen.getByRole("link", { name: /^T3 Code/ })).toBeTruthy();
  expect(screen.queryByText("FigCraft")).toBeNull();
});

it.each(["tab=apps&category=media", "tab=mods&app=t3"])(
  "keeps a long search in the %s listing",
  (filter) => {
    const query = "図".repeat(256);
    render(
      <StorePages
        at={"/apps/?" + filter + "&q=" + encodeURIComponent(query)}
      />,
    );
    expect(screen.getByRole("searchbox").getAttribute("value")).toBe(query);
    expect(
      screen.queryByRole("link", { name: "store.modDetail.get" }),
    ).toBeNull();
  },
);

it("never forwards an unrecognized mod or invokes an action", () => {
  onTestFinished(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
  });
  HTMLElement.prototype.scrollIntoView = vi.fn();
  render(<StorePages at={"/apps/?tab=mods&mod=..%2Finstall&app=t3&run=yes"} />);
  expect(
    screen.queryByRole("link", { name: "store.modDetail.get" }),
  ).toBeNull();
  expect(screen.queryByRole("link", { name: "header.download" })).toBeNull();
});

it("ignores arbitrary query text in the link preview", () => {
  const meta = storeHubMeta(
    "?tab=mods&mod=excalidraw-slides&q=private-text",
    false,
  );
  expect(JSON.stringify(meta)).not.toContain("private-text");
});

// oracle-change: Steve asked for neutral cards, so no card brings colors of its own.
// oracle-change(packages/docs/app/components/store-site/store-palettes.test.ts): Tiles and share images no longer use app colors, so the palettes this file checked are gone.
it("puts every highlight on Apps and Mods on the same neutral card", () => {
  const cards = (root: Element) =>
    Array.from(root.querySelectorAll(".store-poster:has(h3)"), (card) => ({
      href: (card.querySelector("h3 a") ?? card.closest("a"))?.getAttribute(
        "href",
      ),
      style: card.getAttribute("style"),
    }));
  const discover = render(<StorePages at="/apps/" />);
  const highlights = cards(discover.container);
  expect(highlights.length).toBeGreaterThan(featuredApps.length);
  expect(new Set(highlights.map(({ style }) => style))).toEqual(
    new Set([null]),
  );
  expect(
    highlights.filter((card) => /\/apps\/mods\/|mod=/.test(card.href ?? "")),
  ).toHaveLength(2);
  discover.unmount();
  const modCards = cards(render(<StorePages at="/apps/mods/" />).container);
  // oracle-change: two cards for every app with four or more mods.
  expect(modCards.length).toBeGreaterThan(0);
  expect(modCards.length % 2).toBe(0);
  expect(new Set(modCards.map((card) => card.href)).size).toBe(modCards.length);
  expect(new Set(modCards.map(({ style }) => style))).toEqual(new Set([null]));
});

// oracle-change: the list already holds every mod, so a category only narrows it.
it("narrows the mods to a category and brings the whole list back", () => {
  const { container } = render(<StorePages at="/apps/mods/" />);
  onTestFinished(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
  });
  HTMLElement.prototype.scrollIntoView = vi.fn();
  const listed = () =>
    container.querySelectorAll('#browse [id^="mod-"]').length;
  expect(listed()).toBe(publicMods.length);
  expect(screen.queryByRole("link", { name: "store.seeAll" })).toBeNull();
  fireEvent.click(
    within(
      screen.getByRole("navigation", { name: "store.category" }),
    ).getByRole("link", { name: "store.data" }),
  );
  expect(listed()).toBe(modsInGroup("data").length);
  fireEvent.click(screen.getByText("Browser back"));
  expect(listed()).toBe(publicMods.length);
});

it.each([
  [false, "smooth"],
  [true, "auto"],
])(
  "animates a row only from its arrows (reduced motion: %s)",
  (matches, behavior) => {
    onTestFinished(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
      Reflect.deleteProperty(HTMLUListElement.prototype, "scrollBy");
    });
    vi.stubGlobal("matchMedia", () => ({ matches }));
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    const scrollBy = vi.fn();
    HTMLUListElement.prototype.scrollBy = scrollBy;
    vi.spyOn(HTMLUListElement.prototype, "scrollWidth", "get").mockReturnValue(
      900,
    );
    const { container } = render(
      <Rail compact>
        <a href="/apps/store/figcraft">FigCraft</a>
      </Rail>,
    );
    expect(container.querySelector("ul")?.className).not.toContain(
      "scroll-smooth",
    );
    fireEvent.click(screen.getByRole("button", { name: "docs.next" }));
    expect(scrollBy).toHaveBeenCalledWith(
      expect.objectContaining({ behavior }),
    );
  },
);

it("keeps each horizontal snap target in its slot when the visit order replaces the server order", () => {
  const shelf = (ids: string[]) => (
    <Rail compact>
      {ids.map((id) => (
        <a key={id} href={"/apps/store/" + id}>
          {id}
        </a>
      ))}
    </Rail>
  );
  const { rerender } = render(
    shelf(["figcraft", "design", "lightcraft", "svgedit"]),
  );
  const first = screen.getAllByRole("listitem").at(0);
  rerender(shelf(["svgedit", "lightcraft", "design", "figcraft"]));
  expect(screen.getAllByRole("listitem")[0]).toBe(first);
  expect(first?.textContent).toBe("svgedit");
});

// oracle-change: A listing should expose its primary guide once, before Mods, separately from installation.
it("ends the T3 Code overview with its detailed comparison", () => {
  const app = storeApps.find((entry) => entry.id === "t3");
  if (!app) throw Error("Missing T3 listing");
  const { container } = render(
    <MemoryRouter>
      <AppDetail app={app} />
    </MemoryRouter>,
  );
  const link = screen.getByRole("link", { name: "store.fullComparison" });
  const about = screen.getByRole("region", { name: "store.modDetail.about" });
  expect(about.lastElementChild).toBe(link);
  expect(link.getAttribute("href")).toBe("/fr-fr/apps/alternatives/conductor/");
  expect(
    container.querySelectorAll('a[href$="/apps/alternatives/conductor/"]'),
  ).toHaveLength(1);
});
