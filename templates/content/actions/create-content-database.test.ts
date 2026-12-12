import { describe, expect, it } from "vitest";

import createContentDatabase, {
  databaseTitleForPage,
} from "./create-content-database";

describe("create content database", () => {
  it("uses an explicit title when provided", () => {
    expect(databaseTitleForPage(" Roadmap ", "Existing page")).toBe("Roadmap");
  });

  it("falls back to the converted page title", () => {
    expect(databaseTitleForPage("", " Content calendar ")).toBe(
      "Content calendar",
    );
  });

  it("defaults untitled database pages consistently", () => {
    expect(databaseTitleForPage("", "")).toBe("Untitled collection");
    expect(databaseTitleForPage()).toBe("Untitled collection");
  });

  it("refuses a keyed create without a space as invalid parameters", async () => {
    await expect(
      createContentDatabase.run({
        title: "Roadmap",
        idempotencyKey: "roadmap",
      }),
    ).rejects.toThrow(
      /^Invalid action parameters — Missing required parameter: spaceId\./,
    );
  });
});
