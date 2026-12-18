// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import frFR from "../../i18n/fr-FR";
import { loader, meta } from "../../routes/apps.store.$slug";
import { AppDetail, StoreApps } from "./store-apps";
import { STORE_META, storeAppsMeta, storeHubMeta } from "./store-meta";
import { hasModDetail } from "./store-mod-details";
import { modName } from "./store-mods-copy";
import { mods } from "./store-mods-data";
import { storeSharePath } from "./store-pages";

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
  const result = loadApp("design");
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
  const url = "https://www.agent-native.com/apps/store/design/";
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
          name: "Agent-Native Design",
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
  // oracle-change: tab navigation now uses anchors. Count template links separately.
  expect(
    paths('a[href^="/apps/"]:not([href^="/apps/store/"]):not([role="tab"])'),
  ).toEqual(["/apps/clips/", "/apps/design/"]);
  expect(paths("[data-app-rows] a")).toEqual([
    "/apps/store/calendar/",
    "/apps/store/clips/",
    "/apps/store/design/",
    "/apps/store/mail/",
  ]);
});

it.each(["mail", "calendar"])(
  "opens %s in Desktop without sending visitors to a different template",
  (slug) => {
    const result = loadApp(slug);
    if (!("app" in result)) throw new Error("Missing public app");
    render(
      <MemoryRouter>
        <AppDetail app={result.app} />
      </MemoryRouter>,
    );
    expect(
      screen
        .getByRole("link", { name: "store.openInAgentNative" })
        .getAttribute("href"),
    ).toBe("agentnative-app://store/app/" + slug);
    expect(
      screen.getByRole("link", { name: "store.download" }).getAttribute("href"),
    ).toBe("/download/");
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
  expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe("all");
  expect(
    screen.getByRole("link", { name: "store.openInApp" }).getAttribute("href"),
  ).toBe("agentnative-app://store/?tab=mods");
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
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "guides.mods",
  );
  expect(
    screen.getByRole("link", { name: "store.openInApp" }).getAttribute("href"),
  ).toBe("agentnative-app://store/?tab=mods");
  // Compare the DOM attributes directly. The selector engine missed links containing &.
  const links = screen.getAllByRole("link");
  for (const mod of mods) {
    const href = hasModDetail(mod)
      ? "/apps/mods/" + mod.id + "/"
      : "/apps/?tab=mods&mod=" + mod.id;
    const link = links.find((item) => item.getAttribute("href") === href);
    expect(link?.textContent).toContain(modName(mod.id));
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
  expect(french).toContainEqual({
    property: "og:description",
    content: frFR.store.installBody,
  });
  for (const key of ["app", "mod", "category", "q"]) {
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
