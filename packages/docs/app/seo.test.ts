import { describe, expect, it } from "vitest";

import { siteContentMeta } from "./lib/site-content-seo";
import { withDefaultSocialImage } from "./seo";

function metaProperty(
  meta: ReturnType<typeof withDefaultSocialImage>,
  property: string,
) {
  return meta.find(
    (item): item is { property: string; content: string } =>
      "property" in item && item.property === property,
  )?.content;
}

it("uses English only inside image URLs for scripts missing from the renderer", () => {
  for (const title of [
    "カタログ",
    "목록",
    "清单",
    "सूची",
    "القائمة",
    "Catálogo",
  ]) {
    const tags = siteContentMeta(
      title,
      "",
      "/articles",
      "website",
      undefined,
      undefined,
      title,
      "Catalog",
    );
    expect(metaProperty(tags, "og:title")).toBe(title);
    expect(
      new URL(metaProperty(tags, "og:image") ?? "").searchParams.get("title"),
    ).toBe(["القائمة", "Catálogo"].includes(title) ? title : "Catalog");
  }
});

describe("withDefaultSocialImage", () => {
  it("backfills og:title, og:description, and og:type from the plain title/description", () => {
    const meta = withDefaultSocialImage([
      { title: "Pricing — Agent-Native" },
      {
        name: "description",
        content: "MIT licensed and free for unlimited users.",
      },
    ]);

    expect(metaProperty(meta, "og:title")).toBe("Pricing — Agent-Native");
    expect(metaProperty(meta, "og:description")).toBe(
      "MIT licensed and free for unlimited users.",
    );
    expect(metaProperty(meta, "og:type")).toBe("website");
  });

  it("does not override an explicitly provided og:title, og:description, or og:type", () => {
    const meta = withDefaultSocialImage([
      { title: "Doc — Agent-Native" },
      { name: "description", content: "Plain description." },
      { property: "og:title", content: "Custom OG title" },
      { property: "og:description", content: "Custom OG description" },
      { property: "og:type", content: "article" },
    ]);

    expect(metaProperty(meta, "og:title")).toBe("Custom OG title");
    expect(metaProperty(meta, "og:description")).toBe("Custom OG description");
    expect(metaProperty(meta, "og:type")).toBe("article");
  });

  it("skips og:title/og:description when there is no plain title/description to derive from", () => {
    const meta = withDefaultSocialImage([
      { name: "robots", content: "noindex" },
    ]);

    expect(metaProperty(meta, "og:title")).toBeUndefined();
    expect(metaProperty(meta, "og:description")).toBeUndefined();
    expect(metaProperty(meta, "og:type")).toBe("website");
  });
});

describe("Agent-Native homepage metadata", () => {
  it("shares the product slogan and image across search and social cards", async () => {
    const { STORE_META } = await import("./components/store-site/store-meta");
    const meta = STORE_META.home;
    // oracle-change(packages/docs/app/seo.test.ts): the static homepage card carries its slogan in accessible metadata instead of a generator query parameter.
    const slogan = "Apps that adapt to every person.";
    const title = "Agent-Native · Apps that adapt to every person";
    expect(meta).toContainEqual({ title });
    expect(metaProperty(meta, "og:title")).toBe(title);
    expect(meta).toContainEqual({ name: "twitter:title", content: title });
    const description = metaProperty(meta, "og:description");
    expect(description).toContain("open-source apps");
    expect(description).toContain("Tell your AI agent what to change");
    for (const name of ["description", "twitter:description"]) {
      expect(meta).toContainEqual({ name, content: description });
    }
    const image = metaProperty(meta, "og:image");
    expect.assert(image);
    // oracle-change: The address has a version now, so a new picture replaces cached copies of the old one.
    expect(image).toBe(
      "https://www.agent-native.com/agent-native-apps.png?v=2",
    );
    expect(metaProperty(meta, "og:image:alt")).toBe(slogan);
    expect(metaProperty(meta, "og:image:width")).toBe("1200");
    expect(metaProperty(meta, "og:image:height")).toBe("630");
    expect(meta).toContainEqual({ name: "twitter:image:alt", content: slogan });
    expect(meta).toContainEqual({ name: "twitter:image", content: image });
    expect(metaProperty(withDefaultSocialImage([]), "og:image")).toBe(image);
  });
});
