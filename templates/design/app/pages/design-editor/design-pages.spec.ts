import { describe, expect, it } from "vitest";

import {
  pageIdOfFile,
  resolveCurrentPageId,
  scopeDesignToPage,
} from "./design-pages";

const pages = [
  { id: "p1", name: "Home", position: 0 },
  { id: "p2", name: "Docs", position: 1 },
];

describe("design pages", () => {
  it("puts frames without a page on the first page", () => {
    expect(pageIdOfFile(null, pages)).toBe("p1");
    expect(pageIdOfFile("gone", pages)).toBe("p1");
    expect(pageIdOfFile("p2", pages)).toBe("p2");
  });

  it("falls back to the first page when the URL names none", () => {
    expect(resolveCurrentPageId(pages, "p2")).toBe("p2");
    expect(resolveCurrentPageId(pages, "missing")).toBe("p1");
    expect(resolveCurrentPageId([], "p2")).toBeUndefined();
  });

  it("scopes frames to the current page", () => {
    const design = {
      pages,
      files: [
        { id: "a" },
        { id: "b", pageId: "p2" },
        { id: "c", pageId: "p1" },
      ],
    };
    expect(scopeDesignToPage(design, "p2").files.map((f) => f.id)).toEqual([
      "b",
    ]);
    expect(scopeDesignToPage(design, "p1").files.map((f) => f.id)).toEqual([
      "a",
      "c",
    ]);
  });

  it("leaves a single-page design whole", () => {
    const design = { pages: pages.slice(0, 1), files: [{ id: "a" }] };
    expect(scopeDesignToPage(design, "p1")).toBe(design);
  });
});
