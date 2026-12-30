import { expect, it, vi } from "vitest";

import { cardVersion, fitText } from "../../../scripts/render-social-card";
import { socialCards } from "../../../scripts/social-cards";
import { loader, meta } from "../../routes/apps.alternatives.$slug";
import {
  loader as modLoader,
  meta as modMeta,
} from "../../routes/apps.mods.$slug";
import {
  loader as appLoader,
  meta as appMeta,
} from "../../routes/apps.store.$slug";
import { canonicalPathForPath } from "../docs-seo";
import {
  benchmarkIndex,
  benchmarkMethodology,
  benchmarkMeta,
} from "./benchmark-pages";
import { searchTitles } from "./search-titles";
import { alternatives } from "./store-alternatives-data";
import { apps, storeApps } from "./store-content";
import { storeHubMeta } from "./store-meta";
import { mods, publicMods } from "./store-mods-data";

const site = "https://www.agent-native.com";

vi.mock("../../lib/social-card.server", async () => {
  const { socialCards } = await import("../../../scripts/social-cards");
  const cards = new Map(
    Array.from(socialCards("public"), (card) => [
      card.path,
      "https://www.agent-native.com/store-preview/social/" +
        card.key +
        ".jpg?v=test",
    ]),
  );
  return {
    socialCard: (path: string) => cards.get(path),
  };
});

it("invalidates the URL when picture bytes change and rejects unbreakable titles", () => {
  const card = Array.from(socialCards("public")).at(0);
  if (!card) throw new Error("Missing cards");
  expect(cardVersion(card, [Buffer.from("first")])).not.toBe(
    cardVersion(card, [Buffer.from("second")]),
  );
  expect(() => fitText("W".repeat(40), 600)).toThrow("Cannot fit");
});

// oracle-change: All generated product cards now require screenshots, including former title-only guides.
it("pairs product icons with real screenshots on every generated detail card", () => {
  const cards = Array.from(socialCards("public"));
  for (const card of cards) {
    expect(card.pictures.length).toBeGreaterThan(0);
    if (
      card.key.endsWith("/index") ||
      card.key === "index" ||
      card.key === "framework"
    )
      continue;
    if (card.key.startsWith("benchmarks/")) continue;
    expect(card.icon).toBeTruthy();
    expect(() => {
      fitText(card.title, 600);
      if (card.subtitle) fitText(card.subtitle, 400);
    }).not.toThrow();
  }
  const shots = new Map(cards.map((card) => [card.key, card.pictures[0]]));
  expect(shots.get("apps/ghostty")).toContain("ghostty-splits.webp");
  expect(shots.get("mods/figcraft-classic-tools")).toContain("classic-tools");
  expect(shots.get("mods/simple-sidebar")).toContain("simple-sidebar.webp");
  expect(shots.get("mods/thread-compaction")).toContain(
    "thread-compaction.webp",
  );
  expect(shots.get("mods/kdenlive-cut-pauses")).toBe(
    shots.get("apps/kdenlive"),
  );
  expect(shots.get("word")).toBe(shots.get("apps/wordcraft"));
  expect(shots.get("reviews/audacity")).toContain("spectrogram");
  for (const mod of publicMods) {
    expect(shots.get("mods/" + mod.id)).toBeTruthy();
  }
  for (const app of storeApps) {
    expect(shots.get("apps/" + app.id)).toBeTruthy();
  }
});

it("serves branded social cards on mod and Store app routes with or without trailing slashes or guides", () => {
  for (const [pathname, slug, locale] of [
    ["/apps/mods/simple-sidebar", "simple-sidebar", undefined],
    ["/apps/mods/simple-sidebar/", "simple-sidebar", undefined],
    ["/de-de/apps/mods/simple-sidebar/", "simple-sidebar", "de-de"],
    ["/apps/mods/thread-compaction/", "thread-compaction", undefined],
    ["/apps/mods/kdenlive-cut-pauses/", "kdenlive-cut-pauses", undefined],
  ] as const) {
    const loaded = modLoader({
      request: new Request(site + pathname),
      params: { slug, locale },
    });
    if (loaded instanceof Response || !("mod" in loaded))
      throw new Error("Missing mod loader data for " + pathname);
    const expected =
      site + "/store-preview/social/mods/" + slug + ".jpg?v=test";
    expect(loaded.card).toBe(expected);
    const tags = modMeta({
      loaderData: loaded,
      matches: [],
      params: { slug, locale },
      location: { pathname, search: "", hash: "", state: null, key: "share" },
    });
    expect(tags).toContainEqual({ property: "og:image", content: expected });
    expect(tags).toContainEqual({ name: "twitter:image", content: expected });
    expect(JSON.stringify(tags)).not.toContain("/_agent-native/og-image.png");
  }
  for (const slug of ["t3", "readest"]) {
    expect(apps.some((app) => app.id === slug)).toBe(true);
    const pathname = "/apps/store/" + slug;
    const loaded = appLoader({
      request: new Request(site + pathname),
      params: { slug },
    });
    if (!("app" in loaded))
      throw new Error("Missing app loader data for " + slug);
    const expected =
      site + "/store-preview/social/apps/" + slug + ".jpg?v=test";
    expect(loaded.card).toBe(expected);
    const tags = appMeta({
      loaderData: loaded,
      matches: [],
      params: { slug },
      location: { pathname, search: "", hash: "", state: null, key: "share" },
    });
    expect(tags).toContainEqual({ property: "og:image", content: expected });
    expect(tags).toContainEqual({ name: "twitter:image", content: expected });
    expect(JSON.stringify(tags)).not.toContain("/_agent-native/og-image.png");
  }
});

it("shares the Apps gallery and the Mods before and after on both networks", () => {
  const cards = Array.from(socialCards("public"));
  for (const [path, count] of [
    ["/apps/", 4],
    ["/apps/mods/", 2],
  ] as const) {
    const card = cards.find((item) => item.path === path);
    expect(card?.pictures).toHaveLength(count);
    const title =
      path === "/apps/mods/"
        ? "Customize Open-Source Apps with Mods · Agent-Native"
        : // oracle-change: Mail, Calendar, PostHog and Open WebUI aren’t plainly open source.
          "Free Apps, Most of Them Open Source · Agent-Native";
    for (const image of [undefined, site + "/example.jpg"]) {
      const meta = storeHubMeta(
        "",
        path === "/apps/mods/",
        undefined,
        null,
        image,
      );
      expect(meta).toContainEqual({ title });
      expect(meta).toContainEqual({ property: "og:title", content: title });
      expect(meta).toContainEqual({ name: "twitter:title", content: title });
    }
    const url = site + "/store-preview/social/" + card?.key + ".jpg?v=test";
    const tags = storeHubMeta(
      "?q=private-text",
      path === "/apps/mods/",
      undefined,
      null,
      url,
    );
    expect(
      tags.filter((tag) => "property" in tag && tag.property === "og:image"),
    ).toEqual([{ property: "og:image", content: url }]);
    expect(
      tags.filter((tag) => "name" in tag && tag.name === "twitter:image"),
    ).toEqual([{ name: "twitter:image", content: url }]);
    expect(JSON.stringify(tags)).not.toContain("private-text");
  }
});

it("capitalizes card subtitles while preserving product names", () => {
  const lowercase = Array.from(socialCards("public"))
    .filter(
      ({ subtitle = "" }) =>
        /^\p{Ll}/u.test(subtitle) && !/^(openDAW|drawDB)\b/.test(subtitle),
    )
    .map((card) => card.path);
  expect(lowercase).toEqual([]);
});

it("avoids blanket open source claims on cards for restricted or mixed licenses", () => {
  const restricted = new Set(["mail", "calendar", "open-webui", "posthog"]);
  const keys = new Set([
    ...Array.from(restricted).flatMap((id) => ["apps/" + id, "reviews/" + id]),
    ...mods
      .filter((mod) => restricted.has(mod.app))
      .map((mod) => "mods/" + mod.id),
    ...alternatives
      .filter((guide) =>
        [guide.cover, ...guide.apps].some((app) => restricted.has(app.id)),
      )
      .map((guide) => guide.slug),
  ]);
  const checked = Array.from(socialCards("public")).filter((card) =>
    keys.has(card.key),
  );
  expect(checked).not.toEqual([]);
  expect(
    checked
      .filter(({ subtitle }) => !subtitle || /open source/i.test(subtitle))
      .map((card) => card.path),
  ).toEqual([]);
});

it("shares the right large card without duplicating the root canonical or Open Graph tags", async () => {
  const titles = new Map<string, string>();
  const cards = new Map(
    Array.from(socialCards("public"), (card) => [card.key, card]),
  );
  for (const { slug, locale } of [
    { slug: undefined, locale: undefined },
    ...alternatives.map(({ slug }) => ({ slug, locale: undefined })),
    { slug: "miro", locale: "fr-fr" },
  ]) {
    const pathname =
      (locale ? "/" + locale : "") +
      "/apps/alternatives/" +
      (slug ? slug + "/" : "");
    const search = "?utm_source=share";
    const params = { slug, locale };
    const page = await loader({
      request: new Request(site + pathname + search),
      params,
    });
    if (!("items" in page)) throw new Error("Missing comparison " + pathname);
    const head = meta({
      loaderData: page as Parameters<typeof meta>[0]["loaderData"],
      matches: [],
      params,
      location: { pathname, search, hash: "", state: null, key: "share" },
    });
    if (!head) throw new Error("Missing metadata for " + pathname);
    // oracle-change: A page in searchTitles shares that title. Others share the H1.
    const sharedTitle = searchTitles[pathname] ?? page.title;
    const documentTitle = head.find((tag) => "title" in tag);
    if (!documentTitle || !("title" in documentTitle))
      throw new Error(pathname);
    expect(documentTitle.title).toBeTruthy();
    titles.set(pathname, String(documentTitle.title));
    expect(documentTitle.title).not.toContain("Features and user feedback");
    expect(page.title).not.toContain("and user feedback");
    const card = cards.get(slug ?? "index");
    if (!card) throw new Error("Missing card for " + pathname);
    const image = site + "/store-preview/social/" + card.key + ".jpg?v=test";
    const canonical = site + canonicalPathForPath(pathname);
    expect(canonical).toBe(site + pathname);
    expect(head).toContainEqual({
      tagName: "link",
      rel: "alternate",
      type: "text/markdown",
      href: canonical.slice(0, -1) + ".md",
    });
    expect(head.some((tag) => "rel" in tag && tag.rel === "canonical")).toBe(
      false,
    );
    const values = new Map<string, unknown>([
      ["og:url", canonical],
      ["og:site_name", "Agent-Native"],
    ]);
    for (const tag of head) {
      const key =
        "property" in tag ? tag.property : "name" in tag ? tag.name : undefined;
      if (
        typeof key !== "string" ||
        !("content" in tag) ||
        key === "og:locale:alternate"
      )
        continue;
      expect(values.has(key)).toBe(false);
      values.set(key, tag.content);
    }
    expect(Object.fromEntries(values)).toMatchObject({
      "og:type": slug ? "article" : "website",
      "og:title": sharedTitle,
      "og:description": page.searchDescription,
      "og:locale": locale ? "fr_FR" : "en_US",
      "og:image": image,
      "og:image:secure_url": image,
      "og:image:type": image.includes("og-image.png")
        ? "image/png"
        : "image/jpeg",
      "og:image:width": "1200",
      "og:image:height": "630",
      // oracle-change: The new cards lead with the guide title, including the alternatives index.
      "og:image:alt": page.title,
      "twitter:card": "summary_large_image",
      "twitter:image": image,
      "twitter:image:alt": values.get("og:image:alt"),
      "twitter:title": sharedTitle,
      "twitter:description": page.searchDescription,
    });
    expect(head).toContainEqual({
      tagName: "link",
      rel: "alternate",
      hrefLang: page.locale,
      href: canonical,
    });
  }
  for (const slug of [
    "photoshop",
    "lightroom",
    "illustrator",
    "word",
    "acrobat",
    "excel",
    "powerpoint",
    "figma",
    "capcut",
    // oracle-change: Every English comparison now uses one title pattern.
    "gmail",
    "outlook",
    "onenote",
  ]) {
    expect(titles.get("/apps/alternatives/" + slug + "/")).toMatch(
      /free .+ alternative/i,
    );
  }
  // oracle-change: Finder’s title has its year again.
  expect(titles.get("/apps/alternatives/finder/")).toBe(
    "Free Finder alternatives for Mac in 2027",
  );
  expect(titles.get("/apps/alternatives/tableplus/")).toBe(
    "Best free TablePlus alternatives in 2027 | Agent-Native",
  );
  expect(titles.get("/fr-fr/apps/alternatives/miro/")).toMatch(
    / \| Agent-Native$/,
  );
});

// oracle-change: Individual studies use the comparison guide cards verified above.
it("shares distinct cards for the benchmark index and methodology", () => {
  const images = new Set<string>();
  for (const page of [benchmarkIndex, benchmarkMethodology]) {
    const app = page.path.split("/")[2];
    const meta = benchmarkMeta(page);
    const image =
      site +
      "/store-preview/social/benchmarks/" +
      (app || "index") +
      ".jpg?v=test";
    const tags = meta({
      loaderData: { card: image },
      params: { app },
      matches: [],
      location: {
        pathname: page.path,
        search: "",
        hash: "",
        state: null,
        key: "share",
      },
    });
    expect(
      tags?.filter((tag) => "property" in tag && tag.property === "og:image"),
    ).toEqual([{ property: "og:image", content: image }]);
    expect(tags).toEqual(
      expect.arrayContaining([
        { property: "og:image:type", content: "image/jpeg" },
        { property: "og:image:alt", content: page.title },
        { name: "twitter:image", content: image },
        { name: "twitter:card", content: "summary_large_image" },
      ]),
    );

    images.add(image);
  }
  expect(images.size).toBe(2);
});
