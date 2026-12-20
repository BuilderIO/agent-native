import { expect, it } from "vitest";

import { loader, meta } from "../../routes/apps.alternatives.$slug";
import { canonicalPathForPath } from "../docs-seo";
import { alternatives } from "./store-alternatives-data";

const site = "https://www.agent-native.com";

it("shares the right large card without duplicating the root canonical or Open Graph tags", async () => {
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
    const pilot =
      !locale &&
      slug &&
      ["photoshop", "figma", "miro", "vs-code"].includes(slug);
    const reportTitle = expect.stringMatching(
      /^.+: Features, .+ and user feedback$/,
    );
    expect(head).toContainEqual({
      // oracle-change: The English edition now includes sourced user feedback beyond the four pilots.
      title: pilot
        ? reportTitle
        : page.fieldwork?.feedback?.length
          ? page.title + ": Features and user feedback"
          : page.title + " | Agent-Native",
    });
    expect(page.title).not.toContain("and user feedback");
    const image = site + "/store-preview/social/" + (slug ?? "index") + ".jpg";
    const canonical = site + canonicalPathForPath(pathname);
    expect(canonical).toBe(site + pathname);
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
      "og:image:alt": expect.stringMatching(
        slug ? /\S/ : /^PhotoCraft, FigCraft, Excalidraw$/,
      ),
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
});
