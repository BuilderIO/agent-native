// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import deDE from "../../i18n/de-DE";
import Detail, { loader, meta } from "../../routes/apps.mods.$slug";
import { canonicalPathForPath } from "../docs-seo";
import { storeModMeta } from "./store-meta";
import * as eligibility from "./store-mod-details";
import { modName } from "./store-mods-copy";
import { mods } from "./store-mods-data";
import { buildStorePages, storeSharePath } from "./store-pages";

vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => ({ locale: "en-US" }),
  useT: () => (key: string, options?: { defaultValue?: string }) =>
    options?.defaultValue ?? key,
}));
afterEach(cleanup);

const site = "https://www.agent-native.com";
const { hasModDetail, isModIndexable, modDetail } = eligibility;
const published = mods.filter(hasModDetail);

it.each(published)(
  "opens the exact mod from $id with unrelated query parameters",
  async (mod) => {
    const path = "/apps/mods/" + mod.id + "/";
    const initial = path + "?install=true&app=wrong&q=unrelated";
    const router = createMemoryRouter(
      [{ path: "/apps/mods/:slug", loader, Component: Detail }],
      { initialEntries: [initial] },
    );
    try {
      render(<RouterProvider router={router} />);
      expect(
        (await screen.findByRole("heading", { level: 1 })).textContent,
      ).toBe(modName(mod.id));
      const head = meta({
        loaderData: { mod },
        matches: [],
        params: { slug: mod.id },
        location: router.state.location,
      });
      expect(head).toContainEqual({
        property: "og:image",
        content: site + modDetail(mod)?.screenshot,
      });
      expect(JSON.stringify(head)).not.toContain("unrelated");
      const link = screen.getByRole("link", { name: "store.openInApp" });
      expect(link.getAttribute("href")).toBe(
        "agentnative-app://store/mod/" + mod.id,
      );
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
      ).toBe(true);
      if (mod.id === "figcraft-classic-tools") {
        expect(
          screen
            .getByRole("link", { name: "alternatives.title" })
            .getAttribute("href"),
        ).toBe("/apps/alternatives/figma/");
      }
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
    } finally {
      router.dispose();
    }
  },
);

it("indexes only complete records and uses each original screenshot for sharing", () => {
  const pages = buildStorePages(undefined).filter(
    (p) => p.path.startsWith("/apps/mods/") && p.path !== "/apps/mods/",
  );
  expect(published.length).toBeGreaterThan(0);
  expect(pages.map((p) => p.path).sort()).toEqual(
    published
      .filter(isModIndexable)
      .map((mod) => "/apps/mods/" + mod.id + "/")
      .sort(),
  );
  for (const mod of published) {
    const detail = modDetail(mod);
    if (!detail) throw new Error(mod.id);
    const tags = storeModMeta(mod, undefined, true);
    const path = "/apps/mods/" + mod.id + "/";
    expect(storeModMeta(mod, undefined, false)).toContainEqual({
      name: "robots",
      content: "noindex",
    });
    const image = site + detail.screenshot;
    expect(tags).toContainEqual({ property: "og:image", content: image });
    expect(tags).toContainEqual({ name: "twitter:image", content: image });
    if (detail.alternative) {
      for (const key of [
        "title",
        "og:title",
        "twitter:title",
        "description",
        "og:description",
        "twitter:description",
      ]) {
        const tag = tags.find(
          (item) =>
            ("name" in item && item.name === key) ||
            ("property" in item && item.property === key) ||
            (key === "title" && "title" in item),
        );
        expect(
          tag &&
            ("title" in tag ? tag.title : "content" in tag ? tag.content : ""),
        ).toContain(detail.alternative);
      }
    }
    const excluded = { name: "robots", content: "noindex" };
    const mirror = expect.objectContaining({
      type: "text/markdown",
      href: site + path.slice(0, -1) + ".md",
    });
    if (!isModIndexable(mod)) {
      expect(tags).toContainEqual(excluded);
      expect(tags).not.toContainEqual(mirror);
      expect(tags.some((tag) => "script:ld+json" in tag)).toBe(false);
      continue;
    }
    expect(tags).not.toContainEqual(excluded);
    expect(tags).toContainEqual(mirror);
    expect(pages.find((page) => page.path === path)?.markdown).toContain(
      detail.workflow,
    );
    expect(tags).toContainEqual({
      "script:ld+json": expect.objectContaining({
        "@graph": expect.arrayContaining([
          expect.objectContaining({
            "@type": "SoftwareApplication",
            url: site + path,
            image,
          }),
          expect.objectContaining({ "@type": "BreadcrumbList" }),
        ]),
      }),
    });
  }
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
  const index = vi
    .spyOn(eligibility, "isModIndexable")
    .mockImplementation((item) => item.id === mod.id);
  try {
    const path = "/apps/mods/" + mod.id + "/";
    const pages = buildStorePages(undefined);
    for (const ref of ["/apps/mods/", "/apps/store/figcraft/"]) {
      expect(pages.find((page) => page.path === ref)?.markdown).toContain(
        "](" + path + ")",
      );
    }
    for (const source of [path, "/apps/store/figcraft/"]) {
      expect(pages.find((page) => page.path === source)?.markdown).toContain(
        "](/apps/alternatives/figma/)",
      );
    }
    expect(buildStorePages("false")).toEqual([]);
    const tags = storeModMeta(mod, "de-de", true, deDE.store);
    expect(tags).toContainEqual(
      expect.objectContaining({
        property: "og:image:alt",
        content: deDE.store.modImages.figcraft.after,
      }),
    );
    expect(tags).toContainEqual(
      expect.objectContaining({
        name: "description",
        content: expect.stringContaining(deDE.store.modSummaries[mod.id]),
      }),
    );
    expect(tags).not.toContainEqual(
      expect.objectContaining({ type: "text/markdown" }),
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
  } finally {
    index.mockRestore();
  }
});

it("canonicalizes encoded Store slugs without decoding path separators", () => {
  expect(canonicalPathForPath("/apps/store/%66igcraft/")).toBe(
    "/apps/store/figcraft/",
  );
  expect(canonicalPathForPath("/apps/mods/unknown%2Froute/")).toBe(
    "/apps/mods/unknown%2Froute/",
  );
});
