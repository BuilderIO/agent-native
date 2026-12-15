import { describe, expect, it } from "vitest";

import type { WikiLink } from "./import/wiki-links";
import { nfmToDoc, type PMNode } from "./nfm";
import { pendingWikiHref } from "./wiki-link-href";
import { wikiLinksInMarkdown } from "./wiki-links-in-markdown";

function href(link: WikiLink): string {
  if (link.name !== "Known") return pendingWikiHref(link.name, link.heading);
  return `/page/known${link.heading ? `#${encodeURIComponent(link.heading)}` : ""}`;
}

function links(markdown: string): Array<[string, string]> {
  const found: Array<[string, string]> = [];
  const walk = (node: PMNode) => {
    const link = node.marks?.find((mark) => mark.type === "link");
    if (node.type === "text" && link) {
      found.push([node.text ?? "", String(link.attrs?.href)]);
    }
    for (const child of node.content ?? []) walk(child);
  };
  for (const node of nfmToDoc(markdown).content) walk(node);
  return found;
}

describe("wikiLinksInMarkdown", () => {
  it("WL-9: writes wiki links as links, with labels and headings", () => {
    const written = wikiLinksInMarkdown(
      "See [[Known]], [[Other note|the label]] and [[Known#Some Heading]].",
      href,
    );

    expect(written.links.map((link) => link.target)).toEqual([
      "Known",
      "Other note",
      "Known#Some Heading",
    ]);
    expect(links(written.markdown)).toEqual([
      ["Known", "/page/known"],
      ["the label", "/wiki/Other%20note"],
      ["Known > Some Heading", "/page/known#Some%20Heading"],
    ]);
  });

  it("keeps everything else as written", () => {
    const markdown = [
      "# Title",
      "",
      "- item *one* with [[Known]]",
      "- item two_three",
      "",
      "Code `[[Known]]` stays, \\[[escaped]] too.",
      "",
      "```",
      "[[Known]]",
      "```",
      "",
      "[already [[Known]]](https://example.test) and ![[diagram.png]]",
    ].join("\n");

    const written = wikiLinksInMarkdown(markdown, href);

    expect(written.markdown).toBe(
      markdown.replace("with [[Known]]", "with [Known](/page/known)"),
    );
    expect(written.links).toHaveLength(1);
  });

  it("leaves a wiki link inside an HTML tag as written", () => {
    expect(
      wikiLinksInMarkdown('<a href="/[[Known]]">open</a> [[Known]]', href)
        .markdown,
    ).toBe('<a href="/[[Known]]">open</a> [Known](/page/known)');
  });

  it("links a page embed and keeps bold around a link", () => {
    const written = wikiLinksInMarkdown("**see [[Known]]** ![[Known]]", href);

    expect(written.markdown).toBe(
      "**see [Known](/page/known)** [Known](/page/known)",
    );
  });

  it("escapes a label's Markdown, and its pipes in a table cell", () => {
    const written = wikiLinksInMarkdown(
      ["| a | b |", "| - | - |", "| [[Known\\|one | two]] | [[x_y*z]] |"].join(
        "\n",
      ),
      href,
    );

    expect(nfmToDoc(written.markdown).content.map((node) => node.type)).toEqual(
      ["table"],
    );
    expect(links(written.markdown)).toEqual([
      ["one | two", "/page/known"],
      ["x_y*z", "/wiki/x_y%2Az"],
    ]);
  });

  it("returns Markdown without wiki links unchanged", () => {
    const markdown = "Plain [link](/page/a) and text.";
    expect(wikiLinksInMarkdown(markdown, href)).toEqual({
      markdown,
      links: [],
    });
  });
});
