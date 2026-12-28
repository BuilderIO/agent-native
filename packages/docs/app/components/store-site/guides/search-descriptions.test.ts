import { expect, it } from "vitest";

import { loader, meta } from "../../../routes/apps.alternatives.$slug";
import { searchTitles } from "../search-titles";
import { alternatives } from "../store-alternatives-data";
import { searchDescriptions } from "./search-descriptions";

const origin = "https://www.agent-native.com";

it("titles English comparisons with their heading or search title and says who each app suits", async () => {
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
    // oracle-change: A page in searchTitles has that title instead of its heading.
    expect(tags).toContainEqual({
      title: searchTitles[path] ?? page.title + " | " + ending,
    });
    const content = searchDescriptions[slug];
    expect(tags).toContainEqual({ name: "description", content });
    // Google cuts longer descriptions off.
    expect(content?.length).toBeLessThanOrEqual(160);
    expect(content).not.toContain("**");
  }
});
