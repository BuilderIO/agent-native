import { readFileSync } from "node:fs";

import { expect, it } from "vitest";

import { loader, meta } from "../../routes/apps.alternatives.$slug";
import { canonicalPathForPath } from "../docs-seo";
import {
  benchmarkIndex,
  benchmarkMethodology,
  benchmarkMeta,
} from "./benchmark-pages";
import { alternatives } from "./store-alternatives-data";

const site = "https://www.agent-native.com";

function expectSocialCard(image: string) {
  const path = new URL(image).pathname;
  const bytes = readFileSync(
    new URL("../../../public" + path, import.meta.url),
  );
  expect(bytes.readUInt16BE(0)).toBe(0xffd8);
}

it("shares the right large card without duplicating the root canonical or Open Graph tags", async () => {
  const titles = new Map<string, string>();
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
    // oracle-change: English search titles describe the task. Social cards keep the H1.
    const documentTitle = head.find((tag) => "title" in tag);
    if (!documentTitle || !("title" in documentTitle))
      throw new Error(pathname);
    expect(documentTitle.title).toBeTruthy();
    titles.set(pathname, String(documentTitle.title));
    expect(documentTitle.title).not.toContain("Features and user feedback");
    expect(page.title).not.toContain("and user feedback");
    const image =
      site + "/store-preview/social/" + (slug ?? "index") + ".jpg?v=2";
    expectSocialCard(image);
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
      "og:title": page.title,
      "og:description": page.description,
      "og:locale": locale ? "fr_FR" : "en_US",
      "og:image": image,
      "og:image:secure_url": image,
      "og:image:type": "image/jpeg",
      "og:image:width": "1200",
      "og:image:height": "630",
      // oracle-change: The new cards lead with the guide title, including the alternatives index.
      "og:image:alt": page.title,
      "twitter:card": "summary_large_image",
      "twitter:image": image,
      "twitter:image:alt": values.get("og:image:alt"),
      "twitter:title": page.title,
      "twitter:description": page.description,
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
  ]) {
    expect(titles.get("/apps/alternatives/" + slug + "/")).toMatch(
      /free .+ alternative/i,
    );
  }
  for (const slug of ["gmail", "outlook", "onenote"]) {
    expect(titles.get("/apps/alternatives/" + slug + "/")).not.toMatch(
      /free .*alternative/i,
    );
  }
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
    const tags = meta({
      loaderData: true,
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
    const image =
      site +
      "/store-preview/social/benchmarks/" +
      (app || "index") +
      ".jpg?v=2";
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
    expectSocialCard(image);
    images.add(image);
  }
  expect(images.size).toBe(2);
});
