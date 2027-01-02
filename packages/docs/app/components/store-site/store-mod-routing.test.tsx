// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";

import sourceLock from "../../../../../mods/source-lock.json" with { type: "json" };
import index from "../../../public/mods/index.json" with { type: "json" };
import { socialCards } from "../../../scripts/social-cards";
import deDE from "../../i18n/de-DE";
import enUS from "../../i18n/en-US";
import { buildAlternativesPages } from "../../lib/alternatives-pages.server";
import Detail, { loader, meta } from "../../routes/apps.mods.$slug";
import { canonicalPathForPath } from "../docs-seo";
import { SnackbarProvider } from "../website-redesign/ds/snackbar";
import commandMods from "./store-command-mods.json" with { type: "json" };
import {
  isReleased,
  isWithheldFromDesktop,
  storeApps,
  withdrawnMods,
} from "./store-content";
import { stripHighlights } from "./store-highlights";
import { storeModMeta } from "./store-meta";
import { modBenefits } from "./store-mod-benefits";
import * as eligibility from "./store-mod-details";
import { installCommand, needsTerminal, publicHost } from "./store-mod-hosts";
import { modName, modSummary } from "./store-mods-copy";
import {
  isReleasedMod,
  modPicture,
  mods,
  modsForApp,
  modVideo,
  publicMods,
} from "./store-mods-data";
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
  if (!card) return undefined;
  return site + "/store-preview/social/" + card.key + ".jpg?v=test";
}
const { isModIndexable, modDetail } = eligibility;
const published = publicMods;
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

it("credits the original Foyer film on the bundle page", async () => {
  await openMod("foyer");
  const link = screen.getByRole("link", { name: /Foyer video by @_spacepi/ });
  expect(link.getAttribute("href")).toBe(
    "https://x.com/_spacepi/status/2138711609396941103",
  );
});

it.each(["j3-code", "workspace-panel", "image-switcher"])(
  "credits the original video on the %s listing",
  async (id) => {
    await openMod(id);
    const link = screen.getByRole("link", { name: /J3 Code video by @worlz_/ });
    expect(link.getAttribute("href")).toBe(
      "https://x.com/worlz_/status/2138319201064419771",
    );
  },
);

// oracle-change: the command opens from a button beside Get, or on its own where Desktop can't install the mod.
it.each(published)(
  "offers $id only the ways it can be installed",
  async (mod) => {
    await openMod(mod.id);
    const primary = screen.queryByRole("link", { name: "store.modDetail.get" });
    const desktop = isReleasedMod(mod) && !needsTerminal(mod);
    expect(primary?.getAttribute("href")).toBe(
      desktop ? "/download/#store=mod/" + mod.id : undefined,
    );
    // oracle-change: beside Get, one icon shows left of it at sm and one right of it below that.
    const icons = !installCommand(mod) ? 0 : desktop ? 2 : 1;
    expect(
      screen.queryAllByRole("button", { name: "store.modInstallOptions" }),
    ).toHaveLength(icons);
    // oracle-change: the link into Desktop is inside the Get dialog.
    expect(document.querySelector('a[href^="agentnative-app:"]')).toBeNull();
    expect(document.querySelector("header code")).toBeNull();
  },
);

it.each(published)(
  "opens the exact mod from $id with unrelated query parameters",
  async (mod) => {
    const path = "/apps/mods/" + mod.id + "/";
    const { router, heading } = await openMod(mod.id);
    const benefits = modDetail(mod) ? undefined : modBenefits(mod.id, "en-US");
    // oracle-change: Inline emphasis splits text nodes. Each complete line must appear once, without markers.
    expect(document.body.textContent).not.toContain("**");
    const lines = benefits
      ? ([
          [benefits.intro, "P"],
          ...benefits.points.map((point) => [point, "LI"] as const),
          [benefits.howTo, "P"],
        ] as const)
      : [];
    for (const [text, tag] of lines) {
      const line = screen.getByText(
        (_, node) => node?.textContent === stripHighlights(text),
        { selector: "p, li" },
      );
      expect(line.tagName).toBe(tag);
    }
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
    const card = cardFor(mod.id);
    expect(card).toBeTruthy();
    const head = meta({
      loaderData: { mod, ...(card && { card }) },
      matches: [],
      params: { slug: mod.id },
      location: router.state.location,
    });
    expect(head).toContainEqual({
      property: "og:image",
      content: card,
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

// oracle-change: every source mod has a command now, beside Get where Desktop can install it.
it("lists every source mod with its command", () => {
  const listed = index.mods
    .slice(0, mods.length)
    .filter(({ source }) => source)
    .map(({ id }) => id);
  expect(listed.length).toBeGreaterThan(0);
  expect(commandMods, "Run pnpm --filter @agent-native/mod catalog").toEqual(
    listed,
  );
  const pages = buildStorePages(undefined);
  for (const id of commandMods) {
    const mod = mods.find((entry) => entry.id === id);
    if (!mod) throw new Error(id);
    // oracle-change: a page shows its command once a release includes the mod.
    const markdown = pages
      .filter((entry) => entry.path === "/apps/mods/" + id + "/")
      .map((page) => ({
        command: page.markdown.includes("~~~sh\nnpx an-mod@latest "),
        download: page.markdown.includes("/download/"),
      }));
    expect(markdown).toEqual(
      markdown.map(() => ({
        // oracle-change: a Desktop-withheld mod keeps its terminal command.
        command: isReleasedMod(mod) || isWithheldFromDesktop(mod.id),
        download: isReleasedMod(mod) && !needsTerminal(mod),
      })),
    );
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
  // oracle-change: a clip that plays alone shows its own still in the markdown.
  expect(flowchart?.markdown).toContain(
    // oracle-change: The technical upload diagram replaces the trip board.
    "excalidraw-tidy-diagram-result.webp",
  );
  expect(flowchart?.markdown).toContain("#store=mod/excalidraw-tidy-diagram");
});

it("shows only the clip's still in the markdown of mods whose clip plays alone", () => {
  const pages = buildModPages("en-US", enUS);
  const shown = publicMods.flatMap((mod) => {
    const still = modVideo(mod)?.alone;
    const page = pages.find((item) => item.path === storeModPath(mod));
    return still && page ? [{ still, markdown: page.markdown }] : [];
  });
  expect(shown.length).toBeGreaterThan(0);
  for (const { still, markdown } of shown) {
    const pictures = markdown
      .split("\n")
      .filter((line) => line.startsWith("!["));
    expect(pictures).toHaveLength(1);
    expect(pictures[0]).toContain(`![${still.alt}](${still.poster})`);
  }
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
    const card = cardFor(mod.id);
    const tags = storeModMeta(mod, undefined, true, undefined, card);
    const path = "/apps/mods/" + mod.id + "/";
    expect(storeModMeta(mod, undefined, false)).toContainEqual({
      name: "robots",
      content: "noindex",
    });
    const pictures = [{ property: "og:image" }, { name: "twitter:image" }];
    expect(card).toBeTruthy();
    expect(tags).toEqual(
      expect.arrayContaining(
        pictures.map((tag) => ({ ...tag, content: card })),
      ),
    );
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
    if (!indexable || !detail) continue;
    const image = site + detail.screenshot;
    const page = pages.find((entry) => entry.path === path);
    const app = publicHost(mod.app);
    if (!app) throw new Error(mod.app);
    expect(page?.title).toContain(app.name);
    // oracle-change: Two English pages show one how-to line in place of the longer steps.
    expect(page?.markdown).toContain(
      modBenefits(mod.id, "en-US")?.howTo ?? detail.workflow,
    );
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
  const task = detail && "id" in detail ? detail.task : name;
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

// oracle-change: every mod of a listed app has a page. A retired app's mods don't.
// Unknown well-formed slugs defer to community resolution after hydration,
// where a missing listing still renders the 404.
it("returns a 404 for malformed slugs and defers other slugs to community resolution", () => {
  const request = new Request(site + "/apps/mods/unknown/");
  expect(loader({ request, params: { slug: "../install" } })).toMatchObject({
    data: null,
    init: { status: 404 },
  });
  for (const slug of [
    "unknown",
    ...mods.filter((mod) => !publicMod(mod.id)).map((mod) => mod.id),
  ]) {
    expect(loader({ request, params: { slug } })).toEqual({
      communitySlug: slug,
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
    const path = publicMod(mod.id) ? storeModPath(mod) : "/apps/mods/";
    expect(listings.find((entry) => entry.id === mod.id)).toMatchObject({
      app: mod.app,
      title: modName(mod.id),
      summary: modSummary(mod.id),
      url: site + path,
    });
  }
});

it("offers the Smooth brush package verified in Desktop 0.2.2233", () => {
  const id = "photocraft-smooth-brush";
  const patch =
    "f4ae200fd147eaca62da4aa13ad31423025f027d0e5cc1202ebd9e9de99d6600";
  expect(commandMods).toContain(id);
  expect(index.mods.find((mod) => mod.id === id)).toMatchObject({
    app: "photocraft",
    status: "source",
    source: { id, version: 2, patch, identity: patch },
  });
});

it("indexes each pinned source mod once and routes unlisted packages to GitHub", () => {
  const packages = index.mods.flatMap(({ app, source }) =>
    source ? [app + "/" + source.id] : [],
  );
  // oracle-change: a withdrawn package stays pinned for removal and must have no live source.
  const available = Object.keys(sourceLock).filter(
    (path) => !withdrawnMods.has(path.slice(path.indexOf("/") + 1)),
  );
  expect(packages.sort()).toEqual(available.sort());
  for (const id of withdrawnMods) {
    expect(isReleased(id)).toBe(false);
    expect(commandMods).not.toContain(id);
    expect(index.mods.find((mod) => mod.id === id)?.source).toBeUndefined();
  }
  expect(new Set(index.mods.map(({ id }) => id)).size).toBe(index.mods.length);
  for (const entry of index.mods.slice(mods.length)) {
    expect(publicHost(entry.app)).toBeUndefined();
    expect(entry).toMatchObject({
      status: "source",
      source: { id: entry.id },
      url: `https://github.com/BuilderIO/agent-native/tree/main/mods/${entry.app}/${entry.id}`,
    });
  }
});

it("links to NoteCraft's download and leaves held apps out of every plain-text page", () => {
  const text = [
    ...buildStorePages(undefined),
    ...buildAlternativesPages("true"),
  ]
    .map((page) => page.markdown)
    .join("\n");
  expect(text).toContain("#store=app/appflowy");
  // oracle-change: NoteCraft can be installed again, so its links are back.
  expect(text).toContain("#store=app/notecraft");
  expect(text).toContain("#store=mod/excalidraw-run-diagram");
  // oracle-change: Desktop 0.2.2527 supports Explode layers.
  expect(text).toContain("#store=mod/figcraft-explode-layers");
  for (const id of withdrawnMods)
    expect(text).not.toContain("#store=mod/" + id);
  expect(text).toContain("an-mod@latest figcraft figcraft-explode-layers");
  for (const { id } of storeApps.filter((app) => !isReleased(app.id)))
    expect(text).not.toMatch(new RegExp("#store=(app|mod)/" + id));
});

// oracle-change(packages/mods/tests/excalidraw-dark.test.mjs): Retired the standalone excalidraw-dark mod from the Store catalog and package registry.
it("retires excalidraw-dark from the catalog and redirects its live URLs to Excalidraw", () => {
  expect(sourceLock).not.toHaveProperty("excalidraw/excalidraw-dark");
  expect(commandMods).not.toContain("excalidraw-dark");
  expect(
    new Set<string>(mods.map((mod) => mod.id)).has("excalidraw-dark"),
  ).toBe(false);
  expect(
    index.mods.find((mod) => mod.id === "excalidraw-dark"),
  ).toBeUndefined();
  expect(publicMod("excalidraw-dark")).toBeUndefined();

  expect(
    storeSharePath(
      new URL(
        "https://www.agent-native.com/apps/?tab=mods&mod=excalidraw-dark",
      ),
    ),
  ).toBe("/apps/store/excalidraw/");
  expect(
    storeSharePath(
      new URL(
        "https://www.agent-native.com/de-de/apps/mods/?mod=excalidraw-dark",
      ),
    ),
  ).toBe("/de-de/apps/store/excalidraw/");

  const response = loader({
    params: { slug: "excalidraw-dark" },
    request: new Request(
      "https://www.agent-native.com/apps/mods/excalidraw-dark/",
    ),
  });
  expect(response).toBeInstanceOf(Response);
  expect((response as Response).status).toBe(301);
  expect((response as Response).headers.get("location")).toBe(
    "/apps/store/excalidraw/",
  );
});
