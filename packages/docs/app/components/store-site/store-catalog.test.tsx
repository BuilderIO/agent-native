// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, assert, expect, it, vi } from "vitest";

import frFR from "../../i18n/fr-FR";
import { clientLoader, loader, meta } from "../../routes/apps.store.$slug";
import { AppDetail } from "./store-apps";
import { storeHubMeta } from "./store-meta";
import { modName } from "./store-mods-copy";
import { publicMods } from "./store-mods-data";
import { modsIntroId, storeSharePath } from "./store-pages";
import { StorePages } from "./store-test-pages";

vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => ({ locale: "en-US" }),
  useT: () => (key: string, options?: { defaultValue?: string }) =>
    options?.defaultValue ?? key,
}));
afterEach(cleanup);

function openStore(query: string) {
  return render(<StorePages at={"/apps/?" + query} />);
}

function loadApp(slug: string) {
  return loader({
    params: { slug },
    request: new Request(
      "https://www.agent-native.com/apps/store/" + slug + "/",
    ),
  });
}

// oracle-change: a client navigation now loads the page's guides first.
it("navigates to a Store app with local data only", async () => {
  const result = await clientLoader({
    params: { slug: "figcraft" },
    request: new Request("https://www.agent-native.com/apps/store/figcraft/"),
  });
  expect(result).toEqual({ app: expect.objectContaining({ id: "figcraft" }) });
});

it("publishes a matching app identity and Markdown link only for listed apps", () => {
  const result = loadApp("figcraft");
  if (!("app" in result)) throw new Error("Missing Store detail");
  const { app, card } = result;
  function tags(slug: string) {
    return meta({
      loaderData: { ...(card && { card }), app: { ...app, id: slug } },
      matches: [],
      params: { slug },
      location: {
        pathname: "/apps/store/" + slug + "/",
        search: "?q=unrelated",
        hash: "",
        state: null,
        key: "default",
      },
    });
  }
  const listed = tags(app.id);
  const url = "https://www.agent-native.com/apps/store/figcraft/";
  const description =
    "Open source Figma alternative · Design interfaces and interactive prototypes.";
  expect(listed).toContainEqual({
    title: "FigCraft · Open source Figma alternative · Agent-Native",
  });
  expect(listed).toContainEqual({ name: "description", content: description });
  expect(listed).toContainEqual(
    expect.objectContaining({
      rel: "alternate",
      type: "text/markdown",
      href: url.slice(0, -1) + ".md",
    }),
  );
  expect(listed).toContainEqual({
    "script:ld+json": expect.objectContaining({
      "@graph": expect.arrayContaining([
        expect.objectContaining({
          "@type": "SoftwareApplication",
          name: "FigCraft",
          description,
          url,
        }),
        expect.objectContaining({ "@type": "BreadcrumbList" }),
      ]),
    }),
  });
  const zen = "Zen Browser - Workspaces and split views";
  expect(tags("zen")).toEqual(
    expect.arrayContaining([
      { title: zen },
      { property: "og:title", content: zen },
      { name: "twitter:title", content: zen },
    ]),
  );
  const german = meta({
    loaderData: { app },
    matches: [],
    params: { locale: "de-de", slug: app.id },
    location: {
      pathname: "/de-de/apps/store/figcraft/",
      search: "",
      hash: "",
      state: null,
      key: "default",
    },
  });
  expect(german).not.toContainEqual({ name: "robots", content: "noindex" });
  expect(german).not.toContainEqual(
    expect.objectContaining({ type: "text/markdown" }),
  );
  for (const tags of [listed, german]) {
    expect(tags).toContainEqual(
      expect.objectContaining({
        hrefLang: "de-DE",
        href: "https://www.agent-native.com/de-de/apps/store/figcraft/",
      }),
    );
    expect(tags).toContainEqual(
      expect.objectContaining({ hrefLang: "x-default", href: url }),
    );
  }
  const retired = tags("retired-app");
  expect(retired).toContainEqual({ name: "robots", content: "noindex" });
  expect(retired).not.toContainEqual(
    expect.objectContaining({ type: "text/markdown" }),
  );
});

it("finds the four public Agent-Native apps in Store search", () => {
  const { container } = openStore("tab=apps&q=Agent-Native");
  function paths(selector: string) {
    return Array.from(
      container.querySelectorAll<HTMLAnchorElement>(selector),
      (link) => link.pathname,
    ).sort((a, b) => a.localeCompare(b));
  }
  // oracle-change: Keep all matching mods without the fixed Clips and Design promotions.
  // oracle-change: Every mod links to its own page.
  const selections = Array.from(
    container.querySelectorAll<HTMLAnchorElement>('a[href^="/apps/mods/"]'),
  ).filter((link) => /^\/apps\/mods\/[^/]+\/$/.test(link.pathname));
  expect(selections.length).toBeGreaterThan(0);
  for (const link of selections) {
    const id = link.pathname.split("/").at(3);
    expect(["calendar", "clips", "design", "mail"]).toContain(
      publicMods.find((mod) => mod.id === id)?.app,
    );
  }
  expect(
    paths('a[href^="/apps/"]:not([href^="/apps/store/"]):not(nav a)'),
  ).toEqual(
    selections.map((link) => link.pathname).sort((a, b) => a.localeCompare(b)),
  );
  expect(paths("[data-app-rows] a")).toEqual([
    "/apps/store/calendar/",
    "/apps/store/clips/",
    "/apps/store/design/",
    "/apps/store/mail/",
  ]);
});

it("identifies the optional mod on each Mail picture and thumbnail", () => {
  const result = loadApp("mail");
  if (!("app" in result)) throw new Error("Missing Mail listing");
  render(
    <MemoryRouter>
      <AppDetail app={result.app} />
    </MemoryRouter>,
  );
  for (const name of ["Priority Inbox", "Unanswered questions"]) {
    const label = "store.optionalMod · " + name;
    const button = screen.getByRole("button", {
      name: (value) => value.startsWith(label),
    });
    fireEvent.click(button);
    const gallery = button.closest("figure");
    assert(gallery);
    expect(gallery.querySelector("figcaption")?.textContent).toBe(label);
    expect(gallery.querySelector("a img")?.getAttribute("alt")).toContain(
      label,
    );
  }
});

it("opens the Hex dictation listing and keeps the publisher and guide links", () => {
  const result = loadApp("hex");
  if (!("app" in result)) throw new Error("Missing Hex listing");
  const { container } = render(
    <MemoryRouter>
      <AppDetail app={result.app} />
    </MemoryRouter>,
  );
  const links = Array.from(container.querySelectorAll("a"), (a) =>
    a.getAttribute("href"),
  );
  expect(links).toEqual(
    expect.arrayContaining([
      "/download/#store=app/hex",
      "https://github.com/anomalyco/hex",
      "/apps/alternatives/wispr-flow/",
    ]),
  );
  // oracle-change: The Mac first-open check measured the speech model files.
  expect(container.textContent).toContain(
    "On our Mac, Hex automatically downloaded about 733 MB of speech model files the first time we opened it.",
  );
});

it.each([
  ["mail", "mail-priority-inbox"],
  ["calendar", "calendar-conflict-preview"],
])(
  "opens %s in Desktop without sending visitors to a different template",
  (slug, mod) => {
    const result = loadApp(slug);
    if (!("app" in result)) throw new Error("Missing public app");
    const { container } = render(
      <MemoryRouter>
        <AppDetail app={result.app} />
      </MemoryRouter>,
    );
    // oracle-change: A compact row shows the mod's icon, so look for the listing itself.
    expect(container.querySelector(`#mods #mod-${mod}`)).not.toBeNull();
    // oracle-change: The desktop deep link lives inside the setup dialog.
    expect(container.querySelector('a[href^="agentnative-app:"]')).toBeNull();
    // oracle-change: The primary Store action names the app used to get the listing.
    expect(
      screen
        .getByRole("link", { name: "downloadPage.getApp" })
        .getAttribute("href"),
    ).toBe("/download/#store=app/" + slug);
    expect(screen.queryByRole("link", { name: "store.source" })).toBeNull();
    expect(screen.queryByRole("link", { name: "store.view" })).toBeNull();
  },
);

it.each(["docs", "merge", "chat", "tasks", "meetings", "content"])(
  "returns a 404 for a shared non-Store app URL (%s)",
  (slug) => {
    expect(loadApp(slug)).toMatchObject({ data: null, init: { status: 404 } });
  },
);

it.each([
  ["merge-review-draft-tray", "merge"],
  ["content-promise-checklist", "docs"],
  ["meetings-to-tasks", "meetings"],
  ["local-assistant-mentions", "agent-native"],
])("falls back to the public Mods tab for a stale %s share", (mod, app) => {
  const query = "tab=mods&mod=" + mod + "&app=" + app;
  const { container } = openStore(query);
  // oracle-change: The filter button opens a searchable combobox.
  expect(screen.getByRole("button", { name: /store.search/ }).textContent).toBe(
    "store.all",
  );
  expect(
    screen.queryByRole("link", { name: "store.openInAgentNative" }),
  ).toBeNull();
  expect(
    screen.queryByRole("link", { name: "store.modDetail.get" }),
  ).toBeNull();
  expect(container.querySelector('[href*="' + mod + '"]')).toBeNull();
  expect(
    container.querySelector('[href="/apps/mods/figcraft-agent-mentions/"]'),
  ).toBeTruthy();
});

it("renders every mod on the Mods page", () => {
  const { container } = render(<StorePages at={"/apps/mods/"} />);
  // oracle-change: the Mods page opens with a short headline for people new to mods.
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "store.modsWhat.heading",
  );
  expect(
    screen.queryByRole("link", { name: "store.openInAgentNative" }),
  ).toBeNull();
  expect(
    screen.queryByRole("link", { name: "store.modDetail.get" }),
  ).toBeNull();
  // Compare the DOM attributes directly. The selector engine missed links containing &.
  // The intro repeats one mod link, so check the catalog only.
  const catalog = container.querySelector<HTMLElement>("#browse");
  if (!catalog) throw new Error("Missing mods catalog");
  const links = within(catalog).getAllByRole("link");
  for (const mod of publicMods) {
    const href = "/apps/mods/" + mod.id + "/";
    const matches = links.filter((item) => item.getAttribute("href") === href);
    expect(matches).toHaveLength(1);
    expect(matches[0]?.textContent).toContain(modName(mod.id));
  }
});

it("shows what a mod does on the Mods page and drops the example while searching", () => {
  const { container } = render(<StorePages at="/apps/mods/" />);
  expect(container.querySelector("#" + modsIntroId)).toBeTruthy();
  const shots = () =>
    Array.from(
      container.querySelectorAll('img[src*="photocraft-darkroom-"]'),
      (image) => image.getAttribute("src"),
    );
  // oracle-change: one real app before and after its mod replaces the three-mod picker.
  expect(shots()).toEqual([
    "/store-preview/mods/photocraft-darkroom-after.webp",
    "/store-preview/mods/photocraft-darkroom-before.webp",
  ]);
  const search = screen.getByRole("searchbox");
  search.focus();
  fireEvent.change(search, { target: { value: "sidebar" } });
  expect(shots()).toEqual([]);
  expect(document.activeElement).toBe(search);
});

it("only advertises the unfiltered English mod mirror and excludes filter text", () => {
  const mirror = expect.objectContaining({
    type: "text/markdown",
    href: "https://www.agent-native.com/apps/mods.md",
  });
  expect(storeHubMeta("", true)).toContainEqual(mirror);
  const french = storeHubMeta("", true, "fr-fr", frFR);
  expect(french).not.toContainEqual(mirror);
  expect(french).toContainEqual({ name: "robots", content: "noindex" });
  expect(storeHubMeta("", false, "fr-fr", frFR)).toContainEqual({
    name: "robots",
    content: "noindex",
  });
  expect(storeHubMeta("", false)).toContainEqual(
    expect.objectContaining({
      type: "text/markdown",
      href: "https://www.agent-native.com/apps.md",
    }),
  );
  expect(french).toContainEqual({
    property: "og:description",
    // oracle-change: the Mods page description now explains what mods do.
    content: frFR.store.modsWhat.body,
  });
  for (const key of ["app", "mod", "category", "q", "tab"]) {
    const tags = storeHubMeta("?" + key + "=private-text", true);
    expect(tags).toContainEqual({ name: "robots", content: "noindex" });
    expect(tags).not.toContainEqual(mirror);
    expect(JSON.stringify(tags)).not.toContain("private-text");
  }
});

it("consolidates the old Mods tab without losing an app, query or selection", () => {
  const share = (path: string) =>
    storeSharePath(new URL(path, "https://www.agent-native.com"));
  expect(share("/apps/?tab=mods")).toBe("/apps/mods/");
  expect(share("/fr-fr/apps/?tab=mods&utm_source=desktop")).toBe(
    "/fr-fr/apps/mods/",
  );
  expect(share("/apps/?tab=apps")).toBeUndefined();
  // oracle-change: filtered Desktop shares now land on the Mods hub with their filters intact.
  expect(share("/apps/?tab=mods&app=t3")).toBe("/apps/mods/?app=t3");
  expect(share("/apps/?tab=mods&q=sidebar")).toBe("/apps/mods/?q=sidebar");
  expect(
    share("/fr-fr/apps/?tab=mods&app=figcraft&q=a%26b+%23&install=true"),
  ).toBe("/fr-fr/apps/mods/?app=figcraft&q=a%26b+%23");
  expect(share("/apps/?tab=apps&category=media&q=photo")).toBeUndefined();
  expect(share("/apps/?tab=mods&category=media")).toBe(
    "/apps/mods/?category=media",
  );
});

// oracle-change: every mod has one page, so an old address for it redirects there.
it("sends every old address of a mod to its page", () => {
  const share = (path: string) =>
    storeSharePath(new URL(path, "https://www.agent-native.com"));
  for (const { id } of publicMods) {
    expect(share("/apps/?tab=mods&mod=" + id)).toBe(`/apps/mods/${id}/`);
    expect(share("/apps/mods/?mod=" + id)).toBe(`/apps/mods/${id}/`);
    expect(share("/fr-fr/apps/mods/?mod=" + id)).toBe(
      `/fr-fr/apps/mods/${id}/`,
    );
  }
  for (const id of ["unknown", "mailspring-palette"]) {
    expect(share("/apps/?tab=mods&mod=" + id)).toBe("/apps/mods/");
    // A redirect here could come back with the same query and never end.
    expect(share("/apps/mods/?mod=" + id)).toBeUndefined();
  }
  expect(share("/apps/mods/")).toBeUndefined();
  expect(share("/apps/mods/simple-sidebar/")).toBeUndefined();
});

it.each([
  ["Excel", "gridcraft", "univer-unpivot-columns"],
  [
    "Figma simulate colorblindness",
    "figcraft",
    "figcraft-simulate-colorblindness",
  ],
  [
    "Figma simulate colorblindness",
    "openpencil",
    "openpencil-simulate-colorblindness",
  ],
  ["vscode", "code-server", "code-server-vertical-tabs"],
  ["Code OSS", "code-server", "code-server-vertical-tabs"],
  ["Visual Studio Code", "code-server", "code-server-vertical-tabs"],
  ["VS Code", "code-server", "code-server-vertical-tabs"],
  ["delete blank pages", "pdfcraft", "pdfcraft-find-blanks"],
  ["unpivot", "univer", "univer-unpivot-columns"],
])("finds %s in Apps and Mods for %s", (query, app, id) => {
  const q = "&q=" + encodeURIComponent(query);
  const view = openStore("tab=apps" + q);
  expect(
    view.container.querySelector(`a[href="/apps/store/${app}/"]`),
  ).toBeTruthy();
  expect(
    view.container.querySelector(`a[href="/apps/mods/${id}/"]`),
  ).toBeTruthy();
  view.unmount();
  const hub = openStore("tab=mods" + q);
  expect(
    hub.container.querySelector(`a[href="/apps/mods/${id}/"]`),
  ).toBeTruthy();
});

it("leaves unmatched searches empty", () => {
  const { container } = openStore("tab=apps&q=qxqzv92");
  expect(container.querySelector("[data-app-rows]")).toBeNull();
  expect(
    container.querySelector('a[href^="/apps/mods/"]:not([role="tab"])'),
  ).toBeNull();
});

it("serves English Store metadata when the root loader omits its inline catalog", () => {
  expect(storeHubMeta("", false, undefined, null)).toEqual(
    storeHubMeta("", false),
  );
  expect(
    storeHubMeta("?tab=apps&q=Excel", false, undefined, null),
  ).toContainEqual({ name: "robots", content: "noindex" });
});
