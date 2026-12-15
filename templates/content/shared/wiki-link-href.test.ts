import { describe, expect, it } from "vitest";

import { legacyBlocksFieldIdentity } from "./blocks-field-identity";
import { buildDocumentExport } from "./document-export";
import { pendingWikiLinksAsWikiText } from "./wiki-link-href";

describe("pending wiki links on export", () => {
  it("WL-8: writes a pending link back as the wiki link it came from", () => {
    expect(
      pendingWikiLinksAsWikiText(
        [
          "See [Missing note](/wiki/Missing%20note), [again](/wiki/Missing%20note#Plan)",
          "and [Plan \\> Goals](/wiki/Plan#Goals), next to [a page](/page/abc).",
          "",
          "Code `[x](/wiki/x)` stays.",
          "",
          "```",
          "[x](/wiki/x)",
          "```",
          "",
          "| Link | Note |",
          "| --- | --- |",
          "| [the plan](/wiki/Plan) | **[bold](/wiki/Bold)** |",
          "",
          "[**Marked**](/wiki/Marked), [*~~gone~~*](/wiki/Gone)",
          "and [**half** done](/wiki/Half)",
          "[a\\`b](/wiki/Absent)[ and ](/wiki/Absent)",
        ].join("\n"),
      ),
    ).toBe(
      [
        "See [[Missing note]], [[Missing note#Plan|again]]",
        "and [[Plan#Goals]], next to [a page](/page/abc).",
        "",
        "Code `[x](/wiki/x)` stays.",
        "",
        "```",
        "[x](/wiki/x)",
        "```",
        "",
        "| Link | Note |",
        "| --- | --- |",
        "| [[Plan\\|the plan]] | **[[Bold\\|bold]]** |",
        "",
        "**[[Marked]]**, *~~[[Gone|gone]]~~*",
        "and [**half** done](/wiki/Half)",
        "[a\\`b](/wiki/Absent)[ and ](/wiki/Absent)",
      ].join("\n"),
    );
  });

  it("converts the Markdown export's text, with or without a field manifest", () => {
    const content = "See [Missing note](/wiki/Missing%20note).";
    expect(
      buildDocumentExport({
        id: "doc",
        title: "Page",
        content,
        format: "markdown",
      }).content,
    ).toContain("See [[Missing note]].");

    const blocksFields = [
      {
        databaseId: "database-1",
        propertyId: "content",
        name: "Content",
        position: 0,
        primary: true,
        markdown: content,
        identity: legacyBlocksFieldIdentity({
          documentId: "doc",
          propertyId: "content",
          markdown: content,
        }),
      },
    ];
    const exported = buildDocumentExport({
      id: "doc",
      title: "Page",
      content,
      format: "markdown",
      blocksFields,
    });
    expect(exported.content).toContain("# Page\n\nSee [[Missing note]].");
    expect(exported.content).toContain(
      '"markdown":"See [Missing note](/wiki/Missing%20note)."',
    );
    expect(exported.blocksFields).toEqual(blocksFields);

    expect(
      buildDocumentExport({ id: "doc", title: "Page", content, format: "html" })
        .content,
    ).not.toContain("[[Missing note]]");
  });
});
