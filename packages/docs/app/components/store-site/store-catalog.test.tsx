// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import frFR from "../../i18n/fr-FR";
import { loader, meta } from "../../routes/apps.store.$slug";
import { AppDetail, StoreApps } from "./store-apps";
import { STORE_META, storeAppsMeta, storeHubMeta } from "./store-meta";
import { hasModDetail } from "./store-mod-details";
import { modName } from "./store-mods-copy";
import { mods } from "./store-mods-data";
import { modsIntroId, storeSharePath } from "./store-pages";

vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => ({ locale: "en-US" }),
  useT: () => (key: string, options?: { defaultValue?: string }) =>
    options?.defaultValue ?? key,
}));
afterEach(cleanup);

function openStore(query: string) {
  return render(
    <MemoryRouter initialEntries={["/apps/?" + query]}>
      <StoreApps />
    </MemoryRouter>,
  );
}

function loadApp(slug: string) {
  return loader({
    params: { slug },
    request: new Request(
      "https://www.agent-native.com/apps/store/" + slug + "/",
    ),
  });
}

it("publishes a matching app identity and Markdown link only for listed apps", () => {
  const result = loadApp("figcraft");
  if (!("app" in result)) throw new Error("Missing Store detail");
  const { app } = result;
  function tags(slug: string) {
    return meta({
      loaderData: { app: { ...app, id: slug } },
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
  const selections = Array.from(
    container.querySelectorAll<HTMLAnchorElement>("a[href]"),
  ).filter((link) => new URL(link.href).searchParams.has("mod"));
  expect(selections.length).toBeGreaterThan(0);
  for (const link of selections) {
    const id = new URL(link.href).searchParams.get("mod");
    expect(["calendar", "clips", "design", "mail"]).toContain(
      mods.find((mod) => mod.id === id)?.app,
    );
  }
  expect(
    paths('a[href^="/apps/"]:not([href^="/apps/store/"]):not([role="tab"])'),
  ).toEqual(selections.map((link) => link.pathname));
  expect(paths("[data-app-rows] a")).toEqual([
    "/apps/store/calendar/",
    "/apps/store/clips/",
    "/apps/store/design/",
    "/apps/store/mail/",
  ]);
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
    expect(
      container.querySelector(
        `#mods img[src*="/store-preview/mods/${mod}.webp"]`,
      ),
    ).not.toBeNull();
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
  expect(storeAppsMeta("?" + query)).toEqual(STORE_META.apps);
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
  expect(container.querySelector('[href*="mod=' + mod + '"]')).toBeNull();
  expect(
    container.querySelector('[href*="mod=figcraft-agent-mentions"]'),
  ).toBeTruthy();
});

it("links to the Mods catalog and renders every mod on the hub", () => {
  const browse = openStore("");
  expect(
    screen.getByRole("tab", { name: "guides.mods" }).getAttribute("href"),
  ).toBe("/apps/mods/");
  browse.unmount();
  render(
    <MemoryRouter initialEntries={["/apps/mods/"]}>
      <StoreApps />
    </MemoryRouter>,
  );
  // oracle-change: the Mods page heading now explains what mods do.
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "store.modsWhat.title",
  );
  expect(
    screen.queryByRole("link", { name: "store.openInAgentNative" }),
  ).toBeNull();
  expect(
    screen.queryByRole("link", { name: "store.modDetail.get" }),
  ).toBeNull();
  // Compare the DOM attributes directly. The selector engine missed links containing &.
  // oracle-change: the explainer above the catalog repeats three mod links, so check the catalog panel only.
  const links = within(screen.getByRole("tabpanel")).getAllByRole("link");
  for (const mod of mods) {
    const href = hasModDetail(mod)
      ? "/apps/mods/" + mod.id + "/"
      : "/apps/?tab=mods&mod=" + mod.id;
    const matches = links.filter((item) => item.getAttribute("href") === href);
    expect(matches).toHaveLength(1);
    expect(matches[0]?.textContent).toContain(modName(mod.id));
  }
});

it("explains mods on the main page and skips it for searches and app views", () => {
  const hub = (search = "") =>
    render(
      <MemoryRouter initialEntries={["/apps/mods/" + search]}>
        <StoreApps />
      </MemoryRouter>,
    );
  const { container, unmount } = hub();
  expect(container.querySelector("#" + modsIntroId)).toBeTruthy();
  const visible = () =>
    Array.from(
      container.querySelectorAll<HTMLImageElement>("figure img[width='1600']"),
    )
      .filter((image) => !image.parentElement?.classList.contains("invisible"))
      .map((image) => image.getAttribute("src"));
  expect(visible()).toEqual([
    "/store-preview/mods/photocraft-darkroom-before.webp",
    "/store-preview/mods/photocraft-darkroom-after.webp",
  ]);
  fireEvent.click(screen.getByRole("button", { name: "Tidy diagram" }));
  expect(visible()).toEqual([
    "/store-preview/mods/excalidraw-tidy-diagram-before.webp",
    "/store-preview/mods/excalidraw-tidy-diagram-result.webp",
  ]);
  const search = screen.getByRole("searchbox");
  search.focus();
  fireEvent.change(search, { target: { value: "sidebar" } });
  expect(container.querySelector("#" + modsIntroId)).toBeNull();
  expect(document.activeElement).toBe(search);
  unmount();
  for (const filter of ["?app=figcraft", "?q=table", "?mod=simple-sidebar"]) {
    const view = hub(filter);
    expect(view.container.querySelector("#" + modsIntroId)).toBeNull();
    view.unmount();
  }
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
  for (const filter of ["mod=simple-sidebar", "mod=unknown"]) {
    expect(share("/apps/?tab=mods&" + filter)).toBeUndefined();
  }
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
