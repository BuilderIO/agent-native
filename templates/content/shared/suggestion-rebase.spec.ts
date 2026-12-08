import { describe, expect, it } from "vitest";

import { canonicalizeNfm } from "./nfm";
import {
  placeInCanonicalForm,
  resolveMarkdownSuggestionRange,
  resolveOutsideChange,
} from "./suggestion-rebase";

function change(before: string, from: number, to: number, inserted: string) {
  return {
    before: { markdown: before, changedText: before.slice(from, to) },
    after: {
      markdown: before.slice(0, from) + inserted + before.slice(to),
      changedText: inserted,
    },
    anchor: {
      from,
      to,
      prefix: before.slice(Math.max(0, from - 32), from),
      suffix: before.slice(to, to + 32),
    },
  };
}

describe("resolveMarkdownSuggestionRange", () => {
  it.each([
    { current: "Notice. Alpha\nBeta\nTail", expected: { from: 14, to: 18 } },
    { current: "Alpha\nBeta\nTail Peer.", expected: { from: 6, to: 10 } },
    { current: "Notice. Alpha\nBeta\nTail Peer.", expected: null },
    { current: "Alpha\nOther\nTail Beta", expected: null },
    { current: "Alpha\nBeta\nBeta\nTail", expected: null },
  ])(
    "maps only strictly outside changes: $current",
    ({ current, expected }) => {
      expect(
        resolveOutsideChange("Alpha\nBeta\nTail", current, { from: 6, to: 10 }),
      ).toEqual(expected);
    },
  );

  const before =
    "Alpha Beta Gamma. Added words.\nThe team will publish on Monday.";
  const end = before.indexOf("\n");

  it.each([
    [52, 59, "review", 59, 66],
    [44, 44, "Review note.\u00a0", 51, 51],
  ])(
    "retains saved middle-paragraph proposal %s after surrounding acceptance",
    (from, to, inserted, expectedFrom, expectedTo) => {
      const saved =
        "This reads better compared to the original.\nEditors publish carefully.\nFinal sentence.";
      const canonical =
        "This reads more clearly than the original.\u00a0Indeed.\nEditors publish carefully.\nAlso:\u00a0Final sentence.\u00a0Added words\u00a0revised\u00a0finally.";
      expect(
        resolveMarkdownSuggestionRange(
          canonical,
          change(saved, Number(from), Number(to), String(inserted)),
        ),
      ).toEqual({ from: expectedFrom, to: expectedTo });
    },
  );

  it.each([false, true])(
    "composes both exact saved pending decisions sequentially, reverse=%s",
    (reverse) => {
      const saved =
        "This reads better compared to the original.\nEditors publish carefully.\nFinal sentence.";
      let current =
        "This reads more clearly than the original.\u00a0Indeed.\nEditors publish carefully.\nAlso:\u00a0Final sentence.\u00a0Added words\u00a0revised\u00a0finally.";
      const operations = [
        change(saved, 52, 59, "review"),
        change(saved, 44, 44, "Review note.\u00a0"),
      ];
      for (const operation of reverse ? operations.reverse() : operations) {
        const range = resolveMarkdownSuggestionRange(current, operation);
        expect(range).not.toBeNull();
        expect(current.slice(range!.from, range!.to)).toBe(
          operation.before.changedText,
        );
        current =
          current.slice(0, range!.from) +
          operation.after.changedText +
          current.slice(range!.to);
      }
      expect(current).toBe(
        "This reads more clearly than the original.\u00a0Indeed.\nReview note.\u00a0Editors review carefully.\nAlso:\u00a0Final sentence.\u00a0Added words\u00a0revised\u00a0finally.",
      );
    },
  );

  it.each([
    "First\nEditors publish cautiously.\nLast",
    "First\nOther Editors publish carefully.\nLast",
    "First\nEditors publish carefully.\nEditors publish carefully.\nLast",
    "First\n> Editors publish carefully.\nLast",
    "First\n```\nEditors publish carefully.\n```\nLast",
  ])(
    "refuses changed, competing, duplicate, or nested paragraphs: %s",
    (current) => {
      const saved = "Opening\nEditors publish carefully.\nEnding";
      expect(
        resolveMarkdownSuggestionRange(
          current,
          change(saved, 8, 8, "Review note. "),
        ),
      ).toBeNull();
    },
  );

  it("refuses a paragraph duplicated in the source and a cross-block target", () => {
    const saved =
      "Opening\nEditors publish carefully.\nEditors publish carefully.\nEnding";
    expect(
      resolveMarkdownSuggestionRange(
        "First\nEditors publish carefully.\nLast",
        change(saved, 8, 8, "Review note. "),
      ),
    ).toBeNull();
    const single = "Opening\nEditors publish carefully.\nEnding";
    expect(
      resolveMarkdownSuggestionRange(
        "First\nEditors publish carefully.\nLast",
        change(single, 7, 15, "Other"),
      ),
    ).toBeNull();
  });

  it("locates an insertion after a neighboring replacement is accepted", () => {
    expect(
      resolveMarkdownSuggestionRange(
        before.replace("Alpha", "First"),
        change(before, end, end, " Next."),
      ),
    ).toEqual({ from: end, to: end });
  });

  it.each([
    [
      "Start\nEditors publish carefully.\nTail",
      "Changed\nTail\nReview note. Editors publish carefully.",
    ],
    [
      "Start\nEditors publish carefully.\nTail",
      "Changed\nTail\nEditors publish carefully.",
    ],
    [
      "Start\nEditors publish carefully.\nTail",
      "Changed\nReview note. Editors publish carefully.\nAlso Editors publish carefully.",
    ],
    [
      "Start\nEditors publish carefully.\nOther Editors publish carefully.",
      "Changed\nReview note. Editors publish carefully.\nFinish",
    ],
    [
      "Start\nEditors publish carefully.\nTail",
      "Changed\nReview note. Editors publish carefully.\nExtra\nFinish",
    ],
  ])(
    "rejects reordered, competing, or count-changed paragraph correspondence",
    (saved, current) => {
      const from = saved.indexOf("publish");
      expect(
        resolveMarkdownSuggestionRange(
          current,
          change(saved, from, from + 7, "review"),
        ),
      ).toBeNull();
    },
  );

  it.each(["Note. ", "A much longer review note. "])(
    "composes unequal prefix shifts using mutually unique paragraph correspondence: %s",
    (prefix) => {
      const saved = "Start\nEditors publish carefully.\nTail";
      const current = `Changed opening\n${prefix}Editors publish carefully.\nFinish`;
      const from = saved.indexOf("publish");
      expect(
        resolveMarkdownSuggestionRange(
          current,
          change(saved, from, from + 7, "review"),
        ),
      ).toEqual({
        from: current.indexOf("publish"),
        to: current.indexOf("publish") + 7,
      });
    },
  );

  it("does not compose competing paragraph-start insertions or an altered target", () => {
    const saved = "Start\nEditors publish carefully.\nTail";
    expect(
      resolveMarkdownSuggestionRange(
        "Changed\nOther Editors publish carefully.\nFinish",
        change(saved, 6, 6, "Review note. "),
      ),
    ).toBeNull();
    const from = saved.indexOf("publish");
    expect(
      resolveMarkdownSuggestionRange(
        "Changed\nEditors announce carefully.\nFinish",
        change(saved, from, from + 7, "review"),
      ),
    ).toBeNull();
  });

  it("locates a replacement after a neighboring insertion is accepted", () => {
    expect(
      resolveMarkdownSuggestionRange(
        before.replace("words.", "words. Next."),
        change(before, 0, 5, "First"),
      ),
    ).toEqual({ from: 0, to: 5 });
  });

  it("returns canonical offsets after a shorter accepted replacement", () => {
    expect(
      resolveMarkdownSuggestionRange(
        before.replace("Alpha", "A"),
        change(before, end, end, " Next."),
      ),
    ).toEqual({ from: end - 4, to: end - 4 });
  });

  it("uses snapshot offsets for unchanged canonical text", () => {
    expect(
      resolveMarkdownSuggestionRange(before, change(before, 0, 5, "First")),
    ).toEqual({ from: 0, to: 5 });
  });

  it.each([
    [
      "# Heading\n\nFirst paragraph.\n\n- List item\n- Other item",
      "First paragraph",
      "# Heading\nFirst paragraph.\n- List item\n- Other item",
    ],
    [
      "## Heading\r\n\r\nSentence with CRLF.\r\n\r\nLast.",
      "Sentence with CRLF",
      "## Heading\nSentence with CRLF.\nLast.",
    ],
  ])(
    "maps a target through independent surrounding canonicalization: %s",
    (saved, target, canonical) => {
      const from = saved.indexOf(target);
      const expectedFrom = canonical.indexOf(target);
      expect(
        resolveMarkdownSuggestionRange(
          canonical,
          change(saved, from, from + target.length, "Replacement"),
        ),
      ).toEqual({
        from: expectedFrom,
        to: expectedFrom + target.length,
      });
    },
  );

  it("does not treat canonicalization as permission to attach changed text", () => {
    const saved = "# Heading\n\nFirst paragraph.\n\n- List item";
    const from = saved.indexOf("First paragraph");
    expect(
      resolveMarkdownSuggestionRange(
        "# Heading\nDifferent paragraph.\n- List item",
        change(saved, from, from + "First paragraph".length, "Replacement"),
      ),
    ).toBeNull();
  });

  it("does not map a target whose bytes changed during canonicalization", () => {
    const saved = "First paragraph.\n\nSecond paragraph.";
    const from = saved.indexOf("\n\n");
    expect(
      resolveMarkdownSuggestionRange(
        "First paragraph.\nSecond paragraph.",
        change(saved, from, from + 2, "\nReplacement\n"),
      ),
    ).toBeNull();
  });

  it("does not map one selected newline from a collapsed blank-line run", () => {
    const saved = "First paragraph.\n\nSecond paragraph.";
    const from = saved.indexOf("\n\n");
    expect(
      resolveMarkdownSuggestionRange(
        "First paragraph.\nSecond paragraph.",
        change(saved, from, from + 1, "Replacement"),
      ),
    ).toBeNull();
  });

  it("does not relocate a canonicalized paragraph target into a code fence", () => {
    const saved = "Paragraph a < b.\n\n```\na < b\n```";
    const target = "a < b";
    const canonical = canonicalizeNfm(saved);
    const from = saved.indexOf(target);
    expect(canonical.indexOf(target)).toBe(canonical.lastIndexOf(target));
    expect(
      resolveMarkdownSuggestionRange(
        canonical,
        change(saved, from, from + target.length, "a > b"),
      ),
    ).toBeNull();
  });

  it("maps a target spanning Markdown block syntax without changing structure", () => {
    const saved = "# Heading\n\n> Original quote\n\nTail";
    const target = "> Original quote";
    const canonical = "# Heading\n> Original quote\nTail";
    const from = saved.indexOf(target);
    expect(
      resolveMarkdownSuggestionRange(
        canonical,
        change(saved, from, from + target.length, "> Revised quote"),
      ),
    ).toEqual({
      from: canonical.indexOf(target),
      to: canonical.indexOf(target) + target.length,
    });
  });

  it.each([
    ["First.\n\nSecond.\n\nThird.", 14, 13],
    ["Same.\n\nSame.\n\nSame.", 11, 10],
  ])(
    "maps an unchanged interior insertion through paragraph canonicalization: %s",
    (saved, from, expected) => {
      expect(
        resolveMarkdownSuggestionRange(
          canonicalizeNfm(saved),
          change(saved, from, from, " accepted"),
        ),
      ).toEqual({ from: expected, to: expected });
    },
  );

  it("refuses each ambiguous collapsed separator between several paragraphs", () => {
    const saved = "First.\n\nSecond.\n\nThird.\n\nFourth.\n\nFifth.";
    for (const match of saved.matchAll(/\n\n/g)) {
      const from = match.index! + 1;
      expect(
        resolveMarkdownSuggestionRange(
          canonicalizeNfm(saved),
          change(saved, from, from, "Inserted."),
        ),
      ).toBeNull();
    }
  });

  it("does not use canonicalization to relocate an insertion into extra repeated context", () => {
    const saved = "Same.\n\nSame.\n\nSame.";
    expect(
      resolveMarkdownSuggestionRange(
        "Same.\nSame.\nSame.\nSame.",
        change(saved, 11, 11, " accepted"),
      ),
    ).toBeNull();
  });

  it.each([
    ["First paragraph.\n\nSecond paragraph.", 16, 16],
    ["First paragraph.\n\nSecond paragraph.", 18, 17],
  ])(
    "maps an insertion beside canonicalized whitespace: offset=%s",
    (saved, from, expected) => {
      expect(
        resolveMarkdownSuggestionRange(
          "First paragraph.\nSecond paragraph.",
          change(saved, from, from, "Inserted text."),
        ),
      ).toEqual({ from: expected, to: expected });
    },
  );

  it("does not guess an insertion boundary inside canonicalized whitespace", () => {
    const saved = "First paragraph.\n\nSecond paragraph.";
    const from = saved.indexOf("\n\n") + 1;
    expect(
      resolveMarkdownSuggestionRange(
        "First paragraph.\nSecond paragraph.",
        change(saved, from, from, "Inserted text."),
      ),
    ).toBeNull();
  });

  describe("a removed line break inside a code block", () => {
    const saved =
      'Intro.\n\n```js\nconst name = "team";\nconst greeting = "hi";\n```\n\nOutro.';
    const canonical = canonicalizeNfm(saved);
    const lineBreak = (text: string) => text.indexOf('"team";\n') + 7;

    it("maps through paragraph canonicalization on both sides of the block", () => {
      const from = lineBreak(saved);
      expect(
        resolveMarkdownSuggestionRange(
          canonical,
          change(saved, from, from + 1, ""),
        ),
      ).toEqual({ from: lineBreak(canonical), to: lineBreak(canonical) + 1 });
    });

    it.each([
      ["before", saved.indexOf("\n\n```") + 1],
      ["after", saved.indexOf("```\n\n") + 3],
    ])(
      "does not guess a line break in the collapsed blank line %s it",
      (_label, from) => {
        expect(
          resolveMarkdownSuggestionRange(
            canonical,
            change(saved, from, from + 1, ""),
          ),
        ).toBeNull();
      },
    );
  });

  describe("placing a whitespace-only target in the canonical form", () => {
    it("places a line break inside a code block's text", () => {
      const saved = "Intro.\n\n```js\nx;\ny;\n```\n\nOutro.";
      const canonical = canonicalizeNfm(saved);
      const from = saved.indexOf(";\ny") + 1;
      const expected = canonical.indexOf(";\ny") + 1;
      expect(
        placeInCanonicalForm(saved, canonical, { from, to: from + 1 }, ""),
      ).toEqual({ from: expected, to: expected + 1 });
      expect(
        placeInCanonicalForm(saved, canonical, { from, to: from + 1 }),
      ).toBeNull();
    });

    it.each([
      [
        "after a callout's opening tag, before a blank line",
        'Intro.\n<callout icon="i">\n\t\n\tBody text\n\t- Child\n</callout>\nOutro.',
        ">\n",
      ],
      [
        "after a callout's opening tag",
        'Intro.\n\n<callout icon="i">\n\tLine in callout\n\t- A list item\n</callout>\n\nOutro.',
        ">\n",
      ],
      [
        "before a closing code fence",
        "Intro.\n\n```js\nx\n```\n\nOutro.",
        "x\n",
      ],
    ])("does not place a line break in markup %s", (_label, saved, before) => {
      const from = saved.indexOf(before) + 1;
      expect(
        placeInCanonicalForm(
          saved,
          canonicalizeNfm(saved),
          { from, to: from + 1 },
          "",
        ),
      ).toBeNull();
    });

    it.each([
      [
        "joins code lines into a closing fence",
        "Intro.\n\n```js\n`\n``\nkeep me\n```\n\nOutro.",
        "`\n``",
      ],
      [
        "turns a paragraph's text into a line break",
        "abc < br> def\n\nTail.",
        "< br",
      ],
      [
        "turns a table cell's text into a line break",
        "Intro.\n\n|a|b|\n|---|---|\n|< br>|y|\n\nOutro.",
        "< br",
      ],
    ])(
      "does not place a removal that reads differently once canonical: it %s",
      (_label, saved, before) => {
        const from = saved.indexOf(before) + 1;
        expect(
          resolveMarkdownSuggestionRange(
            canonicalizeNfm(saved),
            change(saved, from, from + 1, ""),
          ),
        ).toBeNull();
      },
    );
  });

  it.each([
    ["\nFirst paragraph.", 0, "First paragraph."],
    ["First paragraph.\n", "First paragraph.\n".length, "First paragraph."],
  ])(
    "does not map a document-edge insertion across stripped whitespace: %s",
    (saved, from, canonical) => {
      expect(
        resolveMarkdownSuggestionRange(
          canonical,
          change(saved, from, from, "Inserted block.\n"),
        ),
      ).toBeNull();
    },
  );

  describe("on a page an agent wrote that someone has since edited", () => {
    const saved = [
      "Intro paragraph.",
      "",
      "| Name | Value |",
      "| --- | --- |",
      "| alpha cell | beta cell |",
      "",
      '<callout icon="💡">',
      "\tCallout note for readers.",
      "</callout>",
      "",
      "<details>",
      "<summary>Toggle title</summary>",
      "\tHidden toggle text.",
      "</details>",
      "",
      "<columns>",
      "\t<column>",
      "\t\tLeft column words.",
      "\t</column>",
      "\t<column>",
      "\t\tRight column words.",
      "\t</column>",
      "</columns>",
    ].join("\n");
    const opened = canonicalizeNfm(saved).replace(
      "<details>",
      "<details open>",
    );

    it.each(["alpha", "note", "Hidden", "Left"])(
      "maps a replacement of %s through the saved canonical form",
      (target) => {
        const from = saved.indexOf(target);
        expect(opened).not.toBe(canonicalizeNfm(saved));
        expect(
          resolveMarkdownSuggestionRange(
            opened,
            change(saved, from, from + target.length, "Revised"),
          ),
        ).toEqual({
          from: opened.indexOf(target),
          to: opened.indexOf(target) + target.length,
        });
      },
    );

    it.each([
      ["the start of a cell", "beta cell", 0],
      ["the end of a callout", " for readers.", " for readers.".length],
    ])(
      "maps an insertion at %s through the saved canonical form",
      (_, text, offset) => {
        const from = saved.indexOf(text) + offset;
        expect(
          resolveMarkdownSuggestionRange(
            opened,
            change(saved, from, from, "Inserted"),
          ),
        ).toEqual({
          from: opened.indexOf(text) + offset,
          to: opened.indexOf(text) + offset,
        });
      },
    );

    it("maps an insertion into an empty cell through the saved canonical form", () => {
      const page = ["| Name | Value |", "| --- | --- |", "| alpha |  |"].join(
        "\n",
      );
      const from = page.indexOf("|  |") + 1;
      const current = canonicalizeNfm(page).replace("alpha", "omega");
      const cell = current.indexOf("<td></td>") + "<td>".length;
      expect(
        resolveMarkdownSuggestionRange(
          current,
          change(page, from, from, "Filled"),
        ),
      ).toEqual({ from: cell, to: cell });
    });

    it("maps a target between two later edits by its unchanged surroundings", () => {
      const from = saved.indexOf("note");
      const edited = opened
        .replace("Intro paragraph.", "Intro text.")
        .replace("Right column", "Right side");
      expect(
        resolveMarkdownSuggestionRange(
          edited,
          change(saved, from, from + "note".length, "tip"),
        ),
      ).toEqual({
        from: edited.indexOf("note"),
        to: edited.indexOf("note") + "note".length,
      });
    });

    it("maps an edit between the other parts of its proposal", () => {
      const page = [
        "| Name | Value |",
        "| --- | --- |",
        "| alpha cell | beta cell |",
        "| gamma cell | delta cell |",
      ].join("\n");
      const from = page.indexOf("beta");
      const pasted = change(page, from, from, "pasted ");
      const operation = {
        ...pasted,
        anchor: {
          ...pasted.anchor,
          siblingRanges: ["alpha", "gamma"].map((word) => ({
            from: page.indexOf(word),
            to: page.indexOf(word) + word.length,
          })),
        },
      };
      const current = canonicalizeNfm(page)
        .replace("alpha", "omega")
        .replace("gamma", "zeta");
      expect(resolveMarkdownSuggestionRange(current, operation)).toEqual({
        from: current.indexOf("beta"),
        to: current.indexOf("beta"),
      });
    });

    it("does not map a target the later edit changed", () => {
      const from = saved.indexOf("note");
      expect(
        resolveMarkdownSuggestionRange(
          opened.replace("note", "remark"),
          change(saved, from, from + "note".length, "tip"),
        ),
      ).toBeNull();
    });
  });

  describe("in a table whose rows read the same around the target", () => {
    const page = [
      "| Owner | Status | Notes | Service |",
      "| --- | --- | --- | --- |",
      "| Owned by Alice in the platform group | TBD | Waiting on the platform team to confirm | billing |",
      "| Owned by Alice in the platform group | TBD | Waiting on the platform team to confirm | search |",
    ].join("\n");
    const current = canonicalizeNfm(page).replace("Waiting", "Blocked");

    it.each([
      ["saved in canonical form", canonicalizeNfm(page)],
      ["an agent wrote", page],
    ])(
      "keeps an edit in its row after a later edit beside it on a page %s",
      (_, saved) => {
        const from = saved.indexOf("TBD");
        expect(
          resolveMarkdownSuggestionRange(
            current,
            change(saved, from, from + "TBD".length, "Done"),
          ),
        ).toEqual({
          from: current.indexOf("TBD"),
          to: current.indexOf("TBD") + "TBD".length,
        });
      },
    );
  });

  it("uses the editor canonicalizer for trailing empty blocks", () => {
    const saved = "Paragraph text.\n\n<empty-block/>";
    const target = "Paragraph text";
    const from = saved.indexOf(target);
    const canonical = canonicalizeNfm(saved);
    expect(canonical).toContain("<empty-block/>");
    expect(
      resolveMarkdownSuggestionRange(
        canonical,
        change(saved, from, from + target.length, "Revised text"),
      ),
    ).toEqual({ from, to: from + target.length });
  });

  it("does not highlight an overlapping canonical replacement", () => {
    expect(
      resolveMarkdownSuggestionRange(
        before.replace("Alpha", "Other"),
        change(before, 0, 5, "First"),
      ),
    ).toBeNull();
  });

  it("refuses repeated contextual matches", () => {
    expect(
      resolveMarkdownSuggestionRange(
        "Alpha old Omega and Alpha old Omega",
        change("Alpha old Omega", 6, 9, "new"),
      ),
    ).toBeNull();
  });

  it("refuses ambiguous sliding deletions", () => {
    for (const from of [1, 3, 5]) {
      expect(
        resolveMarkdownSuggestionRange(
          "xababZ",
          change("xabababZ", from, from + 2, "new"),
        ),
      ).toBeNull();
    }
  });

  it.each([null, {}, { markdown: 12 }, { markdown: "Alpha" }])(
    "returns no range for an invalid payload: %s",
    (payload) => {
      const operation = change(before, 0, 5, "First");
      expect(
        resolveMarkdownSuggestionRange(before, {
          ...operation,
          before: payload,
        }),
      ).toBeNull();
    },
  );

  it("returns no range for an invalid anchor even on an unchanged snapshot", () => {
    const operation = change(before, 0, 5, "First");
    expect(
      resolveMarkdownSuggestionRange(before, { ...operation, anchor: null }),
    ).toBeNull();
    expect(
      resolveMarkdownSuggestionRange(before, {
        ...operation,
        anchor: { ...operation.anchor, from: -1 },
      }),
    ).toBeNull();
  });
});
