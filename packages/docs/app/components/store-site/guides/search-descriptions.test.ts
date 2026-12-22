import { expect, it } from "vitest";

import { loader, meta } from "../../../routes/apps.alternatives.$slug";
import { alternatives } from "../store-alternatives-data";
import { searchDescriptions } from "./search-descriptions";

const origin = "https://www.agent-native.com";

it("titles every English comparison with its heading and says who each app suits", async () => {
  expect(Object.keys(searchDescriptions).sort()).toEqual(
    alternatives.map((guide) => guide.slug).sort(),
  );
  for (const { slug, path } of alternatives) {
    const page = await loader({
      params: { slug },
      request: new Request(origin + path),
    });
    if (!("title" in page)) throw new Error("Expected a comparison: " + slug);
    const tags = meta({
      loaderData: page,
      params: { slug },
    } as unknown as Parameters<typeof meta>[0]);
    const ending =
      slug === "photoshop" ? "PhotoCraft vs. Compositor" : "Agent-Native";
    expect(tags).toContainEqual({ title: page.title + " | " + ending });
    const content = searchDescriptions[slug];
    expect(tags).toContainEqual({ name: "description", content });
    // Google cuts longer descriptions off.
    expect(content?.length, slug).toBeLessThanOrEqual(160);
    expect(content).not.toContain("**");
  }
});
