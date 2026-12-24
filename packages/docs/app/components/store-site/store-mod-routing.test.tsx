// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";

import sourceLock from "../../../../../mods/source-lock.json" with { type: "json" };
import { nativeApps } from "../../../../mods/src/native-apps";
import index from "../../../public/mods/index.json" with { type: "json" };
import { socialCards } from "../../../scripts/social-cards";
import deDE from "../../i18n/de-DE";
import enUS from "../../i18n/en-US";
import { buildAlternativesPages } from "../../lib/alternatives-pages.server";
import Detail, { loader, meta } from "../../routes/apps.mods.$slug";
import { agentNativeSocialImageUrl } from "../../seo";
import { canonicalPathForPath } from "../docs-seo";
import { SnackbarProvider } from "../website-redesign/ds/snackbar";
import commandMods from "./store-command-mods.json" with { type: "json" };
import { isReleased, storeApps } from "./store-content";
import { storeModMeta } from "./store-meta";
import * as eligibility from "./store-mod-details";
import { installCommand, publicHost } from "./store-mod-hosts";
import { modName, modSummary } from "./store-mods-copy";
import { isReleasedMod, modPicture, mods, modsForApp } from "./store-mods-data";
import {
  buildModPages,
  buildStorePages,
  publicMod,
  storeModPage,
  storeModPath,
  storeSharePath,
} from "./store-pages";

vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => ({ locale: "en-US" }),
  useT: () => (key: string, options?: { defaultValue?: string }) =>
    options?.defaultValue ?? key,
}));
afterEach(cleanup);

const site = "https://www.agent-native.com";
const cards = new Map(
  Array.from(socialCards("public"), (card) => [card.key, card]),
);
function cardFor(id: string) {
  const card = cards.get("mods/" + id);
  if (!card) throw new Error("Missing mod card " + id);
  return card.pictures
    ? site + "/store-preview/social/" + card.key + ".jpg?v=test"
    : agentNativeSocialImageUrl(card.title, card.subtitle);
}
const { hasModDetail, isModIndexable, modDetail } = eligibility;
const published = mods.filter(hasModDetail);
const byCommand = published.filter((mod) => installCommand(mod));
const inDesktop = published.filter((mod) => !installCommand(mod));
async function openMod(id: string) {
  const router = createMemoryRouter(
    [{ path: "/apps/mods/:slug", loader, Component: Detail }],
    {
      initialEntries: [
        "/apps/mods/" + id + "/?install=true&app=wrong&q=unrelated",
      ],
    },
  );
  onTestFinished(() => router.dispose());
  render(
    <SnackbarProvider>
      <RouterProvider router={router} />
    </SnackbarProvider>,
  );
  return {
    router,
    heading: await screen.findByRole("heading", { level: 1 }),
  };
}
function installLinks(mod: (typeof mods)[number]) {
  return {
    link: screen.queryByRole("link", {
      name: "openApp" in mod ? "store.open" : "store.openInAgentNative",
    }),
    primary: screen.queryByRole("link", { name: "store.modDetail.get" }),
  };
}

it("covers mods installed by command and mods installed in Desktop", () => {
  expect(byCommand).not.toHaveLength(0);
  expect(inDesktop).not.toHaveLength(0);
});

// oracle-change: a mod that Desktop can't install shows its command.
it.each(byCommand)("shows the command for $id", async (mod) => {
  await openMod(mod.id);
  expect(installLinks(mod)).toEqual({ link: null, primary: null });
  expect(document.querySelector("header code")?.textContent).toBe(
    "$ " + installCommand(mod),
  );
});

// oracle-change: a mod the Desktop release doesn't include yet has no Get or Open link.
it.each(inDesktop.filter((mod) => !isReleasedMod(mod)))(
  "shows no way to get $id yet",
  async (mod) => {
    await openMod(mod.id);
    expect(installLinks(mod)).toEqual({ link: null, primary: null });
  },
);

it.each(inDesktop.filter(isReleasedMod))(
  "offers $id in Desktop",
  async (mod) => {
    await openMod(mod.id);
    const { link, primary } = installLinks(mod);
    expect(primary?.getAttribute("href")).toBe(
      "/download/#store=mod/" + mod.id,
    );
    expect(link?.nextElementSibling).toBe(primary);
    expect(link?.getAttribute("href")).toBe(
      "openApp" in mod
        ? "agentnative-app://store/app/" + mod.app
        : "agentnative-app://store/mod/" + mod.id,
    );
  },
);

it.each(published)(
  "opens the exact mod from $id with unrelated query parameters",
  async (mod) => {
    const path = "/apps/mods/" + mod.id + "/";
    const { router, heading } = await openMod(mod.id);
    // oracle-change: The listing heading identifies the installed command.
    expect(heading.textContent).toBe(modName(mod.id));
    // oracle-change: a host without a listing has no page to link to.
    const listed = storeApps.some((app) => app.id === mod.app);
    const host = screen.queryByRole("link", {
      name: "store.modDetail.about",
    });
    expect(host?.getAttribute("href")).toBe(
      listed ? "/apps/store/" + mod.app + "/" : undefined,
    );
    // Mail and Calendar don't publish their source.
    const closedSource = ["mail", "calendar"].includes(mod.app);
    expect(
      closedSource &&
        document.body.textContent.includes("store.modDetail.alternativeInfo"),
    ).toBe(false);
    const siblings = modsForApp(mod.app).filter((item) => item.id !== mod.id);
    const cards = [...document.querySelectorAll('#mods [id^="mod-"]')];
    expect(cards.length > 0).toBe(siblings.length > 0);
    // oracle-change: Keep all siblings discoverable and cap full-size artwork at four.
    expect(cards).toHaveLength(siblings.length);
    expect(
      // oracle-change: Count full-size cards by their poster; a row that plays a clip is a div too.
      document.querySelectorAll('#mods [id^="mod-"]:has(.store-poster)').length,
    ).toBeLessThanOrEqual(4);
    expect(
      cards.every((card) =>
        siblings.some((item) => card.id === "mod-" + item.id),
      ),
    ).toBe(true);
    const head = meta({
      loaderData: { mod, card: cardFor(mod.id) },
      matches: [],
      params: { slug: mod.id },
      location: router.state.location,
    });
    expect(head).toContainEqual({
      property: "og:image",
      content: cardFor(mod.id),
    });
    expect(JSON.stringify(head)).not.toContain("unrelated");
    expect(
      screen
        .getByRole("link", { name: "store.seeAllMods" })
        .getAttribute("href"),
    ).toBe("/apps/mods/");
    expect(
      screen
        .getAllByRole("link")
        .some(
          (anchor) =>
            anchor.getAttribute("href") === "/apps/store/" + mod.app + "/",
        ),
    ).toBe(listed);
    // oracle-change: App pages own comparisons. Feature pages link to the host.
    expect(
      screen.queryByRole("link", { name: "alternatives.title" }),
    ).toBeNull();
    const encoded = mod.id.replaceAll("-", "%2D");
    const old = new URL(
      site +
        "/fr-fr/apps/?tab=mods&mod=" +
        encoded +
        "&app=wrong&q=unrelated&install=true",
    );
    expect(storeSharePath(old)).toBe("/fr-fr" + path);
    expect(canonicalPathForPath("/fr-fr/apps/mods/" + encoded)).toBe(
      "/fr-fr" + path,
    );
  },
);

it("lists every source mod of a native app as installed by command", () => {
  const listed = Object.keys(sourceLock).filter((path) => {
    const [app, id] = path.split("/");
    return (
      nativeApps.some((native) => native.id === app) &&
      mods.some((mod) => mod.id === id)
    );
  });
  expect(listed.length).toBeGreaterThan(0);
  expect(
    commandMods
      .map((id) => mods.find((mod) => mod.id === id)?.app + "/" + id)
      .sort(),
    "Run pnpm --filter @agent-native/mod catalog",
  ).toEqual(listed.sort());
  const pages = buildStorePages(undefined);
  for (const id of commandMods) {
    const page = pages.find((entry) => entry.path === "/apps/mods/" + id + "/");
    // oracle-change: a page shows its command once a release includes the mod.
    expect(page?.markdown.includes("~~~sh\nnpx an-mod@latest ")).toBe(
      isReleased(id),
    );
    expect(page?.markdown).not.toContain("/download/");
    expect(index.mods.find((mod) => mod.id === id)?.url).toBe(
      site + "/apps/mods/" + id + "/",
    );
  }
});

it("publishes the flowchart result", () => {
  const pages = buildStorePages(undefined);
  const flowchart = pages.find(
    (page) => page.path === "/apps/mods/excalidraw-tidy-diagram/",
  );
  expect(flowchart?.markdown).toContain("excalidraw-tidy-diagram.webp");
  expect(flowchart?.markdown).toContain("#store=mod/excalidraw-tidy-diagram");
});

it("adds the code that the translated steps mention to their markdown", () => {
  const path = "/de-de/apps/mods/excalidraw-insert-equation/";
  const page = buildModPages("de-DE", deDE).find((item) => item.path === path);
  expect(page?.markdown).toContain("~~~\n\\sigma = \\sqrt{");
});

it("puts the equation before the exercise in the English markdown", () => {
  const path = "/apps/mods/excalidraw-insert-equation/";
  const page = buildModPages("en-US", enUS).find((item) => item.path === path);
  const parts = page?.markdown.split("~~~latex\n\\sigma = \\sqrt{");
  expect(parts).toHaveLength(2);
  expect(parts?.[0]).not.toContain("## Turn it into the variance formula");
  expect(parts?.[1]).toContain("## Turn it into the variance formula");
});

it("keeps the SVG-Edit catalog guide accessible but out of search", () => {
  const pages = buildStorePages(undefined);
  const svg = publicMod("svgedit-merge-shades");
  if (!svg) throw new Error("Missing SVG-Edit guide");
  expect(modDetail(svg)).toMatchObject({
    screenshot: modPicture("svgedit-merge-shades"),
    before: undefined,
  });
  expect(storeModMeta(svg, undefined, true)).toContainEqual({
    name: "robots",
    content: "noindex",
  });
  expect(pages.some((page) => page.path === storeModPath(svg))).toBe(false);
});

it("indexes only complete records and shares cards while retaining original screenshots in structured data", () => {
  const pages = buildStorePages(undefined).filter(
    (p) => p.path.startsWith("/apps/mods/") && p.path !== "/apps/mods/",
  );
  expect(published.length).toBeGreaterThan(0);
  expect(new Set(pages.map((page) => page.title)).size).toBe(pages.length);
  expect(new Set(pages.map((page) => page.description)).size).toBe(
    pages.length,
  );
  expect(pages.map((p) => p.path).sort()).toEqual(
    published
      .filter(isModIndexable)
      .map((mod) => "/apps/mods/" + mod.id + "/")
      .sort(),
  );
  for (const mod of published) {
    const detail = modDetail(mod);
    if (!detail) throw new Error(mod.id);
    const tags = storeModMeta(mod, undefined, true, undefined, cardFor(mod.id));
    const path = "/apps/mods/" + mod.id + "/";
    expect(storeModMeta(mod, undefined, false)).toContainEqual({
      name: "robots",
      content: "noindex",
    });
    const image = site + detail.screenshot;
    expect(tags).toContainEqual({
      property: "og:image",
      content: cardFor(mod.id),
    });
    expect(tags).toContainEqual({
      name: "twitter:image",
      content: cardFor(mod.id),
    });
    const indexable = isModIndexable(mod);
    expect(
      tags.filter((tag) => "name" in tag && tag.name === "robots"),
    ).toEqual(indexable ? [] : [{ name: "robots", content: "noindex" }]);
    const mirrors = tags.filter(
      (tag) => "type" in tag && tag.type === "text/markdown",
    );
    expect(mirrors).toEqual(
      indexable
        ? [
            {
              tagName: "link",
              rel: "alternate",
              type: "text/markdown",
              href: site + path.slice(0, -1) + ".md",
            },
          ]
        : [],
    );
    expect(tags.some((tag) => "script:ld+json" in tag)).toBe(indexable);
    if (!indexable) continue;
    const page = pages.find((entry) => entry.path === path);
    const app = publicHost(mod.app);
    if (!app) throw new Error(mod.app);
    expect(page?.title).toContain(app.name);
    expect(page?.markdown).toContain(detail.workflow);
    expect(tags).toContainEqual({ title: page?.title });
    expect(tags).toContainEqual({
      name: "description",
      content: page?.description,
    });
    expect(tags).toContainEqual({
      "script:ld+json": expect.objectContaining({
        "@graph": expect.arrayContaining([
          expect.objectContaining({
            "@type": "SoftwareApplication",
            url: site + path,
            description: page?.description,
            featureList: "id" in detail ? detail.task : detail.workflow,
            softwareRequirements: app.name,
            image,
          }),
          expect.objectContaining({ "@type": "BreadcrumbList" }),
        ]),
      }),
    });
  }
});

// oracle-change: Comparison intent belongs to app pages. Mod snippets describe the task.
it.each(published)("keeps $id focused on its own workflow", (mod) => {
  const { title, description, detail, name, app } = storeModPage(mod);
  const task = "id" in detail ? detail.task : name;
  expect(title.startsWith(name)).toBe(true);
  expect(title).toContain(task);
  expect(title).toContain(app.name);
  expect(description.length).toBeGreaterThan(0);
  expect(description).toBe(modSummary(mod.id));
  expect(title + " " + description).not.toMatch(/alternative to/i);
  expect(storeModMeta(mod, undefined, true)).toEqual(
    expect.arrayContaining([
      { title },
      { property: "og:title", content: title },
      { name: "twitter:title", content: title },
      { name: "description", content: description },
      { property: "og:description", content: description },
      { name: "twitter:description", content: description },
    ]),
  );
});

it("returns a 404 for missing and unillustrated slugs", () => {
  const request = new Request(site + "/apps/mods/unknown/");
  for (const slug of [
    "unknown",
    "../install",
    ...mods.filter((mod) => !hasModDetail(mod)).map((mod) => mod.id),
  ]) {
    expect(loader({ request, params: { slug } })).toMatchObject({
      data: null,
      init: { status: 404 },
    });
  }
});

it("publishes an eligible record in the sitemap input, both related mirrors and localized schema", () => {
  const mod = published.find((item) => item.id === "figcraft-classic-tools");
  if (!mod) throw new Error("Missing Classic UI");
  // oracle-change: Exercise the actual verified listing and its localized mirror.
  expect(isModIndexable(mod)).toBe(true);
  const path = "/apps/mods/" + mod.id + "/";
  const pages = buildStorePages(undefined);
  for (const ref of ["/apps/mods/", "/apps/store/figcraft/"]) {
    expect(pages.find((page) => page.path === ref)?.markdown).toContain(
      "](" + path + ")",
    );
  }
  // oracle-change: Markdown follows the same mod → app → comparison path.
  expect(pages.find((page) => page.path === path)?.markdown).not.toContain(
    "/apps/alternatives/",
  );
  expect(pages.find((page) => page.path === path)?.markdown).toContain(
    "](/apps/store/figcraft/)",
  );
  expect(
    pages.find((page) => page.path === "/apps/store/figcraft/")?.markdown,
  ).toContain("](/apps/alternatives/figma/)");
  expect(buildStorePages("false")).toEqual([]);
  const tags = storeModMeta(mod, "de-de", true, deDE.store, cardFor(mod.id));
  expect(tags).toContainEqual(
    expect.objectContaining({
      property: "og:image:alt",
      content: storeModPage(mod, deDE.store).name,
    }),
  );
  expect(tags).toContainEqual(
    expect.objectContaining({
      name: "description",
      content: expect.stringContaining(deDE.store.modSummaries[mod.id]),
    }),
  );
  expect(tags).toContainEqual(
    expect.objectContaining({
      type: "text/markdown",
      href: site + "/de-de" + path.slice(0, -1) + ".md",
    }),
  );
  expect(tags).toContainEqual({
    "script:ld+json": expect.objectContaining({
      "@graph": expect.arrayContaining([
        expect.objectContaining({
          "@type": "SoftwareApplication",
          url: site + "/de-de" + path,
          softwareRequirements: "FigCraft",
        }),
        expect.objectContaining({
          "@type": "BreadcrumbList",
          itemListElement: [
            expect.objectContaining({ item: site + "/de-de/apps/mods/" }),
            expect.objectContaining({ item: site + "/de-de" + path }),
          ],
        }),
      ]),
    }),
  });
});

it("canonicalizes encoded Store slugs without decoding path separators", () => {
  expect(canonicalPathForPath("/apps/store/%66igcraft/")).toBe(
    "/apps/store/figcraft/",
  );
  expect(canonicalPathForPath("/apps/mods/unknown%2Froute/")).toBe(
    "/apps/mods/unknown%2Froute/",
  );
});

it("keeps the CLI index aligned with Store labels and reachable listing URLs", () => {
  // The ordered Store catalog comes first. Packages without a Store listing
  // follow it and link directly to their public source directories.
  const listings = index.mods.slice(0, mods.length);
  expect(listings.map(({ id }) => id)).toEqual(mods.map(({ id }) => id));
  for (const mod of mods) {
    const path = publicMod(mod.id)
      ? storeModPath(mod)
      : "/apps/?tab=mods&mod=" + mod.id;
    expect(listings.find((entry) => entry.id === mod.id)).toMatchObject({
      app: mod.app,
      title: modName(mod.id),
      summary: modSummary(mod.id),
      url: site + path,
    });
  }
});

it("indexes each pinned source mod once and routes unlisted packages to GitHub", () => {
  const packages = index.mods.flatMap(({ app, source }) =>
    source ? [app + "/" + source.id] : [],
  );
  expect(packages.sort()).toEqual(Object.keys(sourceLock).sort());
  expect(new Set(index.mods.map(({ id }) => id)).size).toBe(index.mods.length);
  for (const entry of index.mods.slice(mods.length)) {
    expect(entry).toMatchObject({
      status: "source",
      source: { id: entry.id },
      url: `https://github.com/BuilderIO/agent-native/tree/main/mods/${entry.app}/${entry.id}`,
    });
  }
});

it("leaves NoteCraft's download links out of every plain-text page", () => {
  const text = [
    ...buildStorePages(undefined),
    ...buildAlternativesPages("true"),
  ]
    .map((page) => page.markdown)
    .join("\n");
  expect(text).toContain("#store=app/appflowy");
  expect(text).not.toMatch(/#store=(app|mod)\/notecraft/);
});
