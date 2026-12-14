import { describe, expect, it } from "vitest";

import { fitPageView } from "./page-view.js";

const PAGE = { id: "page-1", title: "Plan", icon: null };

describe("a page cut for the view in a chat", () => {
  it("leaves a page that fits as it is", () => {
    const page = { ...PAGE, content: "Short." };
    expect(fitPageView(page, 200)).toBe(page);
  });

  it("keeps the body's start up to a line break and says where it stops", () => {
    const content = "One line of the page.\n".repeat(40);
    const fitted = fitPageView({ ...PAGE, content }, 400);

    expect(JSON.stringify(fitted).length).toBeLessThanOrEqual(400);
    expect(content.startsWith(fitted.content)).toBe(true);
    expect(content[fitted.content.length]).toBe("\n");
    expect(fitted.contentPage).toEqual({ nextOffset: fitted.content.length });
    expect(fitted).toMatchObject(PAGE);
  });

  it("never splits a character written as two halves", () => {
    const content = "🪶".repeat(200);
    for (const maxChars of [300, 301, 302, 303]) {
      const fitted = fitPageView({ ...PAGE, content }, maxChars);
      expect(JSON.stringify(fitted).length).toBeLessThanOrEqual(maxChars);
      expect(fitted.content.length % 2).toBe(0);
      expect(fitted.content).toBe("🪶".repeat(fitted.content.length / 2));
    }
  });
});
