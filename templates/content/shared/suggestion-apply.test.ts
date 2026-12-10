import { describe, expect, it } from "vitest";

import { canonicalizeNfm } from "./nfm.js";
import {
  applyMarkdownSuggestionOperation,
  applyMarkdownSuggestionWithSiblings,
  operationOnText,
  rangeOnText,
  rebaseOntoAcceptedSiblings,
  reopenMarkdownSuggestionOperation,
  type AcceptedSiblingRange,
} from "./suggestion-apply.js";
import { markdownSuggestionOperationsForFindReplace } from "./suggestion-diff.js";

// Two agent edits saved from one version of a Page, the second just below the
// first. Each is split into pieces, and most of the first edit's pieces are
// anchored only to the single space between them.
const page = [
  "# Plan",
  "**To confirm:**",
  "- **Vendor:** whether to feature request signing, and in which piece; which plan includes the retry hooks we'd use; whether the vendor's test tool can point at our host; whether the vendor's latency-versus-cost numbers can be cited; and the vendor's technical reviewer.",
  "- **Host:** which regions to test, whether the free tier covers the demo, and who reviews the benchmark.",
  "Thanks.",
].join("\n");

const edits = [
  {
    find: "whether to feature request signing, and in which piece; which plan includes the retry hooks we'd use; whether the vendor's test tool can point at our host; whether the vendor's latency-versus-cost numbers can be cited; and the vendor's technical reviewer.",
    replace:
      "\n\t- **Request signing.** Would the vendor like to show that, and in which article?\n\t- **Retries.** Which vendor plan includes them, so readers know what they need?\n\t- **Testing.** The vendor's docs list two hosts for its test tool. Can it point at our host?\n\t- **Numbers.** The vendor found latency close to cost on some tasks. Can we cite those, and is there a write-up to link?\n\t- **Reviewer.** Who should check the vendor claims and code?",
  },
  {
    find: "which regions to test, whether the free tier covers the demo, and who reviews the benchmark.",
    replace:
      "\n\t- **Regions.** Which three should we test?\n\t- **Free tier.** Does it cover the demo?\n\t- **Benchmark.** Who reviews it?",
  },
] as const;

function split(edit: { find: string; replace: string }, before = page) {
  return markdownSuggestionOperationsForFindReplace({
    before,
    find: edit.find,
    replace: edit.replace,
    start: before.indexOf(edit.find),
  });
}

const vendor = split(edits[0]);
const host = split(edits[1]);

const approved = edits.reduce(
  (text, edit) => text.replace(edit.find, edit.replace),
  page,
);

type Operation = (typeof vendor)[number];

const accepted = (operation: Operation): AcceptedSiblingRange => ({
  from: operation.anchor.from,
  to: operation.anchor.to,
  text: operation.after.changedText,
});

/** A suggestion to rewrite `before` from `from` to `to` as `text`. */
function suggestion(before: string, from: number, to: number, text: string) {
  return {
    kind: "replace_text",
    before: { markdown: before, changedText: before.slice(from, to) },
    after: {
      markdown: `${before.slice(0, from)}${text}${before.slice(to)}`,
      changedText: text,
    },
    anchor: {
      from,
      to,
      prefix: before.slice(Math.max(0, from - 1), from),
      suffix: before.slice(to, to + 1),
    },
  };
}

/** The piece of `pieces` that rewrites `text`. */
function pieceChanging(pieces: Operation[], text: string) {
  const piece = pieces.find(
    (operation) => operation.before.changedText === text,
  );
  if (!piece) throw new Error(`No piece rewrites "${text}"`);
  return piece;
}

type Accepting = {
  /** The Page before the first piece. */
  start?: string;
  /** Pieces of the same edit accepted before these. */
  earlier?: Operation[];
  /** What the Page is saved as after each accept. */
  save?: (body: string) => string;
};

/** Accepts each piece in turn, as the server does, or reports the first that fails. */
function acceptInOrder(
  pieces: Operation[],
  withText = true,
  { start = page, earlier = [], save = (body) => body }: Accepting = {},
) {
  let body = start;
  const done = earlier.map(accepted);
  for (const piece of pieces) {
    const next = applyMarkdownSuggestionWithSiblings(
      body,
      piece,
      withText ? done : done.map(({ from, to }) => ({ from, to })),
    );
    if (next === null) return { body, failed: piece };
    body = save(next);
    done.push(accepted(piece));
  }
  return { body, failed: null };
}

describe("placing a piece of an agent's edit after its siblings", () => {
  it("splits the first edit into pieces anchored to single spaces", () => {
    expect(vendor.length).toBeGreaterThan(5);
    expect(
      vendor.filter(
        (operation) =>
          operation.anchor.prefix === " " && operation.anchor.suffix === " ",
      ).length,
    ).toBeGreaterThan(0);
  });

  it("places every piece when the edit below is accepted first", () => {
    const result = acceptInOrder([...host, ...vendor]);
    expect(result.failed).toBeNull();
    expect(result.body).toBe(approved);
  });

  it("places every piece in page order and in reverse", () => {
    const pieces = [...vendor, ...host];
    expect(acceptInOrder(pieces).body).toBe(approved);
    const reversed = acceptInOrder([...pieces].reverse());
    expect(reversed.failed).toBeNull();
    expect(reversed.body).toBe(approved);
  });

  it("places every piece from the siblings' ranges alone", () => {
    const result = acceptInOrder([...host, ...vendor], false);
    expect(result.failed).toBeNull();
    expect(result.body).toBe(approved);
  });

  it("places every piece after an edit to the Page below them", () => {
    const signed = page.replace("Thanks.", "Thanks, Sam.");
    const result = acceptInOrder([...host, ...vendor], true, { start: signed });
    expect(result.failed).toBeNull();
    expect(result.body).toBe(approved.replace("Thanks.", "Thanks, Sam."));
  });

  it("still refuses a piece whose words someone else changed", () => {
    const pieces = [...host, ...vendor];
    const target = pieceChanging(vendor, "can");
    const earlier = pieces.slice(0, pieces.indexOf(target));
    const before = acceptInOrder(earlier);
    expect(before.failed).toBeNull();
    const edited = before.body.replace(" can point at", " could point at");
    expect(edited).not.toBe(before.body);
    expect(
      applyMarkdownSuggestionWithSiblings(
        edited,
        target,
        earlier.map(accepted),
      ),
    ).toBeNull();
  });

  it("refuses a piece whose context someone repeated elsewhere", () => {
    // Accepting "A" to "C" makes the text around the first "foo" unique. Then
    // someone rewrites that "foo" and changes the second copy's "A" to "C":
    // the context is unique on the Page too, but around the wrong "foo".
    const left = `${"x".repeat(20)} A ${"x".repeat(10)} `;
    const block = `${left}foo ${"y".repeat(40)}`;
    const before = `${block}\n\nMIDDLE\n\n${block}`;
    const from = left.length;
    const operation = {
      kind: "replace_text",
      before: { markdown: before, changedText: "foo" },
      after: {
        markdown: `${before.slice(0, from)}new${before.slice(from + 3)}`,
        changedText: "new",
      },
      anchor: { from, to: from + 3, prefix: " ", suffix: " " },
    };
    const sibling = {
      from: before.indexOf("A"),
      to: before.indexOf("A") + 1,
      text: "C",
    };
    const current = `${block.replace("A", "C").replace("foo", "bar")}\n\nMIDDLE\n\n${block.replace("A", "C")}`;
    expect(
      applyMarkdownSuggestionWithSiblings(current, operation, [sibling]),
    ).toBeNull();
  });

  it("refuses a piece another copy could have slid into", () => {
    // Someone deleted "foo X " and changed "Y" to "Z", then "A" was accepted
    // as "C". The "foo" left on the Page is the second one.
    const piece = suggestion("A foo X foo Y", 2, 5, "new");
    expect(
      applyMarkdownSuggestionWithSiblings("C foo Z", piece, [
        { from: 0, to: 1, text: "C" },
      ]),
    ).toBeNull();
  });

  it("refuses a piece someone typed a copy of beside it", () => {
    // Someone typed "foo " before the "foo" and changed "Y" to "Z", then "A"
    // was accepted as "C". The first "foo" on the Page is the typed one.
    const piece = suggestion("A foo Y", 2, 5, "new");
    expect(
      applyMarkdownSuggestionWithSiblings("C foo foo Z", piece, [
        { from: 0, to: 1, text: "C" },
      ]),
    ).toBeNull();
  });
});

describe("placing a piece after the editor saves the Page in its own form", () => {
  // An agent wrote this Page with blank lines around the list. The editor
  // saves it without them the first time someone edits it, which can happen
  // between one accept and the next.
  const written = [
    "**To confirm:**",
    "",
    "- **Vendor:** whether to feature request signing, and in which piece; which plan includes the retry hooks we'd use; whether the vendor's test tool can point at our host; and the vendor's technical reviewer.",
    "- **Host:** which regions to test, and who reviews the benchmark.",
    "",
    "Thanks.",
  ].join("\n");
  const rewrites = [
    {
      find: "whether to feature request signing, and in which piece; which plan includes the retry hooks we'd use; whether the vendor's test tool can point at our host; and the vendor's technical reviewer.",
      replace:
        "\n\t- **Request signing.** Would the vendor like to show that, and in which article?\n\t- **Retries.** Which vendor plan includes them?\n\t- **Testing.** Can its test tool point at our host?\n\t- **Reviewer.** Who should check the vendor claims?",
    },
    {
      find: "which regions to test, and who reviews the benchmark.",
      replace:
        "\n\t- **Regions.** Which three should we test?\n\t- **Benchmark.** Who reviews it?",
    },
  ];
  const [upper, lower] = rewrites.map((edit) => split(edit, written)) as [
    Operation[],
    Operation[],
  ];
  const result = canonicalizeNfm(
    rewrites.reduce(
      (text, edit) => text.replace(edit.find, edit.replace),
      written,
    ),
  );

  /** The Page as the editor saved it after `earlier` was accepted. */
  function savedAfter(earlier: Operation[]) {
    const accepts = acceptInOrder(earlier, true, { start: written });
    expect(accepts.failed).toBeNull();
    return canonicalizeNfm(accepts.body);
  }

  const piece4 = pieceChanging(upper, ";");
  const beforePiece4 = [...lower, ...upper.slice(0, upper.indexOf(piece4))];

  it("places a piece anchored to a single character", () => {
    const saved = savedAfter(beforePiece4);
    expect(saved).not.toContain("\n\n");
    const accepts = acceptInOrder([piece4], true, {
      start: saved,
      earlier: beforePiece4,
    });
    expect(accepts.failed).toBeNull();
    expect(accepts.body).toContain("in which article?\n\t- which plan");
  });

  it("places every piece wherever the editor saves between accepts", () => {
    for (const pieces of [
      [...upper, ...lower],
      [...lower, ...upper],
    ]) {
      for (let count = 1; count < pieces.length; count += 1) {
        const earlier = pieces.slice(0, count);
        const accepts = acceptInOrder(pieces.slice(count), true, {
          start: savedAfter(earlier),
          earlier,
        });
        expect(accepts.failed).toBeNull();
        expect(canonicalizeNfm(accepts.body)).toBe(result);
      }
    }
  });

  it("places every piece when the editor saves after each accept", () => {
    const pieces = [...lower, ...upper];
    for (const order of [pieces, [...pieces].reverse()]) {
      const accepts = acceptInOrder(order, true, {
        start: written,
        save: canonicalizeNfm,
      });
      expect(accepts.failed).toBeNull();
      expect(accepts.body).toBe(result);
    }
  });

  it("still refuses a piece whose words someone else changed", () => {
    const edited = savedAfter(beforePiece4).replace(
      "in which article;",
      "in which article,",
    );
    expect(
      applyMarkdownSuggestionWithSiblings(
        edited,
        piece4,
        beforePiece4.map(accepted),
      ),
    ).toBeNull();
  });

  it("refuses a piece another copy could have slid into", () => {
    // Someone deleted "foo X " and changed "Y" to "Z", then "A" was accepted
    // as "C", and the editor saved the Page without its blank line.
    const piece = suggestion("A foo X foo Y\n\nEnd", 2, 5, "new");
    expect(
      applyMarkdownSuggestionWithSiblings("C foo Z\nEnd", piece, [
        { from: 0, to: 1, text: "C" },
      ]),
    ).toBeNull();
  });
});

describe("rebaseOntoAcceptedSiblings", () => {
  const target = pieceChanging(vendor, "can");
  const earlier = vendor.slice(0, vendor.indexOf(target));

  it("needs the text every accepted sibling wrote", () => {
    expect(
      rebaseOntoAcceptedSiblings(
        target,
        earlier.map(({ anchor }) => ({ from: anchor.from, to: anchor.to })),
      ),
    ).toBeNull();
  });

  it("refuses a sibling that overlaps the suggestion", () => {
    expect(
      rebaseOntoAcceptedSiblings(target, [
        { from: target.anchor.from, to: target.anchor.to, text: "x" },
      ]),
    ).toBeNull();
  });

  it("refuses two insertions at the same place", () => {
    const at = target.anchor.to + 1;
    expect(
      rebaseOntoAcceptedSiblings(target, [
        { from: at, to: at, text: "a" },
        { from: at, to: at, text: "b" },
      ]),
    ).toBeNull();
  });

  it("rebuilds the before-text as the siblings left it", () => {
    const rebased = rebaseOntoAcceptedSiblings(target, earlier.map(accepted));
    expect(rebased?.text).toBe(
      earlier.reduceRight(
        (text, piece) =>
          `${text.slice(0, piece.anchor.from)}${piece.after.changedText}${text.slice(piece.anchor.to)}`,
        page,
      ),
    );
    expect(rebased && rebased.text.slice(rebased.from, rebased.to)).toBe("can");
  });
});

describe("moving a suggestion onto a later text of the Page", () => {
  const original =
    "The coastal town wakes early as gulls circle overhead and boats leave at dawn.";
  const later = original.replace("coastal", "harbour-side");
  const at = (text: string, word: string) => ({
    from: text.indexOf(word),
    to: text.indexOf(word) + word.length,
  });

  it("moves a range the texts differ only away from", () => {
    expect(rangeOnText(original, later, at(original, "early"))).toEqual(
      at(later, "early"),
    );
    expect(
      rangeOnText(original, later, { ...at(original, "The"), text: "A" }),
    ).toEqual({ ...at(later, "The"), text: "A" });
  });

  it("leaves out a range the later text already changed", () => {
    expect(rangeOnText(original, later, at(original, "coastal"))).toBeNull();
    expect(
      rangeOnText(original, later, at(original, "coastal town")),
    ).toBeNull();
  });

  it("saves the suggestion as if from the later text", () => {
    const { from, to } = at(original, "early");
    const slowly = {
      ...suggestion(original, from, to, "slowly"),
      anchor: {
        ...suggestion(original, from, to, "slowly").anchor,
        siblingRanges: [at(original, "coastal"), at(original, "dawn")],
      },
    };
    const moved = operationOnText(slowly, later);
    expect(moved).toEqual({
      kind: "replace_text",
      before: { markdown: later, changedText: "early" },
      after: {
        markdown: later.replace("early", "slowly"),
        changedText: "slowly",
      },
      anchor: {
        ...at(later, "early"),
        prefix: " ",
        suffix: " ",
        siblingRanges: [at(later, "dawn")],
      },
    });
    expect(moved && applyMarkdownSuggestionWithSiblings(later, moved, [])).toBe(
      later.replace("early", "slowly"),
    );
  });

  it("can't move the suggestion the later text already holds", () => {
    const { from, to } = at(original, "coastal");
    const seaside = suggestion(original, from, to, "harbour-side");
    expect(operationOnText(seaside, later)).toBeNull();
    expect(operationOnText(seaside, original)).toBe(seaside);
  });
});

describe("undoing an accepted suggestion", () => {
  const notes = [
    "# Notes",
    "",
    "The first paragraph sets the scene.",
    "",
    "A closing paragraph sits here.",
  ].join("\n");

  function undoing(operation: Operation) {
    const reopening = reopenMarkdownSuggestionOperation(operation);
    if (!reopening) throw new Error("expected an undo");
    return reopening;
  }

  function acceptedOnNotes(find: string, replace: string) {
    const operation = split({ find, replace }, notes).shift();
    if (!operation) throw new Error("expected an edit");
    const after = applyMarkdownSuggestionOperation(notes, operation);
    if (after === null) throw new Error("expected the edit to place");
    return { operation, reopening: undoing(operation), after };
  }

  it.each([
    ["a replacement", "sets the scene", "opens"],
    ["an insertion", "sets the scene", "sets the whole scene"],
    ["a deletion", "The first paragraph sets", "The first sets"],
  ])("puts back the words %s replaced", (_name, find, replace) => {
    const { reopening, after } = acceptedOnNotes(find, replace);
    expect(applyMarkdownSuggestionOperation(after, reopening)).toBe(notes);
  });

  it("takes back an insertion as a deletion, and a deletion as an insertion", () => {
    const insertion = {
      kind: "insert_text",
      before: { markdown: "ab", changedText: "" },
      after: { markdown: "aXb", changedText: "X" },
      anchor: { from: 1, to: 1, prefix: "a", suffix: "b" },
    };
    expect(reopenMarkdownSuggestionOperation(insertion)).toMatchObject({
      kind: "delete_text",
      before: insertion.after,
      after: insertion.before,
      anchor: { from: 1, to: 2, prefix: "a", suffix: "b" },
    });
    const deletion = {
      kind: "delete_text",
      before: { markdown: "a\n\nX\nb", changedText: "\n\nX" },
      after: { markdown: "a\nb", changedText: "" },
      anchor: { from: 1, to: 4, prefix: "a", suffix: "\nb" },
    };
    expect(reopenMarkdownSuggestionOperation(deletion)?.kind).toBe(
      "add_text_block",
    );
  });

  it("keeps an edit made elsewhere since", () => {
    const { reopening, after } = acceptedOnNotes("sets the scene", "opens");
    expect(
      applyMarkdownSuggestionOperation(
        after.replace("A closing", "A final"),
        reopening,
      ),
    ).toBe(notes.replace("A closing", "A final"));
  });

  it("can't place once its words have been edited", () => {
    const { reopening, after } = acceptedOnNotes("sets the scene", "opens");
    expect(
      applyMarkdownSuggestionOperation(
        after.replace("opens", "begins"),
        reopening,
      ),
    ).toBeNull();
  });

  it("undoes each piece of an agent's edit, last first", () => {
    let text: string | null = approved;
    for (const [index, piece] of [...vendor.entries()].reverse()) {
      const reopening = undoing(piece);
      const before = markdownPayloadOf(reopening);
      const siblings = vendor.slice(0, index).flatMap((piece) => {
        const range = rangeOnText(page, before, accepted(piece));
        return range ? [range] : [];
      });
      text =
        text === null
          ? null
          : applyMarkdownSuggestionWithSiblings(text, reopening, siblings);
    }
    expect(text).toBe(approved.replace(edits[0].replace, edits[0].find));
  });

  it("refuses an operation whose range doesn't match its text", () => {
    const { operation } = acceptedOnNotes("sets the scene", "opens");
    expect(
      reopenMarkdownSuggestionOperation({
        ...operation,
        anchor: { ...operation.anchor, from: operation.anchor.from + 1 },
      }),
    ).toBeNull();
  });
});

function markdownPayloadOf(operation: { before?: unknown }) {
  return (operation.before as { markdown: string }).markdown;
}
