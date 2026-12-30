import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkParse from "remark-parse";
import remarkStringify from "remark-stringify";
import { unified } from "unified";
import { describe, expect, it } from "vitest";

import { spliceMarkdownFile, splitMarkdownFile } from "./index.js";

const BOM = String.fromCharCode(0xfeff);

function stringify(markdown: string): string {
  return String(
    unified()
      .use(remarkParse)
      .use(remarkGfm)
      .use(remarkMath)
      .use(remarkStringify)
      .processSync(markdown),
  );
}

function write(original: string, body: string, mdx = false): string {
  const result = spliceMarkdownFile(original, { body }, { mdx });
  if (!result.ok) throw new Error(`${result.reason}: ${result.message}`);
  return result.text;
}

function bodyOf(text: string): string {
  return splitMarkdownFile(text).body;
}

function changedLines(before: string, after: string) {
  const a = before.split(/\r\n|\r|\n/);
  const b = after.split(/\r\n|\r|\n/);
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  while (
    end < a.length - start &&
    end < b.length - start &&
    a[a.length - 1 - end] === b[b.length - 1 - end]
  ) {
    end++;
  }
  return {
    removed: a.slice(start, a.length - end),
    added: b.slice(start, b.length - end),
  };
}

function replaceWord(text: string, word: string, replacement: string): string {
  const index = text.indexOf(word);
  if (index < 0) throw new Error(`"${word}" is not in the text`);
  return text.slice(0, index) + replacement + text.slice(index + word.length);
}

function lineWith(text: string, word: string): string {
  const line = text
    .split(/\r\n|\r|\n/)
    .find((candidate) => candidate.includes(word));
  if (line === undefined) throw new Error(`"${word}" is not in the text`);
  return line;
}

interface Fixture {
  name: string;
  text: string;
  word: string;
  mdx?: boolean;
}

const FIXTURES: Fixture[] = [
  {
    name: "CRLF line endings",
    text: "# Title\r\n\r\nFirst paragraph with a Waffle in it\r\nwrapped onto a second line.\r\n\r\n- item one\r\n- item two\r\n",
    word: "Waffle",
  },
  {
    name: "a byte order mark",
    text: `${BOM}Intro paragraph.\n\nSecond Waffle paragraph.\n`,
    word: "Waffle",
  },
  {
    name: "no trailing newline",
    text: "Line one.\n\nLast Waffle paragraph",
    word: "Waffle",
  },
  {
    name: "hard breaks from trailing spaces and backslashes",
    text: "Roses are red  \nviolets Waffle blue\\\nsugar is sweet\n",
    word: "Waffle",
  },
  {
    name: "setext headings",
    text: "Main Title\n==========\n\nSub Waffle heading\n------------------\n\nText.\n",
    word: "Waffle",
  },
  {
    name: "reference-style links and definitions",
    text: 'See [the docs][docs] and the Waffle page for more.\n\n[docs]: https://example.com/docs "Docs"\n',
    word: "Waffle",
  },
  {
    name: "footnotes",
    text: "A claim with a Waffle footnote.[^1]\n\n[^1]: The source of the claim.\n",
    word: "Waffle",
  },
  {
    name: "a GFM table",
    text: "| Name | Value |\n| :--- | ----: |\n| alpha | one |\n| Waffle | two |\n",
    word: "Waffle",
  },
  {
    name: "tilde fences and indented code",
    text: "~~~js\nconst a = 1;\n~~~\n\n    indented code\n\nA Waffle paragraph.\n",
    word: "Waffle",
  },
  {
    name: "nested, tight and loose lists",
    text: "- tight one\n- tight two\n  - nested Waffle\n  - nested two\n\n1. loose one\n\n2. loose two\n",
    word: "Waffle",
  },
  {
    name: "HTML blocks",
    text: '<div class="note">\n  <p>Raw</p>\n</div>\n\nA Waffle paragraph.\n\n<!-- a comment -->\n',
    word: "Waffle",
  },
  {
    name: "MDX imports and JSX",
    text: 'import { Callout } from "./callout";\nexport const meta = { a: 1 };\n\n# Heading\n\n<Callout type="info">\n\nInside the Waffle callout.\n\n</Callout>\n\nAfter the component.\n',
    word: "Waffle",
    mdx: true,
  },
  {
    name: "frontmatter with comments and mixed quoting",
    text: "---\n# shown in the header\ntitle: \"Hello\" # the page title\nslug: 'hi'\n---\n\nBody with a Waffle.\n",
    word: "Waffle",
  },
  {
    name: "empty frontmatter",
    text: "---\n---\n\nBody Waffle text.\n",
    word: "Waffle",
  },
  {
    name: "a blockquote",
    text: "> Quoted Waffle line one\n> continues here.\n>\n> Second quoted paragraph.\n",
    word: "Waffle",
  },
  {
    name: "math",
    text: "Inline $x^2$ math and a Waffle.\n\n$$\nE = mc^2\n$$\n",
    word: "Waffle",
  },
  {
    name: "a task list",
    text: "- [ ] open Waffle task\n- [x] done task\n",
    word: "Waffle",
  },
  {
    name: "underscore emphasis, plus bullets and star rules",
    text: "Some _emphasis_ and __strong__ plus a Waffle here.\n\n+ plus bullet\n+ second\n\n***\n",
    word: "Waffle",
  },
  {
    name: "template shortcodes",
    text: '{{< figure src="a.png" >}}\n\nA Waffle paragraph.\n',
    word: "Waffle",
  },
  {
    name: "a wrapped list item",
    text: "- A list item that wraps\n  onto a second line with Waffle\n  and a third.\n",
    word: "Waffle",
  },
  {
    name: "entities and escapes",
    text: "Fish &amp; chips, 5 \\* 3, and a Waffle.\n",
    word: "Waffle",
  },
];

describe.each(FIXTURES)("a file with $name", ({ text, word, mdx = false }) => {
  const body = bodyOf(text);
  const line = lineWith(text, word);
  const expected = {
    removed: [line],
    added: [line.replace(word, "Quokka")],
  };

  it("keeps every byte when the body is unchanged", () => {
    expect(write(text, body, mdx)).toBe(text);
  });

  it("keeps every byte when the body comes back reformatted", () => {
    expect(write(text, stringify(body), mdx)).toBe(text);
  });

  it("changes one line when one word changes", () => {
    const result = write(text, replaceWord(body, word, "Quokka"), mdx);
    expect(changedLines(text, result)).toEqual(expected);
  });

  it("changes one line when one word changes in reformatted Markdown", () => {
    const result = write(
      text,
      stringify(replaceWord(body, word, "Quokka")),
      mdx,
    );
    expect(changedLines(text, result)).toEqual(expected);
  });
});

describe("block changes", () => {
  it("adds a paragraph as new lines only", () => {
    expect(write("One.\n\nTwo.\n", "One.\n\nNew paragraph.\n\nTwo.\n")).toBe(
      "One.\n\nNew paragraph.\n\nTwo.\n",
    );
  });

  it("removes a paragraph with its blank line", () => {
    expect(write("One.\n\nTwo.\n\nThree.\n", "One.\n\nThree.\n")).toBe(
      "One.\n\nThree.\n",
    );
  });

  it("adds a list item with the file's own bullet", () => {
    expect(write("- a\n- b\n", "* a\n* b\n* c\n")).toBe("- a\n- b\n- c\n");
  });

  it("reads Content-style formatting of the same document as no change", () => {
    const original =
      "Title\n=====\n\nSome _emphasis_ and a [link][ref].\n\n+ one\n+ two\n\n[ref]: https://example.com\n";
    const next =
      "# Title\n\nSome *emphasis* and a [link](https://example.com).\n\n- one\n- two\n";
    expect(write(original, next)).toBe(original);
  });

  it("changes one line of a fenced code block", () => {
    expect(
      write(
        "```js\nconst a = 1;\nconst b = 2;\n```\n",
        "```js\nconst a = 1;\nconst b = 3;\n```\n",
      ),
    ).toBe("```js\nconst a = 1;\nconst b = 3;\n```\n");
  });

  it("ticks a task box in place", () => {
    expect(
      write(
        "- [ ] write tests\n- [ ] ship\n",
        "* [x] write tests\n* [ ] ship\n",
      ),
    ).toBe("- [x] write tests\n- [ ] ship\n");
  });

  it("adds and removes table rows one line at a time", () => {
    const table = "| A | B |\n| - | - |\n| 1 | 2 |\n| 3 | 4 |\n";
    expect(
      write(table, "| A | B |\n| - | - |\n| 1 | 2 |\n| 5 | 6 |\n| 3 | 4 |\n"),
    ).toBe("| A | B |\n| - | - |\n| 1 | 2 |\n| 5 | 6 |\n| 3 | 4 |\n");
    expect(write(table, "| A | B |\n| - | - |\n| 3 | 4 |\n")).toBe(
      "| A | B |\n| - | - |\n| 3 | 4 |\n",
    );
  });

  it("writes added lines with the file's CRLF line endings", () => {
    expect(write("One.\r\n\r\nTwo.\r\n", "One.\n\nNew.\n\nTwo.\n")).toBe(
      "One.\r\n\r\nNew.\r\n\r\nTwo.\r\n",
    );
  });

  it("indents an added paragraph inside a blockquote list item", () => {
    expect(write("> - one\n> - two\n", "> - one\n>\n>   more\n> - two\n")).toBe(
      "> - one\n>\n>   more\n> - two\n",
    );
  });

  it("deletes a word at the end of a wrapped line without joining lines", () => {
    expect(write("alpha beta\ngamma delta\n", "alpha\ngamma delta\n")).toBe(
      "alpha\ngamma delta\n",
    );
  });

  it("keeps two spaces typed in a row, and the file's own line wrapping", () => {
    // A word deleted from between two spaces leaves both.
    expect(write("alpha beta gamma\ndelta\n", "alpha  gamma delta\n")).toBe(
      "alpha  gamma\ndelta\n",
    );
    expect(write("alpha beta\ngamma\n", "alpha  beta gamma\n")).toBe(
      "alpha  beta\ngamma\n",
    );
    expect(
      write(
        "Run on [Nitro](https://nitro.build).\n",
        "Run on  it [Nitro](https://nitro.build).\n",
      ),
    ).toBe("Run on  it [Nitro](https://nitro.build).\n");
    expect(write("alpha  beta\n", "alpha beta\n")).toBe("alpha beta\n");
  });

  it("writes added words on the file's line, whatever the new text wraps at", () => {
    expect(write("> one two\r\n", "> one fresh\n> words two\n")).toBe(
      "> one fresh words two\r\n",
    );
    expect(write("alpha  `code` omega\r\n", "alpha\n`code` omega\n")).toBe(
      "alpha `code` omega\r\n",
    );
  });

  it("keeps a block where the new text writes it the same way, when two read alike", () => {
    expect(
      write("# Old\n\nNew\n===\n\nEnd.\n", "# New\n\nNew\n===\n\nChanged.\n"),
    ).toBe("# New\n\nNew\n===\n\nChanged.\n");
    expect(
      write(
        "# Old\r\n\r\nNew\r\n===\r\n\r\nEnd.\r\n",
        "# New\n\nNew\n===\n\nChanged.\n",
      ),
    ).toBe("# New\r\n\r\nNew\r\n===\r\n\r\nChanged.\r\n");
  });

  it("reads a long run of spaces in one pass", () => {
    // A read that rescans the run from each space takes over ten seconds
    // here, so it fails at the test timeout.
    const spaces = " ".repeat(200_000);
    expect(write(`a${spaces}b\n`, `a${spaces}c\n`)).toBe(`a${spaces}c\n`);
  });

  it("writes a body into a file that only has frontmatter", () => {
    const only = "---\ntitle: Only\n---\n";
    expect(write(only, "")).toBe(only);
    expect(write(only, stringify(""))).toBe(only);
    expect(write(only, "Hello.")).toBe("---\ntitle: Only\n---\n\nHello.\n");
  });

  it("reports which lines of the original changed", () => {
    const result = spliceMarkdownFile("One.\n\nTwo words.\n", {
      body: "One.\n\nTwo changed words.\n",
    });
    expect(result).toMatchObject({
      ok: true,
      changed: true,
      text: "One.\n\nTwo changed words.\n",
      edits: [{ startLine: 3, endLine: 3 }],
    });
  });
});

describe("syntax the editor can't change", () => {
  it("refuses a change to an HTML block", () => {
    expect(
      spliceMarkdownFile("Text.\n\n<div>\nhi\n</div>\n", {
        body: "Text.\n\n<div>\nbye\n</div>\n",
      }),
    ).toMatchObject({ ok: false, reason: "locked-syntax-changed", line: 3 });
  });

  it("refuses removing a math block", () => {
    expect(
      spliceMarkdownFile("$$\nx\n$$\n\nText.\n", { body: "Text.\n" }),
    ).toMatchObject({ ok: false, reason: "locked-syntax-changed", line: 1 });
  });

  it("refuses turning inline HTML into Markdown", () => {
    expect(
      spliceMarkdownFile("A <b>bold</b> word.\n", {
        body: "A **bold** word.\n",
      }),
    ).toMatchObject({ ok: false, reason: "locked-syntax-changed" });
  });

  it("refuses a changed MDX import", () => {
    expect(
      spliceMarkdownFile(
        'import A from "./a";\n\nText.\n',
        { body: 'import B from "./b";\n\nText.\n' },
        { mdx: true },
      ),
    ).toMatchObject({ ok: false, reason: "locked-syntax-changed", line: 1 });
  });

  it("keeps every locked block byte for byte after an edit elsewhere", () => {
    const original =
      'import X from "./x";\n\n<Aside kind="tip">\n  keep me\n</Aside>\n\n$$\na^2\n$$\n\n{{< shortcode >}}\n\nEdit this line.\n';
    const result = write(
      original,
      replaceWord(bodyOf(original), "Edit", "Change"),
      true,
    );
    expect(result).toBe(original.replace("Edit this", "Change this"));
  });
});
