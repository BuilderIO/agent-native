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
import { afterEach, expect, it, onTestFinished, vi } from "vitest";

import frFR from "../../i18n/fr-FR";
import { ShellSettledProvider } from "../../shell-ready";
import { AppDetail, StoreApps } from "./store-apps";
import {
  appGroups,
  apps,
  featuredApps,
  firstPartyNames,
  groupForApp,
  homeRows,
  storeApps,
} from "./store-content";
import { STORE_META, storeAppsMeta } from "./store-meta";
import { modsInGroup } from "./store-mods-data";
import { Rail } from "./store-rail";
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

afterEach(cleanup);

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
  const { container } = render(
    <MemoryRouter initialEntries={["/apps/?tab=apps"]}>
      <StoreApps />
    </MemoryRouter>,
  );
  const links = () =>
    Array.from(
      container.querySelectorAll('#store-tabpanel a[href*="/apps/store/"]'),
      (a) => a.getAttribute("href"),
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

it("hydrates curated Featured links, then keeps one selection across the homepage and Store tabs", async () => {
  vi.resetModules();
  // Equal draws make the modest category preference observable without
  // a statistical test. Normal visit draws can select any eligible app.
  const random = vi.spyOn(Math, "random").mockReturnValue(0.5);
  onTestFinished(() => random.mockRestore());
  const { StoreApps: VisitStore } = await import("./store-apps");
  const { FeaturedApps: VisitFeatured } = await import("./store-tiles");
  const { ShellSettledProvider: Settled } = await import("../../shell-ready");
  random.mockRestore();

  const page = (mounted: boolean) => (
    <Settled value={mounted}>
      <MemoryRouter initialEntries={["/apps/"]}>
        <VisitStore />
      </MemoryRouter>
    </Settled>
  );
  const container = document.createElement("div");
  container.innerHTML = renderToString(page(false));
  document.body.append(container);
  const links = (root: Element) =>
    Array.from(
      root.querySelectorAll<HTMLAnchorElement>('a[href*="/apps/store/"]'),
      (link) => link.pathname,
    );
  const featured = () =>
    links(screen.getByRole("region", { name: "store.featured" }));
  const initial = featuredApps.map(
    (app) => "/fr-fr/apps/store/" + app.id + "/",
  );
  expect(featured()).toEqual(initial);
  const view = render(page(false), { container, hydrate: true });
  expect(featured()).toEqual(initial);
  view.rerender(page(true));
  const picks = featured();
  // oracle-change: the Featured carousel now spans four desktop pages.
  expect(picks).toHaveLength(8);
  expect(new Set(picks).size).toBe(8);
  const favored = storeApps.filter((app) =>
    ["creative", "develop"].includes(groupForApp(app)),
  );
  expect(favored.map((app) => "/fr-fr/apps/store/" + app.id + "/")).toEqual(
    expect.arrayContaining(picks),
  );
  expect(picks.some((href) => !initial.includes(href))).toBe(true);
  const promos = Array.from(
    container.querySelectorAll<HTMLAnchorElement>(
      '#store-tabpanel a[href*="/apps/store/"]:has(h3)',
    ),
    (link) => link.pathname,
  );
  expect(new Set(promos).size).toBe(promos.length);
  fireEvent.click(screen.getByRole("tab", { name: "store.apps" }));
  fireEvent.click(screen.getByRole("tab", { name: "store.discover" }));
  expect(featured()).toEqual(picks);

  const home = document.createElement("div");
  home.innerHTML = renderToString(
    <Settled value>
      <MemoryRouter>
        <VisitFeatured />
      </MemoryRouter>
    </Settled>,
  );
  const catalog = links(home);
  expect(catalog.slice(0, picks.length)).toEqual(picks);
  expect(catalog.sort()).toEqual(
    [...featuredApps, ...homeRows]
      .map((app) => "/fr-fr/apps/store/" + app.id + "/")
      .sort(),
  );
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
      <MemoryRouter initialEntries={["/apps/"]}>
        <StoreApps />
      </MemoryRouter>
    </ShellSettledProvider>,
  );
  const checkTiles = () => {
    for (const id of ["zen", "zed"]) {
      expect(
        container.querySelector(`a[href$="/store/${id}/"] h3`),
      ).toBeTruthy();
    }
    for (const id of ["storybook", ...Object.keys(firstPartyNames)]) {
      const row = container.querySelector(`a[href$="/store/${id}/"]`);
      expect(row).toBeTruthy();
      expect(row?.querySelector("h3")).toBeNull();
    }
  };
  checkTiles();
  fireEvent.click(screen.getByRole("tab", { name: "store.apps" }));
  checkTiles();
});

it("defers app tiles outside the first visible pair", () => {
  const { container } = render(
    <MemoryRouter initialEntries={["/apps/?tab=apps"]}>
      <StoreApps />
    </MemoryRouter>,
  );
  const tiles = container.querySelectorAll('img[src^="/store-preview/apps/"]');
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
  expect(Array.from(shots, (shot) => shot.getAttribute("loading"))).toEqual([
    "eager",
    "lazy",
    "lazy",
  ]);
});

it("opens the localized installer chooser from the selected mod", () => {
  render(
    <MemoryRouter initialEntries={["/fr-fr/apps/?tab=mods&mod=simple-sidebar"]}>
      <StoreApps />
    </MemoryRouter>,
  );

  // oracle-change: The mod download names the desktop app it installs.
  expect(
    screen
      .getByRole("link", { name: "store.modDetail.get" })
      .getAttribute("href"),
  ).toBe("/fr-fr/download/#store=mod/simple-sidebar");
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

it("opens Desktop collection and search links, then clears them across tabs", () => {
  const { container } = render(
    <MemoryRouter initialEntries={["/apps/?tab=apps&category=media&q=hyper"]}>
      <StoreApps />
    </MemoryRouter>,
  );
  expect(container.querySelector('[href*="/store/hyperframes/"]')).toBeTruthy();
  expect(container.querySelector('[href*="/store/mail/"]')).toBeNull();
  fireEvent.click(screen.getByRole("tab", { name: "guides.mods" }));
  expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe("");
  // oracle-change: the default Mods page now leads with the Creative tools shelf.
  expect(
    container.querySelector("#store-tabpanel a")?.getAttribute("href"),
  ).toBe("/fr-fr/apps/mods/?category=creative");
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "excalidraw-slides" },
  });
  expect(
    container.querySelector('[href*="mod=excalidraw-slides"]'),
  ).toBeTruthy();
  expect(
    container.querySelector('[href*="/apps/mods/photocraft-darkroom/"]'),
  ).toBeNull();
});
it("leads Discover with apps and links directly into a category", () => {
  const { container } = render(
    <MemoryRouter initialEntries={["/apps/"]}>
      <StoreApps />
    </MemoryRouter>,
  );
  expect(container.querySelector("li a")?.getAttribute("href")).toContain(
    "/store/excalidraw/",
  );
  // oracle-change: Discover keeps all apps in each category, including the Featured picks.
  const shelves = Array.from(
    container.querySelectorAll("#store-tabpanel section"),
  );
  expect(
    shelves
      .slice(0, 3)
      .map((section) => section.querySelector("h2")?.textContent),
  ).toEqual(["store.featured", "store.creative", "Développement"]);
  const categories = shelves.slice(1, -1);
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
    const images = section.querySelectorAll('img[src^="/store-preview/apps/"]');
    // oracle-change: Communication and Productivity each have one eligible app.
    const heading = section.getAttribute("aria-labelledby");
    const single =
      heading === "category-communication" ||
      heading === "category-productivity";
    expect(images).toHaveLength(single ? 1 : 2);
    for (const image of images)
      expect(image.getAttribute("src")).not.toMatch(
        /\/(musescore|helio|syncthing|clips|design|mail|calendar|storybook)\.webp/,
      );
  }
  const picks = (section: Element) =>
    Array.from(
      section.querySelectorAll('img[src^="/store-preview/apps/"]'),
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
  // oracle-change: See all anchors the full Apps catalog at this category.
  const region = screen.getByRole("region", { name: "store.creative" });
  expect(picks(region)).toEqual(creativePicks);
  expect(document.activeElement).toBe(region.querySelector("h2"));
  expect(container.querySelector('[href*="/store/photocraft/"]')).toBeTruthy();
  expect(
    container.querySelector('[href*="/store/super-productivity/"]'),
  ).toBeTruthy();
  container.scrollTop = 0;
  fireEvent.click(screen.getByRole("button", { name: "store.discover" }));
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
  "shows and opens the named mod %s even with stale catalog filters",
  (mod, app) => {
    render(
      <MemoryRouter
        initialEntries={[
          "/apps/?tab=mods&mod=" +
            mod +
            "&install=true&app=mail&q=stale&preview=store",
        ]}
      >
        <StoreApps />
      </MemoryRouter>,
    );
    expect(
      screen
        .getByRole("link", { name: "store.openInAgentNative" })
        .getAttribute("href"),
    ).toBe("agentnative-app://store/mod/" + mod);
    // oracle-change: The filter button opens a searchable combobox.
    expect(
      screen.getByRole("button", { name: /store.search/ }).textContent,
    ).toBe("store.mods.app." + app);
    expect(screen.queryByText(/stale/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "store.seeAllMods" }));
    expect(
      screen.queryByRole("link", { name: "store.openInAgentNative" }),
    ).toBeNull();
    expect(screen.queryByRole("link", { name: "header.download" })).toBeNull();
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

it("keeps Get on phones and links to Remap fonts only in Mods", () => {
  const ua = vi.spyOn(navigator, "userAgent", "get").mockReturnValue("iPhone");
  onTestFinished(() => ua.mockRestore());
  const app = storeApps.find((entry) => entry.id === "openpencil");
  if (!app) throw new Error("Missing OpenPencil");
  const { container } = render(
    <MemoryRouter>
      <AppDetail app={app} />
    </MemoryRouter>,
  );
  // oracle-change: The phone CTA opens the email form in place.
  expect(
    screen
      .getByRole("button", { name: "downloadPage.getApp" })
      .getAttribute("aria-haspopup"),
  ).toBe("dialog");
  expect(container.querySelector('a[href^="agentnative-app:"]')).toBeNull();
  const links = container.querySelectorAll('a[href*="openpencil-remap-fonts"]');
  expect(links).toHaveLength(1);
  expect(links[0]?.closest("#mods")).toBeTruthy();
});

it("keeps all three OpenPencil screenshots in one horizontal Store rail", () => {
  const app = storeApps.find((entry) => entry.id === "openpencil");
  if (!app) throw new Error("Missing OpenPencil");
  render(
    <MemoryRouter>
      <AppDetail app={app} />
    </MemoryRouter>,
  );
  const gallery = screen.getByAltText("OpenPencil 1/3").closest("ul");
  expect(gallery?.classList.contains("snap-x")).toBe(true);
  expect(gallery?.querySelectorAll("li img")).toHaveLength(3);
  expect(gallery?.classList.contains("grid-rows-1")).toBe(true);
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
  "opens the Desktop host for mods shown in the app listing (%s)",
  (mod, path) => {
    render(
      <MemoryRouter initialEntries={["/apps/?tab=mods&mod=" + mod]}>
        <StoreApps />
      </MemoryRouter>,
    );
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
    <MemoryRouter
      initialEntries={[
        "/apps/?tab=apps&category=develop&q=T3%20Code&install=true&mod=wrong",
      ]}
    >
      <StoreApps />
    </MemoryRouter>,
  );
  expect(screen.getByRole("searchbox").getAttribute("value")).toBe("T3 Code");
  expect(
    screen.queryByRole("link", { name: "store.openInAgentNative" }),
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
      <MemoryRouter
        initialEntries={[
          "/apps/?" + filter + "&q=" + encodeURIComponent(query),
        ]}
      >
        <StoreApps />
      </MemoryRouter>,
    );
    expect(screen.getByRole("searchbox").getAttribute("value")).toBe(query);
    expect(
      screen.queryByRole("link", { name: "store.openInAgentNative" }),
    ).toBeNull();
  },
);

it("never forwards an unrecognized mod or invokes an action", () => {
  render(
    <MemoryRouter
      initialEntries={["/apps/?tab=mods&mod=..%2Finstall&app=t3&run=yes"]}
    >
      <StoreApps />
    </MemoryRouter>,
  );
  expect(
    screen.queryByRole("link", { name: "store.openInAgentNative" }),
  ).toBeNull();
  expect(screen.queryByRole("link", { name: "header.download" })).toBeNull();
});

it("uses the selected mod for the link preview and ignores arbitrary query text", () => {
  const meta = storeAppsMeta("?tab=mods&mod=excalidraw-dark&q=private-text");
  expect(meta).toContainEqual({
    property: "og:title",
    content: "Fixed Dark Mode · Agent-Native",
  });
  expect(JSON.stringify(meta)).not.toContain("private-text");
  expect(storeAppsMeta("?tab=mods&mod=unknown")).toEqual(STORE_META.apps);
  expect(storeAppsMeta("?tab=apps&mod=excalidraw-dark")).toEqual(
    STORE_META.apps,
  );
});

it("keeps Discover highlight colors when opening Apps and Mods", () => {
  const { container } = render(
    <MemoryRouter initialEntries={["/apps/"]}>
      <StoreApps />
    </MemoryRouter>,
  );
  const cards = () =>
    Array.from(
      container.querySelectorAll("#store-tabpanel a:has(h3)"),
      (link) => ({
        href: link.getAttribute("href"),
        // oracle-change: poster stops now come from light and dark CSS variables.
        gradient: link.getAttribute("style"),
        finish: link.getAttribute("data-art"),
      }),
    );
  const discover = cards();
  // oracle-change: eight Featured tiles now precede the first category pair.
  const firstRows = discover.slice(0, featuredApps.length + 2);
  expect(firstRows).toHaveLength(10);
  for (const card of discover) {
    expect(card.gradient).toContain("--day-a:");
    expect(card.gradient).toContain("--night-a:");
    expect(card.finish).toMatch(/^(aurora|sorbet|silk|ribbon)$/);
  }
  expect(new Set(firstRows.map((card) => card.gradient)).size).toBe(10);
  const modCards = discover.filter((card) =>
    card.href?.includes("/apps/mods/"),
  );
  expect(modCards).toHaveLength(2);
  expect(modCards[0]?.gradient).not.toBe(modCards[1]?.gradient);
  fireEvent.click(screen.getByRole("tab", { name: "store.apps" }));
  expect(cards()).toEqual(discover.slice(featuredApps.length, -2));
  fireEvent.click(screen.getByRole("tab", { name: "guides.mods" }));
  // oracle-change: the default Mods page has one pair per category, each with distinct highlight colors.
  const modPageCards = cards();
  expect(modPageCards).toHaveLength(2 * appGroups.length);
  expect(new Set(modPageCards.map((card) => card.href)).size).toBe(
    modPageCards.length,
  );
  for (let index = 0; index < modPageCards.length; index += 2) {
    expect(modPageCards[index]?.gradient).not.toBe(
      modPageCards[index + 1]?.gradient,
    );
  }
});

it("opens a category of mods in full and returns to the same place", () => {
  const { container } = render(
    <MemoryRouter initialEntries={["/apps/mods/"]}>
      <StoreApps />
    </MemoryRouter>,
  );
  container.style.overflowY = "auto";
  Object.defineProperty(container, "scrollHeight", { value: 1800 });
  onTestFinished(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
  });
  HTMLElement.prototype.scrollIntoView = vi.fn();
  mockRailScrolling();
  const shelf = () => screen.getByRole("region", { name: "store.data" });
  const rail = shelf().querySelector("ul");
  if (!rail) throw new Error("Missing mods rail");
  rail.scrollLeft = 420;
  container.scrollTop = 850;
  fireEvent.click(within(shelf()).getByRole("link", { name: "store.seeAll" }));
  expect(document.activeElement).toBe(shelf().querySelector("h2"));
  expect(shelf().querySelector("ul")).toBeNull();
  expect(
    container.querySelectorAll('#store-tabpanel [id^="mod-"]'),
  ).toHaveLength(modsInGroup("data").length);
  container.scrollTop = 0;
  fireEvent.click(screen.getByRole("button", { name: "guides.mods" }));
  expect(container.scrollTop).toBe(850);
  expect(shelf().querySelector("ul")?.scrollLeft).toBe(420);
  expect(document.activeElement).toBe(
    within(shelf()).getByRole("link", { name: "store.seeAll" }),
  );
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "sidebar" },
  });
  expect(container.querySelector("#store-tabpanel ul")).toBeNull();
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
  expect(link.closest("section")?.textContent).toContain(
    "store.modDetail.about",
  );
  expect(link.getAttribute("href")).toBe("/fr-fr/apps/alternatives/conductor/");
  expect(
    container.querySelectorAll('a[href$="/apps/alternatives/conductor/"]'),
  ).toHaveLength(1);
});
