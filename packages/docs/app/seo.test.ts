import { describe, expect, it } from "vitest";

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
    const slogan = "Apps that adapt to every person.";
    // oracle-change: Store metadata uses the same middle dot as listing titles.
    const title = "Agent-Native · " + slogan;
    expect(meta).toContainEqual({ title });
    expect(metaProperty(meta, "og:title")).toBe(title);
    expect(meta).toContainEqual({ name: "twitter:title", content: title });
    const description = metaProperty(meta, "og:description");
    expect(description).toContain("open-source apps");
    for (const name of ["description", "twitter:description"]) {
      expect(meta).toContainEqual({ name, content: description });
    }
    const image = metaProperty(meta, "og:image");
    expect.assert(image);
    expect(new URL(image).searchParams.get("title")).toBe(slogan);
    expect(meta).toContainEqual({ name: "twitter:image", content: image });
    expect(metaProperty(withDefaultSocialImage([]), "og:image")).toBe(image);
  });
});
