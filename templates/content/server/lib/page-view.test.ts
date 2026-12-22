import { describe, expect, it } from "vitest";

import { fitPageView } from "./page-view.js";

const PAGE = { id: "page-1", title: "Plan", icon: null };
const FIRST = "11111111-1111-4111-8111-111111111111";
const LAST = "22222222-2222-4222-8222-222222222222";
const image = (id: string) => `![](/api/private-media/${id})`;
const link = (id: string) => ({
  src: `/api/private-media/${id}`,
  url: `https://content.test/api/private-media/${id}?agent_access=token`,
});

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

  it("keeps a title too long to send to its start, under the limit", () => {
    const title = "A very long title. ".repeat(8_000);
    expect(title.length).toBeGreaterThan(150_000);
    const fitted = fitPageView({ ...PAGE, title, content: "Short." });

    expect(JSON.stringify(fitted).length).toBeLessThanOrEqual(100_000);
    expect(title.startsWith(fitted.title)).toBe(true);
    expect(fitted.title.length).toBe(10_000);
    expect(fitted.content).toBe("Short.");
  });

  it("leaves out an icon too long to send", () => {
    const icon = "x".repeat(150_000);
    const fitted = fitPageView({ ...PAGE, icon, content: "Short." });

    expect(JSON.stringify(fitted).length).toBeLessThanOrEqual(100_000);
    expect(fitted.icon).toBeNull();
    expect(fitted.content).toBe("Short.");
  });

  it("sends links only for the private images the cut body still shows", () => {
    const content = [
      image(FIRST),
      "A line of a very long page.\n".repeat(5_000),
      image(LAST),
    ].join("\n\n");
    const fitted = fitPageView({
      ...PAGE,
      content,
      privateMediaLinks: {
        expiresAt: "2026-12-15T00:00:00.000Z",
        links: [link(FIRST), link(LAST)],
      },
    });

    expect(JSON.stringify(fitted).length).toBeLessThanOrEqual(100_000);
    expect(fitted.content).toContain(image(FIRST));
    expect(fitted.content).not.toContain(LAST);
    expect(fitted.privateMediaLinks).toEqual({
      expiresAt: "2026-12-15T00:00:00.000Z",
      links: [link(FIRST)],
    });
  });

  it("refuses a page whose id alone is too long to send", () => {
    expect(() =>
      fitPageView({ ...PAGE, id: "x".repeat(150_000), content: "Short." }),
    ).toThrow("has an id too long to show in a chat");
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
