import { describe, expect, it } from "vitest";

import { legacyBlocksFieldIdentity } from "../blocks-field-identity";
import { buildDocumentExport } from "../document-export";
import { docToNfm, nfmToDoc } from "../nfm";
import { pendingWikiHref, pendingWikiTarget } from "../wiki-link-href";
import { finalizePlannedPage, planMarkdownPages } from "./plan";
import type { ImportNote } from "./types";
import {
  frontmatterAliases,
  matchWikiLink,
  parseWikiLink,
  standInWikiLinks,
  wikiLinkIndex,
  wikiLinkNames,
  wikiLinkText,
} from "./wiki-links";

function link(written: string) {
  const parsed = parseWikiLink(written);
  if (!parsed) throw new Error(`${written} is not a wiki link`);
  return parsed;
}

function sourcePage(input: Parameters<typeof planMarkdownPages>[0]) {
  const page = planMarkdownPages(input).pages.find(
    (entry) => entry.path === "Source.md",
  );
  if (!page) throw new Error("missing page");
  return page;
}

function notesByKind(notes: ImportNote[]) {
  return Object.fromEntries(notes.map((note) => [note.kind, note]));
}

function docTexts(doc: unknown): string[] {
  const out: string[] = [];
  const visit = (value: unknown) => {
    if (Array.isArray(value)) value.forEach(visit);
    else if (value && typeof value === "object") {
      const node = value as Record<string, unknown>;
      if (node.type === "text" && typeof node.text === "string") {
        out.push(node.text);
      }
      Object.values(node).forEach(visit);
    }
  };
  visit(doc);
  return out;
}

describe("wiki links", () => {
  it("reads the target, heading, label and image of a link", () => {
    expect(link("[[Other note]]")).toMatchObject({
      name: "Other note",
      heading: null,
      label: null,
      image: false,
    });
    expect(link("[[Other note.md|the label]]")).toMatchObject({
      name: "Other note",
      label: "the label",
    });
    expect(link("[[Other note#Plan#Second part]]")).toMatchObject({
      name: "Other note",
      heading: "Second part",
    });
    expect(link("[[Other note#^block-id]]")).toMatchObject({
      name: "Other note",
      heading: null,
    });
    expect(link("[[#Goals]]")).toMatchObject({ name: "", heading: "Goals" });
    expect(link("![[diagram.png|300]]")).toMatchObject({
      image: true,
      label: null,
    });
    expect(link("![[diagram.png|A diagram|300x200]]")).toMatchObject({
      label: "A diagram",
    });
    expect(link("![[Other note]]")).toMatchObject({
      image: false,
    });
    expect(link("[[Note\\|label]]")).toMatchObject({
      name: "Note",
      label: "label",
    });
    expect(parseWikiLink("[[|label]]")).toBeNull();
    expect(parseWikiLink("[[#^block]]")).toBeNull();

    expect(wikiLinkText(link("[[Other note#Second part]]"))).toBe(
      "Other note > Second part",
    );
    expect(wikiLinkText(link("[[Other note|the label]]"))).toBe("the label");
  });

  it("stands in for links with text of the same length, and puts them back", () => {
    const source =
      "See [[Plan]] and ![[a.png]], not \\[[Escaped]], then \\![[Shown as link]].";
    const wiki = standInWikiLinks(source);
    if (!wiki) throw new Error("expected stand-ins");
    expect(wiki.text).toHaveLength(source.length);
    expect(wiki.text).not.toContain("[[Plan]]");
    expect(wiki.text).toContain("\\[[Escaped]]");
    expect(wiki.restore(wiki.text)).toBe(source);
    expect(wiki.visible(wiki.text)).toBe(
      "See Plan and , not \\[[Escaped]], then \\!Shown as link.",
    );
    const pieces = wiki.pieces(wiki.text);
    expect(
      pieces.map((piece) =>
        typeof piece === "string" ? piece : piece.written,
      ),
    ).toEqual([
      "See ",
      "[[Plan]]",
      " and ",
      "![[a.png]]",
      ", not \\[[Escaped]], then \\!",
      "[[Shown as link]]",
      ".",
    ]);
    expect(standInWikiLinks("No links here")).toBeNull();
  });

  it("never mistakes a character in the source for a stand-in", () => {
    const source = " &#xE007; [[Plan]] ";
    const wiki = standInWikiLinks(source);
    if (!wiki) throw new Error("expected stand-ins");
    expect(wiki.restore(wiki.text)).toBe(source);
    expect(wiki.visible(wiki.text)).toBe(" &#xE007; Plan ");
  });

  it("sends a shared file name to the closest note, as Obsidian does", () => {
    const index = wikiLinkIndex({
      notes: ["a/Topic.md", "b/Topic.md", "a/x/Source.md", "b/Source.md"],
      files: ["images/Topic.png"],
    });
    const match = (written: string, from: string) =>
      matchWikiLink(index, link(written), from);

    expect(match("[[Topic]]", "a/x/Source.md")).toEqual({
      kind: "note",
      path: "a/Topic.md",
    });
    expect(match("[[topic]]", "b/Source.md")).toEqual({
      kind: "note",
      path: "b/Topic.md",
    });
    expect(match("[[Topic]]", "Root.md")).toEqual({
      kind: "note",
      path: "a/Topic.md",
    });
    expect(match("[[b/Topic]]", "a/x/Source.md")).toEqual({
      kind: "note",
      path: "b/Topic.md",
    });
    expect(match("[[../Topic]]", "a/x/Source.md")).toEqual({
      kind: "note",
      path: "a/Topic.md",
    });
    expect(match("[[/c/Topic]]", "a/x/Source.md")).toEqual({
      kind: "missing",
    });
    expect(match("[[Topic.png]]", "a/x/Source.md")).toEqual({
      kind: "file",
      path: "images/Topic.png",
    });
  });

  it("embeds an image file over a note of the same name, and links a note named like an image", () => {
    const index = wikiLinkIndex({
      notes: ["diagram.png.md"],
      files: ["diagram.png"],
    });
    expect(matchWikiLink(index, link("![[diagram.png]]"), "Source.md")).toEqual(
      { kind: "file", path: "diagram.png" },
    );
    expect(link("![[diagram.png.md]]")).toMatchObject({ image: false });
    expect(
      matchWikiLink(index, link("![[diagram.png.md]]"), "Source.md"),
    ).toEqual({ kind: "note", path: "diagram.png.md" });

    const noteOnly = wikiLinkIndex({ notes: ["x.png.md"], files: [] });
    expect(matchWikiLink(noteOnly, link("![[x.png]]"), "Source.md")).toEqual({
      kind: "missing",
    });
    const fileOnly = wikiLinkIndex({ notes: [], files: ["x.png"] });
    expect(matchWikiLink(fileOnly, link("![[x.png.md]]"), "Source.md")).toEqual(
      { kind: "missing" },
    );
  });

  it("matches aliases and existing pages, and names each when more than one fits", () => {
    const index = wikiLinkIndex({
      notes: ["Plan.md", "Roadmap.md", "Ideas.md"],
      files: [],
      aliases: new Map([
        ["Roadmap.md", ["The road"]],
        ["Plan.md", ["Shared"]],
        ["Ideas.md", ["shared"]],
      ]),
      pages: new Map([
        ["projects", [{ title: "Projects", href: "/page/proj1" }]],
        [
          "inbox",
          [
            { title: "Inbox", href: "/page/inbox1" },
            { title: "inbox", href: "/page/inbox2" },
          ],
        ],
        ["plan", [{ title: "Plan", href: "/page/old-plan" }]],
      ]),
    });
    const match = (written: string) =>
      matchWikiLink(index, link(written), "Plan.md");

    expect(match("[[the road]]")).toEqual({
      kind: "note",
      path: "Roadmap.md",
    });
    expect(match("[[Shared]]")).toEqual({
      kind: "ambiguous",
      names: ["Plan", "Ideas"],
    });
    expect(match("[[Projects]]")).toEqual({
      kind: "page",
      href: "/page/proj1",
    });
    expect(match("[[Archive/Projects]]")).toEqual({
      kind: "page",
      href: "/page/proj1",
    });
    expect(match("[[Inbox]]")).toEqual({
      kind: "ambiguous",
      names: ["Inbox", "inbox"],
    });
    expect(match("[[Plan]]")).toEqual({ kind: "note", path: "Plan.md" });
    expect(match("[[./missing/Plan]]")).toEqual({ kind: "missing" });
    expect(match("[[../Projects]]")).toEqual({ kind: "missing" });
    expect(match("[[.. /Plan]]")).toEqual({ kind: "missing" });
    expect(match("[[Nowhere]]")).toEqual({ kind: "missing" });
  });

  it("reads aliases from frontmatter and the names a set of files links to", () => {
    expect(
      frontmatterAliases({ aliases: ["One", "Two", 3, null], tags: ["x"] }),
    ).toEqual(["One", "Two", "3"]);
    expect(frontmatterAliases({ Alias: "Solo" })).toEqual(["Solo"]);
    expect(frontmatterAliases(null)).toEqual([]);
    expect([
      ...wikiLinkNames([
        "[[a/Plan#Goals]] and ![[x.png]]",
        "[[ Inbox |i]] and [later](/wiki/Some%20day#Soon)",
        '[a](</wiki/Angle>) [t](/wiki/Titled "t")\n[r]: /wiki/Ref',
      ]),
    ]).toEqual([
      "plan",
      "x.png",
      "inbox",
      "some day",
      "angle",
      "titled",
      "ref",
    ]);
  });

  it("writes a pending link that names the page and heading", () => {
    const href = pendingWikiHref("Plan (draft)/2026", "Goals & risks");
    expect(href).toBe("/wiki/Plan%20%28draft%29%2F2026#Goals%20%26%20risks");
    expect(pendingWikiTarget(href)).toEqual({
      name: "Plan (draft)/2026",
      heading: "Goals & risks",
    });
    expect(pendingWikiTarget("/page/abc")).toBeNull();
  });
});

describe("wiki links on import", () => {
  const assetUrl = (path: string) => `https://files.example/${path}`;

  it("WL-1 to WL-3: links, labels, headings and embeds open the imported pages", () => {
    const { pages } = planMarkdownPages({
      markdown: [
        {
          path: "notes/Source.md",
          text: [
            "# Source",
            "",
            "See [[Other note]], [[Other note|the label]] and [[Other note#Second part]].",
            "",
            "![[diagram.png]]",
            "",
            "![[Other note]]",
            "",
            "Jump to [[#Goals]].",
          ].join("\n"),
        },
        { path: "notes/Other note.md", text: "# Other note\n\n## Second part" },
      ],
      imagePaths: new Set(["notes/diagram.png"]),
    });
    const source = pages.find((page) => page.path === "notes/Source.md");
    if (!source) throw new Error("missing page");
    expect(source.uploads).toEqual([
      expect.objectContaining({ kind: "file", path: "notes/diagram.png" }),
    ]);

    const stored = finalizePlannedPage(source, {
      assetUrl: (request) =>
        request.kind === "file" ? assetUrl(request.path) : null,
      pageHref: (path) =>
        path === "notes/Other note.md" ? "/page/other123" : null,
    });
    expect(stored.content).toContain("[Other note](/page/other123)");
    expect(stored.content).toContain("[the label](/page/other123)");
    expect(stored.content).toContain("(/page/other123#Second%20part)");
    expect(stored.content).toContain(
      "![](https://files.example/notes/diagram.png)",
    );
    expect(stored.content).toContain("[Goals](#Goals)");
    expect(stored.content).not.toContain("[[");
    expect(stored.report.status).not.toBe("lost");
    expect(notesByKind(stored.report.notes)["text-not-landed"]).toBeUndefined();
  });

  it("WL-4 and WL-7: links to pages already in the space, and two that share a title", () => {
    const page = sourcePage({
      markdown: [
        {
          path: "Source.md",
          text: "Back to [[Projects]], into [[Inbox]], toward [[Someday]].",
        },
      ],
      imagePaths: new Set(),
      existingPages: new Map([
        ["projects", [{ title: "Projects", href: "/page/proj1" }]],
        [
          "inbox",
          [
            { title: "Inbox", href: "/page/inbox1" },
            { title: "Inbox", href: "/page/inbox2" },
          ],
        ],
      ]),
    });
    const stored = finalizePlannedPage(page, {
      assetUrl: () => null,
      pageHref: () => null,
    });
    expect(stored.content).toContain("[Projects](/page/proj1)");
    expect(stored.content).toContain("[Inbox](/wiki/Inbox)");
    expect(stored.content).toContain("[Someday](/wiki/Someday)");
    const notes = notesByKind(stored.report.notes);
    expect(notes["wiki-link-ambiguous"]).toMatchObject({
      count: 1,
      samples: ["Inbox → Inbox, Inbox"],
    });
    expect(notes["wiki-link-not-in-content"]).toMatchObject({
      count: 1,
      samples: ["Someday"],
    });
    expect(stored.report.status).toBe("converted");
  });

  it("WL-5: a link to a note not in Content stays a pending link the report counts", () => {
    const page = sourcePage({
      markdown: [
        {
          path: "Source.md",
          text: "[[Missing note]] twice: [[missing note#Plan|again]] and ![[gone.png]].",
        },
      ],
      imagePaths: new Set(),
    });
    expect(page.preview.content).toContain(
      "[Missing note](/wiki/Missing%20note)",
    );
    expect(page.preview.content).toContain(
      "[again](/wiki/missing%20note#Plan)",
    );
    const notes = notesByKind(page.preview.report.notes);
    expect(notes["wiki-link-not-in-content"]).toMatchObject({
      count: 2,
      samples: ["Missing note", "missing note#Plan"],
    });
    expect(notes["asset-missing"]).toMatchObject({ samples: ["gone.png"] });
  });

  it("keeps wiki-link text literal in code, inside other links and when escaped", () => {
    const page = sourcePage({
      markdown: [
        {
          path: "Source.md",
          text: [
            "Code `[[Plan]]` and [see [[Plan]]](https://example.com) and \\[[Plan]].",
            "",
            "Not [go [[Plan]]](custom:example), nor [[a `b` c]].",
            "",
            'Try <code>[[Plan]]</code> and <a href="custom:example">[[Plan]]</a>.',
            "",
            "```",
            "[[Plan]]",
            "```",
            "",
            "| Name | Link |",
            "| --- | --- |",
            "| one | [[Plan\\|the plan]] |",
          ].join("\n"),
        },
        { path: "Plan.md", text: "# Plan" },
      ],
      imagePaths: new Set(),
    });
    const texts = docTexts(page.preview.doc);
    expect(texts).toContain("[[Plan]]");
    expect(texts).toContain("see [[Plan]]");
    expect(texts.join("")).toContain("Not go [[Plan]], nor [[a b c]].");
    expect(texts.join("")).toContain("Try [[Plan]] and [[Plan]].");
    expect(texts).toContain("the plan");
    expect(page.preview.content).toContain("[the plan](Plan.md)");
    expect(page.preview.content).toContain(
      "[see \\[\\[Plan\\]\\]](https://example.com)",
    );
    expect(texts.some((text) => text.includes("the plan]]"))).toBe(false);
    expect(
      notesByKind(page.preview.report.notes)["text-not-landed"],
    ).toBeUndefined();
  });

  it("reads wiki links in a note written in Content's own Markdown", () => {
    const page = sourcePage({
      markdown: [
        {
          path: "Source.md",
          text: [
            '<callout icon="💡">',
            "See [[Other note]] and `[[Code]]`.",
            "![[chart.png]]",
            "Not [go [[Other note]]](custom:example).",
            "</callout>",
            "",
            "![[diagram.png]]",
            "",
            "Then [[Other note#Second part|part two]] and [[Someday]].",
          ].join("\n"),
        },
        { path: "Other note.md", text: "# Other note\n\n## Second part" },
      ],
      imagePaths: new Set(["diagram.png", "chart.png"]),
    });
    expect(page.draft.dialect).toBe("nfm");
    expect(page.uploads).toHaveLength(2);
    expect(page.uploads).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "file", path: "diagram.png" }),
        expect.objectContaining({ kind: "file", path: "chart.png" }),
      ]),
    );
    const stored = finalizePlannedPage(page, {
      assetUrl: (request) =>
        request.kind === "file" ? assetUrl(request.path) : null,
      pageHref: (path) => (path === "Other note.md" ? "/page/other123" : null),
    });
    expect(stored.content).toContain("[Other note](/page/other123)");
    expect(stored.content).toContain("`[[Code]]`");
    expect(stored.content).toContain("![](https://files.example/diagram.png)");
    expect(stored.content).toContain(
      "[part two](/page/other123#Second%20part)",
    );
    expect(stored.content).toContain("[Someday](/wiki/Someday)");
    const callout = nfmToDoc(stored.content).content.find(
      (block) => block.type === "notionCallout",
    );
    expect(callout?.content?.map((block) => block.type)).toEqual([
      "paragraph",
      "image",
      "paragraph",
    ]);
    expect(docTexts(callout)).toContain("Not go [[Other note]].");
    const notes = notesByKind(stored.report.notes);
    expect(notes["text-not-landed"]).toBeUndefined();
    expect(notes["wiki-link-not-in-content"]).toMatchObject({
      samples: ["Someday"],
    });
  });

  it("WL-8: a page exported with pending links imports with them again", () => {
    const written = [
      "See [Someday](/wiki/Someday) and [later on](/wiki/Someday#Later).",
      "",
      "| Name | Link |",
      "| --- | --- |",
      "| one | [in a table](/wiki/Someday) |",
    ].join("\n");
    const stored = docToNfm(nfmToDoc(written));
    const exportOf = (content: string) =>
      buildDocumentExport({
        id: "doc_1",
        title: "Source",
        content,
        format: "markdown",
        blocksFields: [
          {
            databaseId: "database-1",
            propertyId: "content",
            name: "Content",
            position: 0,
            primary: true,
            markdown: content,
            identity: legacyBlocksFieldIdentity({
              documentId: "doc_1",
              propertyId: "content",
              markdown: content,
            }),
          },
        ],
      }).content;
    expect(exportOf(written)).toContain(
      "See [[Someday]] and [[Someday#Later|later on]].",
    );
    expect(exportOf(written)).toContain("| one | [[Someday\\|in a table]] |");
    const exported = exportOf(stored);
    expect(exported).toContain("<td>[[Someday|in a table]]</td>");

    for (const text of [exportOf(written), exported]) {
      const alone = sourcePage({
        markdown: [{ path: "Source.md", text }],
        imagePaths: new Set(),
      });
      expect(alone.preview.content).toBe(stored);
    }

    const withTarget = sourcePage({
      markdown: [
        { path: "Source.md", text: exported },
        { path: "Someday.md", text: "# Someday\n\n## Later" },
      ],
      imagePaths: new Set(),
    });
    const linked = finalizePlannedPage(withTarget, {
      assetUrl: () => null,
      pageHref: (path) => (path === "Someday.md" ? "/page/someday1" : null),
    });
    expect(linked.content).toContain("[Someday](/page/someday1)");
    expect(linked.content).toContain("[later on](/page/someday1#Later)");
    expect(linked.content).toContain("[in a table](/page/someday1)");
  });

  it("links a pending link written as Markdown once its page is imported", () => {
    const page = sourcePage({
      markdown: [
        {
          path: "Source.md",
          text: "Back to [Someday](/wiki/Someday) and [later](/wiki/Someday#Later).",
        },
        { path: "notes/Someday.md", text: "# Someday\n\n## Later" },
      ],
      imagePaths: new Set(),
    });
    const stored = finalizePlannedPage(page, {
      assetUrl: () => null,
      pageHref: (path) =>
        path === "notes/Someday.md" ? "/page/someday1" : null,
    });
    expect(stored.content).toContain(
      "Back to [Someday](/page/someday1) and [later](/page/someday1#Later).",
    );
    expect(
      notesByKind(stored.report.notes)["wiki-link-not-in-content"],
    ).toBeUndefined();
  });

  it("keeps ordinary links under a wiki folder as file links", () => {
    const page = sourcePage({
      markdown: [
        {
          path: "Source.md",
          text: "[read](/wiki/Topic.md) and [draft](/wiki/Plan?draft=1).",
        },
        { path: "wiki/Topic.md", text: "# Topic" },
      ],
      imagePaths: new Set(),
    });
    const stored = finalizePlannedPage(page, {
      assetUrl: () => null,
      pageHref: (path) => (path === "wiki/Topic.md" ? "/page/topic1" : null),
    });
    expect(stored.content).toContain("[read](/page/topic1)");
    expect(stored.content).not.toContain("%3F");
    expect(
      notesByKind(stored.report.notes)["wiki-link-not-in-content"],
    ).toBeUndefined();
  });

  it("links an embedded image to its file where Content can't show an image", () => {
    const finalize = (text: string) =>
      finalizePlannedPage(
        sourcePage({
          markdown: [{ path: "Source.md", text }],
          imagePaths: new Set(["x.png"]),
        }),
        {
          assetUrl: (request) =>
            request.kind === "file" ? assetUrl(request.path) : null,
          pageHref: () => null,
        },
      );
    const table = finalize("| Shot |\n| --- |\n| ![[x.png]] |");
    expect(table.content).toContain("[x.png](https://files.example/x.png)");
    expect(
      notesByKind(table.report.notes)["unsupported-markdown"],
    ).toBeUndefined();

    const quote = finalize(
      '<callout icon="💡">\nHi\n</callout>\n\n> ![[x.png]]',
    );
    expect(quote.content).toContain("[x.png](https://files.example/x.png)");
    expect(
      notesByKind(quote.report.notes)["structure-changed-on-save"],
    ).toBeUndefined();
  });
});
