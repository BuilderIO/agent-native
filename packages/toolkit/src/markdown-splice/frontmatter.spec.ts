import { describe, expect, it } from "vitest";

import {
  type FrontmatterChange,
  spliceMarkdownFile,
  splitMarkdownFile,
} from "./index.js";

function setFrontmatter(
  original: string,
  frontmatter: FrontmatterChange,
): string {
  const result = spliceMarkdownFile(original, { frontmatter });
  if (!result.ok) throw new Error(`${result.reason}: ${result.message}`);
  return result.text;
}

const ARTICLE = [
  "---",
  "# Shown in the site header",
  'title: "Hello, world" # the page title',
  "slug: 'hello-world'",
  "draft: true",
  "tags: [news, launch]",
  "authors:",
  "  - Ada",
  "  - Grace",
  "seo:",
  "  description: A first post",
  "  image: /og.png",
  "---",
  "",
  "Body text.",
  "",
].join("\n");

describe("frontmatter edits", () => {
  it("changes one line for one key, keeping its quotes and comment", () => {
    expect(setFrontmatter(ARTICLE, { set: { title: "Goodbye, world" } })).toBe(
      ARTICLE.replace('"Hello, world"', '"Goodbye, world"'),
    );
    expect(setFrontmatter(ARTICLE, { set: { slug: "goodbye" } })).toBe(
      ARTICLE.replace("'hello-world'", "'goodbye'"),
    );
    expect(setFrontmatter(ARTICLE, { set: { draft: false } })).toBe(
      ARTICLE.replace("draft: true", "draft: false"),
    );
  });

  it("keeps every byte when the values are unchanged", () => {
    expect(
      spliceMarkdownFile(ARTICLE, {
        frontmatter: {
          set: {
            title: "Hello, world",
            slug: "hello-world",
            draft: true,
            tags: ["news", "launch"],
            authors: ["Ada", "Grace"],
            seo: { description: "A first post", image: "/og.png" },
          },
        },
      }),
    ).toMatchObject({ ok: true, changed: false, text: ARTICLE, edits: [] });
  });

  it("edits flow and block lists in their own style", () => {
    expect(setFrontmatter(ARTICLE, { set: { tags: ["news", "update"] } })).toBe(
      ARTICLE.replace("[news, launch]", "[news, update]"),
    );
    expect(
      setFrontmatter(ARTICLE, { set: { authors: ["Ada", "Grace", "Linus"] } }),
    ).toBe(ARTICLE.replace("  - Grace\n", "  - Grace\n  - Linus\n"));
  });

  it("changes one nested key's line in a block map", () => {
    expect(
      setFrontmatter(ARTICLE, {
        set: { seo: { description: "A second post", image: "/og.png" } },
      }),
    ).toBe(ARTICLE.replace("A first post", "A second post"));
  });

  it("adds a new key after the last one", () => {
    expect(setFrontmatter(ARTICLE, { set: { order: 3 } })).toBe(
      ARTICLE.replace("  image: /og.png\n", "  image: /og.png\norder: 3\n"),
    );
  });

  it("adds a new list in the block style the file already uses", () => {
    expect(
      setFrontmatter("---\na:\n  - x\n---\n", { set: { b: ["y", "z"] } }),
    ).toBe("---\na:\n  - x\nb:\n  - y\n  - z\n---\n");
  });

  it("removes a key with its lines, nested values included", () => {
    expect(setFrontmatter(ARTICLE, { remove: ["draft"] })).toBe(
      ARTICLE.replace("draft: true\n", ""),
    );
    expect(setFrontmatter(ARTICLE, { remove: ["seo"] })).toBe(
      ARTICLE.replace(
        "seo:\n  description: A first post\n  image: /og.png\n",
        "",
      ),
    );
    expect(setFrontmatter(ARTICLE, { remove: ["missing"] })).toBe(ARTICLE);
  });

  it("writes into empty frontmatter", () => {
    expect(
      setFrontmatter("---\n---\n\nBody.\n", { set: { title: "New" } }),
    ).toBe("---\ntitle: New\n---\n\nBody.\n");
  });

  it("writes into a file that is only frontmatter", () => {
    expect(
      setFrontmatter("---\ntitle: Old\n---", { set: { title: "New" } }),
    ).toBe("---\ntitle: New\n---");
  });

  it("creates frontmatter for a file that has none", () => {
    expect(setFrontmatter("# Heading\n", { set: { title: "New" } })).toBe(
      "---\ntitle: New\n---\n\n# Heading\n",
    );
    expect(setFrontmatter("\n# Heading\n", { set: { title: "New" } })).toBe(
      "---\ntitle: New\n---\n\n# Heading\n",
    );
    expect(setFrontmatter("# Heading\n", { remove: ["title"] })).toBe(
      "# Heading\n",
    );
  });

  it("keeps CRLF line endings and the byte order mark", () => {
    const original = `${String.fromCharCode(0xfeff)}---\r\ntitle: Old\r\n---\r\n\r\nBody.\r\n`;
    expect(setFrontmatter(original, { set: { title: "New", order: 1 } })).toBe(
      original.replace("title: Old\r\n", "title: New\r\norder: 1\r\n"),
    );
  });

  it("writes a body and frontmatter change together", () => {
    const result = spliceMarkdownFile(ARTICLE, {
      frontmatter: { set: { draft: false } },
      body: "Body text, edited.\n",
    });
    expect(result).toMatchObject({
      ok: true,
      text: ARTICLE.replace("draft: true", "draft: false").replace(
        "Body text.",
        "Body text, edited.",
      ),
    });
  });

  it("reads the frontmatter and body apart", () => {
    expect(splitMarkdownFile("---\na: 1\n---\n\nBody.\n")).toEqual({
      frontmatter: "a: 1",
      body: "\nBody.\n",
    });
    expect(splitMarkdownFile("Body.\n")).toEqual({
      frontmatter: null,
      body: "Body.\n",
    });
  });
});

describe("frontmatter the writer refuses", () => {
  it("refuses YAML that doesn't parse", () => {
    expect(
      spliceMarkdownFile("---\ntitle: [unclosed\n---\n\nBody.\n", {
        frontmatter: { set: { title: "New" } },
      }),
    ).toMatchObject({ ok: false, reason: "frontmatter-unreadable" });
  });

  it("refuses frontmatter that is a list rather than keys", () => {
    expect(
      spliceMarkdownFile("---\n- one\n- two\n---\n", {
        frontmatter: { set: { title: "New" } },
      }),
    ).toMatchObject({ ok: false, reason: "frontmatter-unreadable", line: 2 });
  });

  it("refuses duplicate keys", () => {
    expect(
      spliceMarkdownFile("---\na: 1\na: 2\n---\n", {
        frontmatter: { set: { a: 3 } },
      }),
    ).toMatchObject({ ok: false, reason: "frontmatter-unreadable" });
  });

  it("leaves unreadable frontmatter alone when only the body changes", () => {
    const original = "---\ntitle: [unclosed\n---\n\nBody.\n";
    expect(
      spliceMarkdownFile(original, { body: "\nBody, edited.\n" }),
    ).toMatchObject({
      ok: true,
      text: "---\ntitle: [unclosed\n---\n\nBody, edited.\n",
    });
  });
});
