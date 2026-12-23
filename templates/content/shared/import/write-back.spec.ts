import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import type { PMDoc, PMNode } from "../nfm";
import { newTablePaddingBudget, parseMarkdownImport } from "./markdown";
import { README_MD, RELEASE_NOTES_MD } from "./markdown-import.fixtures";
import {
  alignBlocks,
  type FileReferences,
  type PageEdit,
  readSyncedPage,
  relativePath,
  type WritePageResult,
  writePageToMarkdownFile,
} from "./write-back";

const NO_REFERENCES: FileReferences = {
  assets: {},
  links: {},
  pages: new Map(),
};

function synced(
  original: string,
  sourcePath = "docs/guide.md",
  references = NO_REFERENCES,
) {
  const page = readSyncedPage({ original, sourcePath, references });
  const edit: PageEdit = {
    doc: structuredClone(page.doc),
    title: page.title,
    description: page.description,
    icon: page.icon,
  };
  const write = (
    change: (page: PageEdit) => void,
    frontmatter?: Parameters<typeof writePageToMarkdownFile>[0]["frontmatter"],
  ): WritePageResult => {
    const next = structuredClone(edit);
    change(next);
    return writePageToMarkdownFile({
      original,
      sourcePath,
      references,
      page: next,
      ...(frontmatter ? { frontmatter } : {}),
    });
  };
  return { page, edit, write };
}

function written(result: WritePageResult): string {
  if (!result.ok)
    throw new Error(`refused (${result.reason}): ${result.message}`);
  return result.text;
}

function text(value: string): PMNode {
  return { type: "text", text: value };
}

function paragraph(value: string): PMNode {
  return { type: "paragraph", content: [text(value)] };
}

/** Every node of a type, in document order. */
function nodesOfType(doc: PMDoc, type: string): PMNode[] {
  const found: PMNode[] = [];
  const visit = (nodes: readonly PMNode[]) => {
    for (const node of nodes) {
      if (node.type === type) found.push(node);
      if (node.content) visit(node.content);
    }
  };
  visit(doc.content);
  return found;
}

/** Every text node holding `from`, in document order. */
function textNodes(doc: PMDoc, from: string): PMNode[] {
  const found: PMNode[] = [];
  const visit = (nodes: readonly PMNode[]) => {
    for (const node of nodes) {
      if (node.type === "text" && node.text?.includes(from)) found.push(node);
      if (node.content) visit(node.content);
    }
  };
  visit(doc.content);
  return found;
}

function replaceText(doc: PMDoc, from: string, to: string) {
  const node = at(textNodes(doc, from), 0);
  if (node.text === undefined) throw new Error(`no text "${from}"`);
  node.text = node.text.replace(from, () => to);
}

/** The item at `index`, which the test expects to be there. */
function at<T>(items: readonly T[] | undefined, index: number): T {
  const item = items?.[index];
  if (item === undefined) throw new Error(`nothing at ${index}`);
  return item;
}

describe("writing a page back to its Markdown file", () => {
  it("leaves the file byte for byte when the page is unchanged", () => {
    for (const original of [
      README_MD,
      RELEASE_NOTES_MD,
      "# Title\r\n\r\nWindows   line endings\r\nwrapped here.\r\n",
      "﻿No heading, a byte order mark.\n",
      "",
    ]) {
      const { write } = synced(original);
      const result = write(() => {});
      expect(written(result)).toBe(original);
      expect(result.ok && result.changed).toBe(false);
    }
  });

  it("changes only the words of an edited paragraph, keeping its wrapping and line endings", () => {
    const original = [
      "# Guide",
      "",
      "The first paragraph is wrapped",
      "across two lines on purpose.",
      "",
      "*  A list item, with an odd marker.",
      "",
    ].join("\r\n");
    const { write } = synced(original);
    const text = written(
      write((page) => replaceText(page.doc, "on purpose", "by hand")),
    );
    expect(text).toBe(original.replace("on purpose", "by hand"));
  });

  it("writes an inserted block between the lines around it", () => {
    const original = "# Guide\n\nIntro.\n\n## Setup\n\nRun it.\n";
    const { write } = synced(original);
    const text = written(
      write((page) =>
        page.doc.content.splice(1, 0, paragraph("A new **note**.")),
      ),
    );
    expect(text).toBe(
      "# Guide\n\nIntro.\n\nA new \\*\\*note\\*\\*.\n\n## Setup\n\nRun it.\n",
    );
  });

  it("removes a deleted block with its own lines", () => {
    const original = "# Guide\n\nKeep.\n\nDrop this one.\n\nKeep too.\n";
    const { write } = synced(original);
    const text = written(
      write((page) => {
        page.doc.content = page.doc.content.filter(
          (block) => !JSON.stringify(block).includes("Drop"),
        );
      }),
    );
    expect(text).toBe("# Guide\n\nKeep.\n\nKeep too.\n");
  });

  it("keeps raw HTML and link definitions when text is added at the end", () => {
    const { write } = synced(README_MD, "README.md");
    const text = written(
      write((page) => page.doc.content.push(paragraph("Added at the end."))),
    );
    expect(text).toBe(
      README_MD.replace("\n[docs]: ", "\nAdded at the end.\n\n[docs]: "),
    );
  });

  it("keeps two spaces typed in a row, and the file's line wrapping", () => {
    const original = "One big two three\nfour five.\n";
    const { write } = synced(original);
    expect(written(write((page) => replaceText(page.doc, "big", "")))).toBe(
      "One  two three\nfour five.\n",
    );
    expect(
      written(
        write((page) => replaceText(page.doc, "four five", "four  five")),
      ),
    ).toBe("One big two three\nfour  five.\n");
  });

  it("edits Markdown between HTML tags without touching the tags", () => {
    const original =
      '<div align="center">\n\nCentered **text**.\n\n</div>\n\nAfter.\n';
    const { write } = synced(original);
    const result = write((page) => replaceText(page.doc, "Centered", "Middle"));
    expect(written(result)).toBe(original.replace("Centered", "Middle"));
  });

  it("refuses an edit to text that came from raw HTML", () => {
    const original = '<p align="center">Centered words.</p>\n\nAfter.\n';
    const { write } = synced(original);
    const result = write((page) => replaceText(page.doc, "Centered", "Middle"));
    expect(!result.ok && result.reason).toBe("locked-syntax-changed");
  });

  describe("the title", () => {
    it("rewrites the opening heading the title came from", () => {
      const original = "# Old title\n\nBody.\n";
      const { write } = synced(original);
      expect(written(write((page) => (page.title = "New *title*")))).toBe(
        "# New \\*title\\*\n\nBody.\n",
      );
    });

    it("sets the frontmatter title, and the heading that repeats it", () => {
      const original =
        "---\ntitle: Old\nowner: sam # keep\n---\n# Old\n\nBody.\n";
      const { write } = synced(original);
      expect(written(write((page) => (page.title = "New")))).toBe(
        "---\ntitle: New\nowner: sam # keep\n---\n# New\n\nBody.\n",
      );
    });

    it("keeps a heading in the body that reads like the new title as written", () => {
      const original = "# Old\n\nNew\n===\n\nEnd.\n";
      const { write } = synced(original);
      expect(
        written(
          write((page) => {
            page.title = "New";
            replaceText(page.doc, "End", "Changed");
          }),
        ),
      ).toBe("# New\n\nNew\n===\n\nChanged.\n");
    });

    it("gives a page titled by its filename a heading of its own", () => {
      const original = "Just text.\n";
      const { page, write } = synced(original, "docs/setup-notes.md");
      expect(page.titleSource).toBe("filename");
      expect(written(write((page) => (page.title = "Setup")))).toBe(
        "# Setup\n\nJust text.\n",
      );
    });

    it("writes the description and icon to the keys the file uses", () => {
      const original = "---\nDescription: Old words\n---\nBody.\n";
      const { write } = synced(original);
      expect(
        written(
          write((page) => {
            page.description = "New words";
            page.icon = "🚀";
          }),
        ),
      ).toBe("---\nDescription: New words\nicon: 🚀\n---\nBody.\n");
    });

    it("refuses an icon the file can't hold", () => {
      const { write } = synced("Body.\n");
      const result = write((page) => (page.icon = "https://example.com/i.png"));
      expect(result.ok).toBe(false);
      expect(!result.ok && result.reason).toBe("not-markdown");
    });

    it("passes other frontmatter changes through", () => {
      const original = "---\nstatus: draft\n---\nBody.\n";
      const { write } = synced(original);
      expect(written(write(() => {}, { set: { status: "done" } }))).toBe(
        "---\nstatus: done\n---\nBody.\n",
      );
    });
  });

  describe("links and images", () => {
    const references: FileReferences = {
      assets: { "docs/img/shot.png": "/api/private-media/shot" },
      links: { "docs/other.md": "page-other" },
      pages: new Map([
        ["docs/other.md", "page-other"],
        ["notes/far.md", "page-far"],
      ]),
    };

    it("writes links to other pages and stored images back as the paths the file used", () => {
      const original =
        "Read [the other](./other.md#setup) page.\n\n![Shot](img/shot.png)\n\nEnd.\n";
      const { edit, write } = synced(original, "docs/guide.md", references);
      expect(JSON.stringify(edit.doc)).toContain("/page/page-other#setup");
      expect(JSON.stringify(edit.doc)).toContain("/api/private-media/shot");
      const text = written(
        write((page) => {
          replaceText(page.doc, "Read ", "Now read ");
          replaceText(page.doc, "End", "The end");
        }),
      );
      expect(text).toBe(
        "Now read [the other](./other.md#setup) page.\n\n![Shot](img/shot.png)\n\nThe end.\n",
      );
    });

    it("writes a new link to a page in the folder as a relative path", () => {
      const { write } = synced("Intro.\n", "docs/guide.md", references);
      const text = written(
        write((page) =>
          page.doc.content.push({
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "far",
                marks: [{ type: "link", attrs: { href: "/page/page-far" } }],
              },
            ],
          }),
        ),
      );
      expect(text).toBe("Intro.\n\n[far](../notes/far.md)\n");
    });

    it("refuses an image added in Content, which the repository doesn't have", () => {
      const { write } = synced("Intro.\n", "docs/guide.md", references);
      const result = write((page) =>
        page.doc.content.push({
          type: "image",
          attrs: { src: "/api/private-media/new-upload", alt: "New" },
        }),
      );
      expect(result.ok).toBe(false);
      expect(!result.ok && result.message).toContain(
        "an image added in Content",
      );
    });

    it("spells each link of a rewritten paragraph as that paragraph did", () => {
      const original =
        "See [first](./other.md?view=one)\nand [second](./other.md?view=two).\n";
      const { write } = synced(original, "docs/guide.md", references);
      expect(
        written(write((page) => replaceText(page.doc, "See", "Read"))),
      ).toBe(original.replace("See", "Read"));
    });

    it("spells a link whose text changes formatting once", () => {
      const original =
        "See [**bold** words](./other.md?view=one) and [plain](./other.md?view=two).\n";
      const { write } = synced(original, "docs/guide.md", references);
      expect(
        written(write((page) => replaceText(page.doc, "See", "Read"))),
      ).toBe(original.replace("See", "Read"));
    });

    it("writes a link to a stored image back as the image's path", () => {
      const original = "See [the shot](img/shot.png) here.\n";
      const { edit, write } = synced(original, "docs/guide.md", references);
      expect(JSON.stringify(edit.doc)).toContain("/api/private-media/shot");
      expect(
        written(write((page) => replaceText(page.doc, "here", "there"))),
      ).toBe(original.replace("here", "there"));
      const suffixed = "See [the shot](img/shot.png?view=large#crop) here.\n";
      expect(
        written(
          synced(suffixed, "docs/guide.md", references).write((page) =>
            replaceText(page.doc, "here", "there"),
          ),
        ),
      ).toBe(suffixed.replace("here", "there"));
    });

    it("keeps both names of an image stored once for both", () => {
      const original = "![A](a.png)\n\n![B](b.png)\n\nEnd.\n";
      const twins: FileReferences = {
        ...NO_REFERENCES,
        assets: {
          "docs/a.png": "/api/private-media/same",
          "docs/b.png": "/api/private-media/same",
        },
      };
      const { edit, write } = synced(original, "docs/guide.md", twins);
      expect(nodesOfType(edit.doc, "image").map((n) => n.attrs?.src)).toEqual([
        "/api/private-media/same",
        "/api/private-media/same",
      ]);
      expect(write(() => {})).toMatchObject({ ok: true, changed: false });
      const renamed = write((page) => {
        const image = at(nodesOfType(page.doc, "image"), 0);
        image.attrs = { ...image.attrs, alt: "Alpha" };
      });
      expect(written(renamed)).toBe(original.replace("[A]", "[Alpha]"));
    });

    it("keeps each name of an image stored once for several when they're rewritten", () => {
      const twins: FileReferences = {
        ...NO_REFERENCES,
        assets: {
          "docs/a.png": "/api/private-media/same",
          "docs/b.png": "/api/private-media/same",
        },
      };
      const renameLast = (page: PageEdit) => {
        for (const image of nodesOfType(page.doc, "image").slice(1)) {
          image.attrs = { ...image.attrs, alt: `${String(image.attrs?.alt)}s` };
        }
      };
      const apart = "![Seed](a.png)\n\n![Bee](b.png)\n\n![Ay](a.png)\n";
      expect(
        written(synced(apart, "docs/guide.md", twins).write(renameLast)),
      ).toBe("![Seed](a.png)\n\n![Bees](b.png)\n\n![Ays](a.png)\n");
      const together = "![Seed](a.png)\n\n![Bee](b.png) ![Ay](a.png)\n";
      expect(
        written(synced(together, "docs/guide.md", twins).write(renameLast)),
      ).toMatch(/!\[Bees\]\(b\.png\)\s+!\[Ays\]\(a\.png\)/);
    });

    it("refuses a link to an image in the folder the sync never stored", () => {
      const original = "See [gone](./gone.png).\n\nIntro.\n";
      const { write } = synced(original, "docs/guide.md", references);
      // An image the file already linked to reads the same way it did.
      expect(
        written(write((page) => replaceText(page.doc, "Intro", "Start"))),
      ).toBe(original.replace("Intro", "Start"));
      const result = write((page) =>
        page.doc.content.push({
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Photo",
              marks: [{ type: "link", attrs: { href: "./photo.png" } }],
            },
          ],
        }),
      );
      expect(result).toMatchObject({ ok: false, reason: "unverifiable" });
      expect(!result.ok && result.message).toContain("docs/photo.png");
    });

    it("computes relative paths between folders", () => {
      expect(relativePath("a/b/c.md", "a/b/d.md")).toBe("d.md");
      expect(relativePath("a/b/c.md", "a/e/f.md")).toBe("../e/f.md");
      expect(relativePath("c.md", "a/my file.md")).toBe("a/my%20file.md");
    });
  });

  describe("blocks Markdown reads its own way", () => {
    it("keeps a list's untouched items as written when one item changes", () => {
      const original = "Steps:\n\n* one\n* two `code`\n*   three\n- [ ] task\n";
      const { write } = synced(original);
      expect(
        written(write((page) => replaceText(page.doc, "one", "first"))),
      ).toBe(original.replace("one", "first"));
    });

    it("ticks a task", () => {
      const original = "- [ ] buy milk\n- [x] done\n";
      const { write } = synced(original);
      const text = written(
        write((page) => {
          at(at(page.doc.content, 0).content, 0).attrs = { checked: true };
        }),
      );
      expect(text).toBe("- [x] buy milk\n- [x] done\n");
    });

    it("writes two lists as the one list Content stores when the heading between them goes", () => {
      const original = "1. a\n2. b\n\n## Next\n\n1. c\n2. d\n";
      const { write } = synced(original);
      const text = written(
        write((page) => {
          page.doc.content = page.doc.content.filter(
            (b) => b.type !== "heading",
          );
        }),
      );
      expect(text).toBe("1. a\n2. b\n3. c\n4. d\n");
    });

    it("edits inside a GitHub alert", () => {
      const original = "> [!WARNING]\n> Back up first.\n\nAfter.\n";
      const { edit, write } = synced(original);
      expect(at(edit.doc.content, 0).type).toBe("notionCallout");
      expect(
        written(write((page) => replaceText(page.doc, "first", "today"))),
      ).toBe(original.replace("first", "today"));
    });

    it("writes a new toggle as details", () => {
      const { write } = synced("Intro.\n");
      const out = written(
        write((page) =>
          page.doc.content.push({
            type: "notionToggle",
            content: [
              { type: "notionToggleSummary", content: [text("More <info>")] },
              paragraph("Hidden."),
            ],
          }),
        ),
      );
      expect(out).toBe(
        "Intro.\n\n<details>\n<summary>More &lt;info&gt;</summary>\n\nHidden.\n\n</details>\n",
      );
    });

    it("keeps formatting that spans a link as one run", () => {
      const original = "- **[Shared](https://example.com).** One.\n- Two.\n";
      const { write } = synced(original);
      expect(
        written(write((page) => replaceText(page.doc, "Two", "Too"))),
      ).toBe(original.replace("Two", "Too"));
    });

    it("writes underline as HTML and refuses colors", () => {
      const { write } = synced("Intro.\n");
      const marked = (type: string, attrs?: Record<string, unknown>) =>
        write((page) =>
          page.doc.content.push({
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "x",
                marks: [attrs ? { type, attrs } : { type }],
              },
            ],
          }),
        );
      expect(written(marked("underline"))).toBe("Intro.\n\n<u>x</u>\n");
      const colored = marked("notionSpan", { color: "red" });
      expect(colored.ok).toBe(false);
      expect(!colored.ok && colored.message).toContain("color formatting");
    });

    it("refuses an edit to the footnotes Content gathers at the end", () => {
      const original = "Text with a note.[^1]\n\nMore.\n\n[^1]: The note.\n";
      const { write } = synced(original);
      expect(
        written(write((page) => replaceText(page.doc, "More", "Most"))),
      ).toBe(original.replace("More", "Most"));
      const note = write((page) => replaceText(page.doc, "The note", "A note"));
      expect(!note.ok && note.reason).toBe("footnotes-changed");
      const marker = write((page) =>
        replaceText(page.doc, "Text with", "Words with"),
      );
      expect(!marker.ok && marker.reason).toBe("footnotes-changed");
    });

    it("edits a paragraph whose code shows a footnote marker", () => {
      const original = "Use `[^id]` here.\n";
      const { write } = synced(original);
      expect(
        written(write((page) => replaceText(page.doc, "here", "there"))),
      ).toBe(original.replace("here", "there"));
    });

    it("keeps a comment above the block it was above", () => {
      const ignore = "<!-- prettier-ignore -->\n\n-   Keep.\n";
      expect(
        written(
          synced(ignore).write((page) =>
            page.doc.content.unshift(paragraph("New.")),
          ),
        ),
      ).toBe(`New.\n\n${ignore}`);
      const between = "Alpha.\n\n<!-- note -->\n\nBeta.\n";
      expect(
        written(
          synced(between).write((page) => {
            replaceText(page.doc, "Alpha", "Alpha one");
            replaceText(page.doc, "Beta", "Beta two");
          }),
        ),
      ).toBe("Alpha one.\n\n<!-- note -->\n\nBeta two.\n");
    });

    it("keeps a comment above its block when blocks around it come and go", () => {
      const original =
        "Apples grow on trees in the orchard.\n\n<!-- bananas -->\n\nBananas grow in bunches on tall plants.\n\nThe end.\n";
      expect(
        written(
          synced(original).write((page) => {
            page.doc.content.splice(0, 1);
            replaceText(page.doc, "in bunches", "in big bunches");
            page.doc.content.splice(1, 0, paragraph("Cherries are small."));
          }),
        ),
      ).toBe(
        "<!-- bananas -->\n\nBananas grow in big bunches on tall plants.\n\nCherries are small.\n\nThe end.\n",
      );
      const between =
        "Alpha speaks of apples.\n\n<!-- beta -->\n\nBeta speaks of bananas.\n";
      expect(
        written(
          synced(between).write((page) => {
            replaceText(page.doc, "apples", "ripe apples");
            replaceText(page.doc, "bananas", "ripe bananas");
            page.doc.content.push(paragraph("Gamma speaks of cherries."));
          }),
        ),
      ).toBe(
        "Alpha speaks of ripe apples.\n\n<!-- beta -->\n\nBeta speaks of ripe bananas.\n\nGamma speaks of cherries.\n",
      );
    });

    it("leaves out blank paragraphs, which Markdown can't hold", () => {
      const original = "One.\n\nTwo.\n";
      const { write } = synced(original);
      const blank = write((page) =>
        page.doc.content.splice(1, 0, { type: "paragraph" }),
      );
      expect(blank).toMatchObject({ ok: true, changed: false, text: original });
      expect(blank.ok && blank.readBack.doc.content).toHaveLength(2);
      expect(
        written(
          write((page) => {
            page.doc.content.splice(1, 0, { type: "paragraph" });
            replaceText(page.doc, "Two", "Three");
          }),
        ),
      ).toBe("One.\n\nThree.\n");
    });

    it("refuses a block color", () => {
      const { write } = synced("Intro.\n");
      const result = write((page) => {
        at(page.doc.content, 0).attrs = { color: "red" };
      });
      expect(result).toMatchObject({ ok: false, reason: "not-markdown" });
      expect(!result.ok && result.message).toContain("a block color");
      const blank = write((page) =>
        page.doc.content.push({
          type: "paragraph",
          attrs: { color: "red_bg" },
        }),
      );
      expect(blank).toMatchObject({ ok: false, reason: "not-markdown" });
      expect(!blank.ok && blank.message).toContain("a block color");
    });

    it("refuses table colors", () => {
      const { write } = synced("| A | B |\n| - | - |\n| 1 | 2 |\n");
      const colored = (change: (table: PMNode) => void) =>
        write((page) => change(at(nodesOfType(page.doc, "table"), 0)));
      const messages = [
        colored((table) => {
          const cell = at(at(table.content, 1).content, 0);
          cell.attrs = { ...cell.attrs, color: "red_bg" };
        }),
        colored((table) => {
          const row = at(table.content, 1);
          row.attrs = { ...row.attrs, color: "blue_bg" };
        }),
        colored((table) => {
          table.attrs = {
            ...table.attrs,
            colMeta: [{ color: "green_bg" }, {}],
          };
        }),
      ].map((result) => (result.ok ? "written" : result.message));
      expect(messages).toEqual([
        expect.stringContaining("a table cell color"),
        expect.stringContaining("a table row color"),
        expect.stringContaining("a table column color"),
      ]);
    });

    it("keeps link definitions at the end below text added there", () => {
      const original = "See [docs][d].\n\n[d]: https://example.com\n";
      const { write } = synced(original);
      expect(
        written(write((page) => page.doc.content.push(paragraph("Added.")))),
      ).toBe("See [docs][d].\n\nAdded.\n\n[d]: https://example.com\n");
    });

    it("keeps MDX components exactly and refuses edits to them", () => {
      const original =
        'Intro.\n\n<Callout tone="info">\n\nInside.\n\n</Callout>\n';
      const { write } = synced(original, "docs/page.mdx");
      expect(
        written(write((page) => replaceText(page.doc, "Intro", "Start"))),
      ).toBe(original.replace("Intro", "Start"));
    });

    it("names what the page holds that Markdown can't", () => {
      const { write } = synced("Intro.\n");
      const result = write((page) =>
        page.doc.content.push({
          type: "notionCallout",
          attrs: { icon: "🙂", color: "gray_bg" },
          content: [paragraph("Aside.")],
        }),
      );
      expect(result.ok).toBe(false);
      expect(!result.ok && result.message).toBe(
        "Markdown can't hold a callout, so the page can't be written to the file. Remove it to send the rest.",
      );
    });
  });

  it("aligns blocks on their longest common run", () => {
    expect(alignBlocks(["a", "b", "c", "d"], ["a", "x", "c", "d"])).toEqual([
      0, -1, 2, 3,
    ]);
    expect(alignBlocks(["a", "b"], ["b", "a", "b"])).toEqual([1, 2]);
  });

  it("traces every top-level block of a file to its lines", () => {
    const original =
      "# T\n\nOne.\n\n<!-- note -->\n\n- a\n- [ ] b\n\n[x]: https://x.y\n";
    const draft = parseMarkdownImport({
      sourcePath: "a.md",
      text: original,
      tablePadding: newTablePaddingBudget(),
      sourceMap: true,
    });
    const map = draft.sourceMap;
    if (!map) throw new Error("no source map");
    expect(map.titleTaken).toBe(true);
    expect(
      map.spans.map((span) => [
        map.body.slice(span.start, span.end),
        span.blocks,
      ]),
    ).toEqual([
      ["# T", 1],
      ["One.", 1],
      ["<!-- note -->", 0],
      ["- a\n- [ ] b", 2],
      ["[x]: https://x.y", 0],
    ]);
  });
});

const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url));

function sample(directory: string, extension: string, count: number) {
  const absolute = join(REPO_ROOT, directory);
  const paths = readdirSync(absolute)
    .filter((name) => name.endsWith(extension))
    .map((name) => join(absolute, name))
    .filter((path) => statSync(path).size <= 30_000)
    .sort();
  const step = Math.max(1, Math.floor(paths.length / count));
  return paths.filter((_, index) => index % step === 0).slice(0, count);
}

const CORPUS = [
  ...sample("templates/content/changelog", ".md", 25),
  ...sample("packages/core/docs/content", ".mdx", 25),
  ...sample("docs", ".md", 25),
].map((path) => ({
  name: relative(REPO_ROOT, path).split("\\").join("/"),
  text: readFileSync(path, "utf8"),
}));

describe("writing back the repository's own Markdown", () => {
  it.each(CORPUS)("$name", ({ name, text: original }) => {
    const { edit, write } = synced(original, name);
    const unchanged = write(() => {});
    // Only a file Content stores in another shape can't be traced.
    expect(unchanged.ok ? unchanged.text : unchanged.reason).toBe(
      unchanged.ok ? original : "not-traceable",
    );
    if (!unchanged.ok) return;

    const inserted = write((page) =>
      page.doc.content.splice(1, 0, paragraph("Quokka paragraph.")),
    );
    expect(written(inserted)).toContain("\n\nQuokka paragraph.\n");

    const from = textNodes(edit.doc, " ").find(
      (node) => !node.marks?.length && (node.text?.length ?? 0) > 3,
    )?.text;
    if (from === undefined) return;
    const edited = write((page) =>
      replaceText(page.doc, from, `${from} Quokka`),
    );
    // A changed line in locked syntax or a footnote is refused instead.
    const outcome = !edited.ok
      ? edited.reason
      : !edited.changed || !edited.text.includes("Quokka")
        ? "lost the edit"
        : edited.edits.length > 2
          ? "spread the edit"
          : "written";
    expect(["written", "locked-syntax-changed", "footnotes-changed"]).toContain(
      outcome,
    );
  });
});
