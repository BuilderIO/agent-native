import { describe, expect, it } from "vitest";

import { mergeBody } from "../actions/_github-merge.js";
import {
  createSuggestionDraftSession,
  suggestionDraftOperations,
  suggestionOperationKey,
  type SuggestionPersistenceEntry,
} from "../app/components/editor/suggestions/draft-session.js";
import { carryOwnSuggestions } from "../app/components/editor/suggestions/follow-page.js";
import { rebaseBodyEdit, revertBodyEdit } from "./body-rebase.js";
import { canonicalizeNfm, nfmToDoc, type PMNode } from "./nfm.js";

function itemAt<T>(items: ArrayLike<T>, index: number): T | undefined {
  return index >= 0 && index < items.length ? items[index] : undefined;
}

function makeRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nodePlainText(node: PMNode): string {
  if (typeof node.text === "string") return node.text;
  if (!Array.isArray(node.content)) return "";
  return node.content.map(nodePlainText).join("\n");
}

function findContainerWithAnchor(
  nodes: readonly PMNode[],
  anchor: string,
): PMNode | null {
  for (const node of nodes) {
    if (
      (node.type === "notionToggle" ||
        node.type === "notionCallout" ||
        node.type === "blockquote" ||
        node.type === "notionColumn") &&
      nodePlainText(node).includes(anchor)
    ) {
      return node;
    }
    if (Array.isArray(node.content)) {
      const nested = findContainerWithAnchor(node.content, anchor);
      if (nested) return nested;
    }
  }
  return null;
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  return haystack.split(needle).length - 1;
}

describe("rebaseBodyEdit", () => {
  it("applies an edit to a block nobody else changed, keeping theirs", () => {
    expect(
      rebaseBodyEdit(
        "One\nTwo\nThree",
        "One A\nTwo\nThree",
        "One\nTwo\nThree B",
      ),
    ).toBe("One A\nTwo\nThree B");
  });

  it("places an edit by its block when another writer added blocks before it", () => {
    expect(rebaseBodyEdit("One\nTwo", "One\nTwo B", "Zero\nOne\nTwo")).toBe(
      "Zero\nOne\nTwo B",
    );
  });

  it("refuses an edit to a block another writer changed", () => {
    expect(rebaseBodyEdit("One\nTwo", "One A\nTwo", "One B\nTwo")).toBeNull();
  });

  it("refuses an edit whose text another writer moved to another block", () => {
    expect(
      rebaseBodyEdit(
        "Alice: approved\nBob: pending",
        "Alice: revoked\nBob: pending",
        "Alice: denied\nBob: approved",
      ),
    ).toBeNull();
  });

  it("refuses an edit to a block that reads the same as another", () => {
    expect(
      rebaseBodyEdit(
        "Same\nMiddle\nSame",
        "Changed\nMiddle\nSame",
        "Same\nMiddle\nSame\nEnd",
      ),
    ).toBeNull();
    // Moving A after the second D, or that D before the first, reads alike,
    // and the two put the edit's B in different places.
    expect(rebaseBodyEdit("D\nA\nD\nC", "B\nA\nD\nC", "D\nD\nA\nC")).toBeNull();
  });

  it("applies an edit to a block beside one another writer changed", () => {
    expect(rebaseBodyEdit("One\nTwo", "One A\nTwo", "One\nTwo B")).toBe(
      "One A\nTwo B",
    );
  });

  it("refuses an insertion beside a block another writer changed", () => {
    expect(
      rebaseBodyEdit("One\nTwo", "One\nNew\nTwo", "One B\nTwo"),
    ).toBeNull();
    expect(
      rebaseBodyEdit("One\nTwo", "One\nNew\nTwo", "One\nOther\nTwo"),
    ).toBeNull();
  });

  it("refuses an insertion beside blocks that read the same when another writer removed one of them", () => {
    expect(
      rebaseBodyEdit("Same\nSame\nSame", "Same\nNew\nSame\nSame", "Same\nSame"),
    ).toBeNull();
    expect(
      rebaseBodyEdit(
        "<empty-block/>\n<empty-block/>\n<empty-block/>",
        "<empty-block/>\nNew\n<empty-block/>\n<empty-block/>",
        "<empty-block/>\n<empty-block/>",
      ),
    ).toBeNull();
  });

  it("refuses an edit the diff reads as keeping a block another writer changed", () => {
    // The edit replaced Alpha and Bravo; the diff reads it as removing Alpha
    // and adding a Charlie, which could go before or after Charlie.
    expect(
      rebaseBodyEdit(
        "Alpha\nBravo\nCharlie",
        "Bravo\nCharlie\nCharlie",
        "Alpha\nBravo peer\nCharlie",
      ),
    ).toBeNull();
  });

  it("refuses an edit that moves a block another writer removed", () => {
    expect(rebaseBodyEdit("A\nB\nC", "B\nA\nC", "B\nC")).toBeNull();
  });

  it("refuses an edit that removes a block another writer moved", () => {
    expect(
      rebaseBodyEdit("A\nB\nC\nD", "A agent\nB\nD", "A\nB\nD\nC"),
    ).toBeNull();
  });

  it("refuses a change both writers made where it could slide", () => {
    // Each copied B, and a copy could sit on either side of it.
    expect(rebaseBodyEdit("A\nB\nC", "A\nB\nB\nC", "A\nB\nB\nC")).toBeNull();
  });

  it("takes a change both writers made once", () => {
    expect(rebaseBodyEdit("One\nTwo", "One A\nTwo", "One A\nTwo")).toBe(
      "One A\nTwo",
    );
  });

  it("leaves the current body alone for an edit that changes no block", () => {
    expect(rebaseBodyEdit("One\n\nTwo", "One\nTwo", "One\nTwo B")).toBe(
      "One\nTwo B",
    );
  });

  describe("with the ranges of base the edit replaced", () => {
    const base = "Alpha\nBravo\nCharlie\nDelta\nEcho";
    // Replacing "Alpha\nBravo\nCharlie" with "Bravo\nCharlie\nNew", which
    // the diff reads as keeping Bravo and Charlie.
    const candidate = "Bravo\nCharlie\nNew\nDelta\nEcho";
    const replaced = [{ start: 0, end: "Alpha\nBravo\nCharlie".length }];

    it("refuses an edit whose replaced text another writer changed, though the diff reads it as kept", () => {
      const current = "Alpha\nBravo peer\nCharlie\nDelta\nEcho";
      expect(rebaseBodyEdit(base, candidate, current, replaced)).toBeNull();
      expect(rebaseBodyEdit(base, candidate, current)).toBe(
        "Bravo peer\nCharlie\nNew\nDelta\nEcho",
      );
    });

    it("applies an edit when another writer changed a block outside its replaced text", () => {
      expect(
        rebaseBodyEdit(
          base,
          candidate,
          "Alpha\nBravo\nCharlie\nDelta\nEcho peer",
          replaced,
        ),
      ).toBe("Bravo\nCharlie\nNew\nDelta\nEcho peer");
    });

    it("applies an edit whose replaced text takes a closing code fence when another writer changed a block after it", () => {
      const fenced = "```js\nold\n```\nTail\nEnd";
      const edited = "```js\nnew\n```\nTail\nEnd";
      // Replacing "old\n```" with "new\n```".
      const range = [
        { start: fenced.indexOf("old"), end: fenced.indexOf("\nTail") },
      ];

      expect(
        rebaseBodyEdit(
          fenced,
          edited,
          "```js\nold\n```\nTail\nEnd peer",
          range,
        ),
      ).toBe("```js\nnew\n```\nTail\nEnd peer");
      expect(
        rebaseBodyEdit(
          fenced,
          edited,
          "```js\nold peer\n```\nTail\nEnd",
          range,
        ),
      ).toBeNull();
    });

    it("refuses an edit whose replaced text takes a callout's closing tag when another writer changed the callout", () => {
      const base = "<callout>\n\tSaved\n</callout>\nTail";
      // Replacing "Saved\n</callout>\nTail", which the diff reads as keeping
      // the callout.
      const candidate = "<callout>\n\tSaved\n</callout>\nTail two";
      const current = "<callout>\n\tSaved peer\n</callout>\nTail";
      const range = [{ start: base.indexOf("Saved"), end: base.length }];

      expect(rebaseBodyEdit(base, candidate, current, range)).toBeNull();
      expect(rebaseBodyEdit(base, candidate, current)).not.toBeNull();
    });
  });

  it("adds a new block both writers added in different places twice", () => {
    expect(
      rebaseBodyEdit("A\nB\nC\nD", "A\nNew\nB\nC\nD", "A\nB\nC\nNew\nD"),
    ).toBe("A\nNew\nB\nC\nNew\nD");
    // An agent's blank paragraph while a tab presses Enter elsewhere.
    expect(
      rebaseBodyEdit(
        "A\nB\nC\nD",
        "A\n<empty-block/>\nB\nC\nD",
        "A\nB\nC\n<empty-block/>\nD",
      ),
    ).toBe("A\n<empty-block/>\nB\nC\n<empty-block/>\nD");
    expect(rebaseBodyEdit("A\nB\nC\nD", "A\nDone\nC\nD", "A\nB\nC\nDone")).toBe(
      "A\nDone\nC\nDone",
    );
  });

  describe("opt-in container blocks (toggle, callout, blockquote, columns)", () => {
    const toggle = canonicalizeNfm(
      [
        "<details open>",
        "<summary>Notes</summary>",
        "\tAlpha paragraph.",
        "\tBravo paragraph.",
        "\tCharlie paragraph.",
        "\tDelta paragraph.",
        "</details>",
      ].join("\n"),
    );

    it("refuses container merges by default and through GitHub sync and suggestion callers (byte-for-byte like main)", () => {
      const candidate = toggle.replace(
        "Delta paragraph.",
        "Delta paragraph edited by agent.",
      );
      const current = toggle.replace(
        "Alpha paragraph.",
        "Alpha paragraph. A1 A2",
      );
      const start = toggle.indexOf("Delta paragraph.");

      // Default rebaseBodyEdit without opt-in refuses.
      expect(
        rebaseBodyEdit(toggle, candidate, current, [
          { start, end: start + "Delta paragraph.".length },
        ]),
      ).toBeNull();

      // GitHub sync caller (`mergeBody`) refuses just like main.
      expect(mergeBody(toggle, current, candidate)).toBeNull();

      // Suggestion caller (`carryOwnSuggestions`) refuses just like main.
      const baseSession = createSuggestionDraftSession({
        id: "session-base",
        baseContent: toggle,
        baseRevision: "body:4:sha256:" + "a".repeat(64),
        startedAt: "2026-12-25T00:00:00.000Z",
      });
      const nextSession = createSuggestionDraftSession({
        id: "session-next",
        baseContent: current,
        baseRevision: "body:5:sha256:" + "b".repeat(64),
        startedAt: "2026-12-25T00:00:05.000Z",
      });
      const ops = suggestionDraftOperations(baseSession, candidate);
      const firstOp = itemAt(ops, 0);
      expect(firstOp).toBeDefined();
      const entries = new Map<string, SuggestionPersistenceEntry>();
      if (firstOp !== undefined) {
        entries.set(suggestionOperationKey(firstOp), {
          idempotencyKey: "idem-toggle-1",
          suggestion: {
            id: "sug-toggle-1",
            status: "pending",
            revision: 1,
          } as SuggestionPersistenceEntry["suggestion"],
          operation: firstOp,
        });
      }
      expect(
        carryOwnSuggestions({
          session: baseSession,
          draft: candidate,
          next: nextSession,
          entries,
          latest: () => ({ status: "pending", revision: 1 }),
        }),
      ).toBeNull();
    });

    it("rebases non-overlapping edits inside toggle, rich-summary toggle, callout, blockquote, and columns when opted in", () => {
      const candidate = toggle.replace(
        "Delta paragraph.",
        "Delta paragraph edited by agent.",
      );
      const current = toggle.replace(
        "Alpha paragraph.",
        "Alpha paragraph. A1 A2",
      );
      const expected = toggle
        .replace("Alpha paragraph.", "Alpha paragraph. A1 A2")
        .replace("Delta paragraph.", "Delta paragraph edited by agent.");
      const start = toggle.indexOf("Delta paragraph.");
      expect(
        rebaseBodyEdit(
          toggle,
          candidate,
          current,
          [{ start, end: start + "Delta paragraph.".length }],
          { rebaseContainers: true },
        ),
      ).toBe(expected);

      // Same paragraph inside the toggle still refuses.
      expect(
        rebaseBodyEdit(
          toggle,
          toggle.replace("Alpha paragraph.", "Alpha agent."),
          toggle.replace("Alpha paragraph.", "Alpha tab."),
          [
            {
              start: toggle.indexOf("Alpha paragraph."),
              end: toggle.indexOf("Alpha paragraph.") + "Alpha paragraph.".length,
            },
          ],
          { rebaseContainers: true },
        ),
      ).toBeNull();

      // Rich-summary toggle: summary edit + body edit in different child blocks.
      const richToggle = canonicalizeNfm(
        [
          "<details open>",
          "<summary>**Notes**</summary>",
          "\tFirst child.",
          "\tSecond child.",
          "</details>",
        ].join("\n"),
      );
      expect(
        rebaseBodyEdit(
          richToggle,
          richToggle.replace("Second child.", "Second agent."),
          richToggle.replace("First child.", "First tab."),
          [],
          { rebaseContainers: true },
        ),
      ).toBe(
        richToggle
          .replace("First child.", "First tab.")
          .replace("Second child.", "Second agent."),
      );

      // Callout
      const callout = canonicalizeNfm(
        ["<callout>", "\tAlpha line.", "\tBeta line.", "</callout>"].join("\n"),
      );
      expect(
        rebaseBodyEdit(
          callout,
          callout.replace("Beta line.", "Beta agent."),
          callout.replace("Alpha line.", "Alpha tab."),
          [],
          { rebaseContainers: true },
        ),
      ).toBe(
        callout
          .replace("Alpha line.", "Alpha tab.")
          .replace("Beta line.", "Beta agent."),
      );

      // Blockquote (multi-child blockquote: first line `> ...`, nested lines indented)
      const quote = canonicalizeNfm("> First quote.\n\tSecond quote.");
      expect(
        rebaseBodyEdit(
          quote,
          quote.replace("Second quote.", "Second agent."),
          quote.replace("First quote.", "First tab."),
        ),
      ).toBeNull();
      expect(
        rebaseBodyEdit(
          quote,
          quote.replace("Second quote.", "Second agent."),
          quote.replace("First quote.", "First tab."),
          [],
          { rebaseContainers: true },
        ),
      ).toBe(
        quote
          .replace("First quote.", "First tab.")
          .replace("Second quote.", "Second agent."),
      );

      // Columns (both editing non-overlapping paragraphs in the same column,
      // without touching the other column).
      const cols = canonicalizeNfm(
        [
          "<columns>",
          "<column>",
          "\tLeft one.",
          "\tLeft two.",
          "</column>",
          "<column>",
          "\tRight one.",
          "</column>",
          "</columns>",
        ].join("\n"),
      );
      expect(
        rebaseBodyEdit(
          cols,
          cols.replace("Left two.", "Left two agent."),
          cols.replace("Left one.", "Left one tab."),
          [],
          { rebaseContainers: true },
        ),
      ).toBe(
        cols
          .replace("Left one.", "Left one tab.")
          .replace("Left two.", "Left two agent."),
      );
    });

    it("case 1 (wrong row / same-title toggles / nested lists / duplicate replacement): always refuses", () => {
      // Tables are excluded and refuse even with rebaseContainers: true.
      const rawTable = [
        "<table>",
        "<tr><td>Alice</td><td>pending</td></tr>",
        "<tr><td>Mid</td><td>x</td></tr>",
        "<tr><td>Nia</td><td>y</td></tr>",
        "<tr><td>Bob</td><td>pending</td></tr>",
        "</table>",
      ].join("\n");
      const table = canonicalizeNfm(rawTable);
      const approveAlice = canonicalizeNfm(
        rawTable.replace(
          "<tr><td>Alice</td><td>pending</td></tr>",
          "<tr><td>Alice</td><td>approved</td></tr>",
        ),
      );
      expect(approveAlice).not.toBe(table);
      const swapAliceBob = canonicalizeNfm(
        [
          "<table>",
          "<tr><td>Bob</td><td>pending</td></tr>",
          "<tr><td>Mid</td><td>x</td></tr>",
          "<tr><td>Nia</td><td>y</td></tr>",
          "<tr><td>Alice</td><td>pending</td></tr>",
          "</table>",
        ].join("\n"),
      );
      const replaceAliceWithBob = canonicalizeNfm(
        rawTable.replace(
          "<tr><td>Alice</td><td>pending</td></tr>",
          "<tr><td>Bob</td><td>pending</td></tr>",
        ),
      );
      expect(replaceAliceWithBob).not.toBe(table);
      expect(
        rebaseBodyEdit(table, approveAlice, swapAliceBob, [], {
          rebaseContainers: true,
        }),
      ).toBeNull();
      expect(
        rebaseBodyEdit(table, approveAlice, replaceAliceWithBob, [], {
          rebaseContainers: true,
        }),
      ).toBeNull();

      // Lists are excluded and refuse even with rebaseContainers: true.
      const rawNestedList = "- Alice\n\t- pending\n- Bob\n\t- pending";
      const nestedList = canonicalizeNfm(rawNestedList);
      const approveAliceList = canonicalizeNfm(
        rawNestedList.replace("- Alice\n\t- pending", "- Alice\n\t- approved"),
      );
      expect(approveAliceList).not.toBe(nestedList);
      expect(
        rebaseBodyEdit(
          nestedList,
          approveAliceList,
          canonicalizeNfm("- Bob\n\t- pending\n- Alice\n\t- pending"),
          [],
          { rebaseContainers: true },
        ),
      ).toBeNull();

      // Same-title toggles: swapping them OR replacing one with the other refuses.
      const sameTitleToggles = canonicalizeNfm(
        [
          "<details open>",
          "<summary>Entry</summary>",
          "\tAlice",
          "\tpending",
          "</details>",
          "<details open>",
          "<summary>Entry</summary>",
          "\tBob",
          "\tpending",
          "</details>",
        ].join("\n"),
      );
      const approveAliceToggle = canonicalizeNfm(
        [
          "<details open>",
          "<summary>Entry</summary>",
          "\tAlice",
          "\tapproved",
          "</details>",
          "<details open>",
          "<summary>Entry</summary>",
          "\tBob",
          "\tpending",
          "</details>",
        ].join("\n"),
      );
      const swapToggles = canonicalizeNfm(
        [
          "<details open>",
          "<summary>Entry</summary>",
          "\tBob",
          "\tpending",
          "</details>",
          "<details open>",
          "<summary>Entry</summary>",
          "\tAlice",
          "\tpending",
          "</details>",
        ].join("\n"),
      );
      const duplicateBobToggle = canonicalizeNfm(
        [
          "<details open>",
          "<summary>Entry</summary>",
          "\tBob",
          "\tpending",
          "</details>",
          "<details open>",
          "<summary>Entry</summary>",
          "\tBob",
          "\tpending",
          "</details>",
        ].join("\n"),
      );
      expect(
        rebaseBodyEdit(sameTitleToggles, approveAliceToggle, swapToggles, [], {
          rebaseContainers: true,
        }),
      ).toBeNull();
      expect(
        rebaseBodyEdit(
          sameTitleToggles,
          approveAliceToggle,
          duplicateBobToggle,
          [],
          { rebaseContainers: true },
        ),
      ).toBeNull();
    });

    it("case 2 (wrong column): refuses column swaps in both tables and columns blocks", () => {
      const table = canonicalizeNfm(
        [
          "<table>",
          "<tr><td>Name</td><td>Owner</td></tr>",
          "<tr><td></td><td></td></tr>",
          "</table>",
        ].join("\n"),
      );
      const swapCols = canonicalizeNfm(
        [
          "<table>",
          "<tr><td>Owner</td><td>Name</td></tr>",
          "<tr><td></td><td></td></tr>",
          "</table>",
        ].join("\n"),
      );
      const typeMail = canonicalizeNfm(
        [
          "<table>",
          "<tr><td>Name</td><td>Owner</td></tr>",
          "<tr><td>Mail</td><td></td></tr>",
          "</table>",
        ].join("\n"),
      );
      expect(
        rebaseBodyEdit(table, typeMail, swapCols, [], {
          rebaseContainers: true,
        }),
      ).toBeNull();

      const columns = canonicalizeNfm(
        [
          "<columns>",
          "<column>",
          "\tName",
          "\tBlankName",
          "</column>",
          "<column>",
          "\tOwner",
          "\tBlankOwner",
          "</column>",
          "</columns>",
        ].join("\n"),
      );
      const swapColumns = canonicalizeNfm(
        [
          "<columns>",
          "<column>",
          "\tOwner",
          "\tBlankOwner",
          "</column>",
          "<column>",
          "\tName",
          "\tBlankName",
          "</column>",
          "</columns>",
        ].join("\n"),
      );
      const editNameColumn = columns.replace("BlankName", "Mail");
      expect(
        rebaseBodyEdit(columns, editNameColumn, swapColumns, [], {
          rebaseContainers: true,
        }),
      ).toBeNull();
    });

    it("case 3 (doubled paragraph): refuses cross-level moves out of or into a container", () => {
      const baseDoc = canonicalizeNfm(
        [
          "<details open>",
          "<summary>Notes</summary>",
          "\tAlpha",
          "\tBravo",
          "\tCharlie",
          "</details>",
          "Tail",
        ].join("\n"),
      );
      // Both sides move Bravo out to different top-level positions, and side A
      // also edits Alpha inside the toggle.
      const moveBeforeAndEdit = canonicalizeNfm(
        [
          "Bravo",
          "<details open>",
          "<summary>Notes</summary>",
          "\tAlpha A",
          "\tCharlie",
          "</details>",
          "Tail",
        ].join("\n"),
      );
      const moveAfter = canonicalizeNfm(
        [
          "<details open>",
          "<summary>Notes</summary>",
          "\tAlpha",
          "\tCharlie",
          "</details>",
          "Tail",
          "Bravo",
        ].join("\n"),
      );
      expect(
        rebaseBodyEdit(baseDoc, moveBeforeAndEdit, moveAfter, [], {
          rebaseContainers: true,
        }),
      ).toBeNull();

      // Moving Tail into the toggle while another writer edits Alpha inside refuses.
      const moveIntoToggle = canonicalizeNfm(
        [
          "<details open>",
          "<summary>Notes</summary>",
          "\tAlpha",
          "\tBravo",
          "\tCharlie",
          "\tTail",
          "</details>",
        ].join("\n"),
      );
      const editAlpha = baseDoc.replace("\tAlpha", "\tAlpha B");
      expect(
        rebaseBodyEdit(baseDoc, moveIntoToggle, editAlpha, [], {
          rebaseContainers: true,
        }),
      ).toBeNull();
    });

    it("case 4 (empty container result): refuses when combining deletions leaves any container empty", () => {
      // Plain-summary toggle emptied by combining two deletions.
      const twoLineToggle = canonicalizeNfm(
        [
          "<details open>",
          "<summary>Notes</summary>",
          "\tOnlyOne",
          "\tOnlyTwo",
          "</details>",
        ].join("\n"),
      );
      const delOne = canonicalizeNfm(
        ["<details open>", "<summary>Notes</summary>", "\tOnlyTwo", "</details>"].join(
          "\n",
        ),
      );
      const delTwo = canonicalizeNfm(
        ["<details open>", "<summary>Notes</summary>", "\tOnlyOne", "</details>"].join(
          "\n",
        ),
      );
      expect(
        rebaseBodyEdit(twoLineToggle, delOne, delTwo, [], {
          rebaseContainers: true,
        }),
      ).toBeNull();

      // Rich-summary toggle emptied to only its summary node.
      const richTwoLineToggle = canonicalizeNfm(
        [
          "<details open>",
          "<summary>**Notes**</summary>",
          "\tOnlyOne",
          "\tOnlyTwo",
          "</details>",
        ].join("\n"),
      );
      const richDelOne = canonicalizeNfm(
        [
          "<details open>",
          "<summary>**Notes**</summary>",
          "\tOnlyTwo",
          "</details>",
        ].join("\n"),
      );
      const richDelTwo = canonicalizeNfm(
        [
          "<details open>",
          "<summary>**Notes**</summary>",
          "\tOnlyOne",
          "</details>",
        ].join("\n"),
      );
      expect(
        rebaseBodyEdit(richTwoLineToggle, richDelOne, richDelTwo, [], {
          rebaseContainers: true,
        }),
      ).toBeNull();

      // Callout emptied by two deletions.
      const twoLineCallout = canonicalizeNfm(
        ["<callout>", "\tC1", "\tC2", "</callout>"].join("\n"),
      );
      expect(
        rebaseBodyEdit(
          twoLineCallout,
          canonicalizeNfm(["<callout>", "\tC2", "</callout>"].join("\n")),
          canonicalizeNfm(["<callout>", "\tC1", "</callout>"].join("\n")),
          [],
          { rebaseContainers: true },
        ),
      ).toBeNull();

      // Table emptied by two row deletions.
      const twoRowTable = canonicalizeNfm(
        ["<table>", "<tr><td>R1</td></tr>", "<tr><td>R2</td></tr>", "</table>"].join(
          "\n",
        ),
      );
      expect(
        rebaseBodyEdit(
          twoRowTable,
          canonicalizeNfm(["<table>", "<tr><td>R2</td></tr>", "</table>"].join("\n")),
          canonicalizeNfm(["<table>", "<tr><td>R1</td></tr>", "</table>"].join("\n")),
          [],
          { rebaseContainers: true },
        ),
      ).toBeNull();
    });

    it(
      "passes 20,000 generated adversarial container rebase cases (swaps, moves, same titles, duplicates, empty containers)",
      { timeout: 30_000 },
      () => {
        const stats = runContainerRebaseComparison(20_000, 1);
        expect(stats.failures).toEqual([]);
        expect(stats.mergedValid).toBeGreaterThan(0);
        expect(stats.refusedUnsafe).toBeGreaterThan(0);
        expect(stats.defaultMatchedMain).toBe(20_000);
      },
    );
  });
});

export function runContainerRebaseComparison(count: number, seed = 1): {
  runs: number;
  mergedValid: number;
  refusedUnsafe: number;
  defaultMatchedMain: number;
  failures: Array<Record<string, unknown>>;
} {
  const r = makeRng(seed * 9973);
  let mergedValid = 0;
  let refusedUnsafe = 0;
  let defaultMatchedMain = 0;
  const failures: Array<Record<string, unknown>> = [];

  const renderToggle = (title: string, lines: readonly string[]) =>
    [
      "<details open>",
      `<summary>${title}</summary>`,
      ...lines.map((l) => `\t${l}`),
      "</details>",
    ].join("\n");

  const renderCallout = (lines: readonly string[]) =>
    ["<callout>", ...lines.map((l) => `\t${l}`), "</callout>"].join("\n");

  const renderColumns = (colA: readonly string[], colB: readonly string[]) =>
    [
      "<columns>",
      "<column>",
      ...colA.map((l) => `\t${l}`),
      "</column>",
      "<column>",
      ...colB.map((l) => `\t${l}`),
      "</column>",
      "</columns>",
    ].join("\n");

  for (let n = 0; n < count; n += 1) {
    const scenario = n % 11;
    const tokA = `EDITA_${n}`;
    const tokB = `EDITB_${n}`;
    let base = "";
    let cand = "";
    let curr = "";
    let authored: Array<{ start: number; end: number }> = [];
    let mustRefuse = false;
    let expectAInAnchor: string | null = null;
    let expectBInAnchor: string | null = null;
    let mustNotContain: string[] = [];

    if (scenario === 0) {
      // Safe non-overlapping edits inside a single toggle (or callout / blockquote).
      const useRich = r() < 0.35;
      const useCallout = !useRich && r() < 0.4;
      const title = useRich ? "**Notes**" : "Notes";
      const anchor = `ANCHOR_${n}`;
      const lines = [anchor, `p1_${n}`, `p2_${n}`, `p3_${n}`];
      const baseC = useCallout
        ? renderCallout(lines)
        : renderToggle(title, lines);
      base = canonicalizeNfm(`${baseC}\nOutside_${n}`);
      cand = canonicalizeNfm(
        `${useCallout ? renderCallout([anchor, `p1_${n} ${tokA}`, `p2_${n}`, `p3_${n}`]) : renderToggle(title, [anchor, `p1_${n} ${tokA}`, `p2_${n}`, `p3_${n}`])}\nOutside_${n}`,
      );
      const currLines =
        r() < 0.5
          ? [anchor, `p1_${n}`, `p2_${n}`, `p3_${n} ${tokB}`]
          : [anchor, `p1_${n}`, `p2_${n}`, `p3_${n}`, tokB];
      curr = canonicalizeNfm(
        `${useCallout ? renderCallout(currLines) : renderToggle(title, currLines)}\nOutside_${n}`,
      );
      expectAInAnchor = anchor;
      expectBInAnchor = anchor;
    } else if (scenario === 1) {
      // Same-title toggles: swap OR duplicate replacement -> MUST REFUSE.
      const title = r() < 0.5 ? "SameTitle" : "**SameTitle**";
      const t1 = renderToggle(title, [`A_ANCHOR_${n}`, `a1_${n}`, `a2_${n}`]);
      const t2 = renderToggle(title, [`B_ANCHOR_${n}`, `b1_${n}`, `b2_${n}`]);
      const t1Edit = renderToggle(title, [
        `A_ANCHOR_${n}`,
        `a1_${n} ${tokA}`,
        `a2_${n}`,
      ]);
      base = canonicalizeNfm(`${t1}\n${t2}`);
      cand = canonicalizeNfm(`${t1Edit}\n${t2}`);
      curr =
        r() < 0.5
          ? canonicalizeNfm(`${t2}\n${t1}`)
          : canonicalizeNfm(`${t2}\n${t2}`);
      mustRefuse = true;
    } else if (scenario === 2) {
      // Two same-type toggles: both edit Toggle 0, one ALSO adds/deletes/edits Toggle 1 -> MUST REFUSE.
      const t1 = renderToggle("First", [`A_ANCHOR_${n}`, `a1_${n}`, `a2_${n}`]);
      const t2 = renderToggle("Second", [`B_ANCHOR_${n}`, `b1_${n}`]);
      base = canonicalizeNfm(`${t1}\n${t2}`);
      cand = canonicalizeNfm(
        `${renderToggle("First", [`A_ANCHOR_${n}`, `a1_${n} ${tokA}`, `a2_${n}`])}\n${t2}`,
      );
      const variant = Math.floor(r() * 3);
      const t1B = renderToggle("First", [
        `A_ANCHOR_${n}`,
        `a1_${n}`,
        `a2_${n} ${tokB}`,
      ]);
      if (variant === 0) {
        curr = canonicalizeNfm(t1B); // deleted t2
      } else if (variant === 1) {
        curr = canonicalizeNfm(
          `${t1B}\n${renderToggle("Second", [`B_ANCHOR_${n}`, `b1_${n} extra`])}`,
        );
      } else {
        curr = canonicalizeNfm(
          `${t1B}\n${t2}\n${renderToggle("Third", [`c1_${n}`])}`,
        );
      }
      mustRefuse = true;
    } else if (scenario === 3) {
      // Cross-level move (out of toggle or into toggle) -> MUST REFUSE.
      const moved = `MOVED_${n}`;
      const baseT = renderToggle("Notes", [`A_${n}`, moved, `C_${n}`]);
      base = canonicalizeNfm(`${baseT}\nTail_${n}`);
      if (r() < 0.5) {
        cand = canonicalizeNfm(
          `${moved}\n${renderToggle("Notes", [`A_${n} ${tokA}`, `C_${n}`])}\nTail_${n}`,
        );
        curr = canonicalizeNfm(
          `${renderToggle("Notes", [`A_${n}`, `C_${n} ${tokB}`])}\nTail_${n}\n${moved}`,
        );
      } else {
        cand = canonicalizeNfm(
          `${renderToggle("Notes", [`A_${n}`, moved, `C_${n}`, `Tail_${n}`])}`,
        );
        curr = canonicalizeNfm(
          `${renderToggle("Notes", [`A_${n} ${tokB}`, moved, `C_${n}`])}\nTail_${n}`,
        );
      }
      mustRefuse = true;
    } else if (scenario === 4) {
      // Empty container result (two deletions empty toggle or callout) -> MUST REFUSE.
      const useCallout = r() < 0.5;
      const lines = [`k1_${n}`, `k2_${n}`];
      base = canonicalizeNfm(
        useCallout ? renderCallout(lines) : renderToggle("Notes", lines),
      );
      cand = canonicalizeNfm(
        useCallout
          ? renderCallout([`k2_${n}`])
          : renderToggle("Notes", [`k2_${n}`]),
      );
      curr = canonicalizeNfm(
        useCallout
          ? renderCallout([`k1_${n}`])
          : renderToggle("Notes", [`k1_${n}`]),
      );
      mustRefuse = true;
    } else if (scenario === 5) {
      // Columns: safe same-column edit vs column swap -> swap MUST REFUSE, same-column MUST MERGE IN RIGHT COLUMN.
      const colAnchor = `COL1_${n}`;
      const colA = [colAnchor, `l1_${n}`, `l2_${n}`];
      const colB = [`COL2_${n}`, `r1_${n}`];
      base = canonicalizeNfm(renderColumns(colA, colB));
      cand = canonicalizeNfm(
        renderColumns([colAnchor, `l1_${n} ${tokA}`, `l2_${n}`], colB),
      );
      if (r() < 0.5) {
        curr = canonicalizeNfm(renderColumns(colB, colA));
        mustRefuse = true;
      } else {
        curr = canonicalizeNfm(
          renderColumns([colAnchor, `l1_${n}`, `l2_${n} ${tokB}`], colB),
        );
        expectAInAnchor = colAnchor;
        expectBInAnchor = colAnchor;
      }
    } else if (scenario === 6) {
      // Tables and lists: MUST REFUSE even with rebaseContainers: true.
      if (r() < 0.5) {
        const raw = `<table>\n<tr><td>A_${n}</td><td>p_${n}</td></tr>\n<tr><td>B_${n}</td><td>q_${n}</td></tr>\n</table>`;
        base = canonicalizeNfm(raw);
        cand = canonicalizeNfm(raw.replace(`p_${n}`, tokA));
        curr =
          r() < 0.5
            ? canonicalizeNfm(raw.replace(`q_${n}`, tokB))
            : canonicalizeNfm(
                `<table>\n<tr><td>B_${n}</td><td>q_${n}</td></tr>\n<tr><td>A_${n}</td><td>p_${n}</td></tr>\n</table>`,
              );
      } else {
        const raw = `- A_${n}\n\t- p_${n}\n- B_${n}\n\t- q_${n}`;
        base = canonicalizeNfm(raw);
        cand = canonicalizeNfm(raw.replace(`p_${n}`, tokA));
        curr = canonicalizeNfm(raw.replace(`q_${n}`, tokB));
      }
      mustRefuse = true;
    } else if (scenario === 7) {
      // Duplicate child paragraph inside a toggle + deletion/edit ambiguity -> MUST REFUSE if touching duplicate, else valid.
      const anchor = `DUPANCHOR_${n}`;
      const dup = `SAME_${n}`;
      const baseT = renderToggle("Notes", [anchor, dup, `mid_${n}`, dup, `end_${n}`]);
      base = canonicalizeNfm(baseT);
      if (r() < 0.5) {
        // Edit touches duplicate paragraph -> MUST REFUSE.
        cand = canonicalizeNfm(
          renderToggle("Notes", [anchor, `${dup} ${tokA}`, `mid_${n}`, dup, `end_${n}`]),
        );
        curr = canonicalizeNfm(
          renderToggle("Notes", [anchor, dup, `mid_${n}`, dup, `end_${n} ${tokB}`]),
        );
        mustRefuse = true;
      } else {
        // Edit touches unique mid and unique end, deleting nothing ambiguous -> valid!
        cand = canonicalizeNfm(
          renderToggle("Notes", [anchor, dup, `mid_${n} ${tokA}`, dup, `end_${n}`]),
        );
        curr = canonicalizeNfm(
          renderToggle("Notes", [anchor, dup, `mid_${n}`, dup, `end_${n} ${tokB}`]),
        );
        expectAInAnchor = anchor;
        expectBInAnchor = anchor;
        mustNotContain = [];
      }
    } else if (scenario === 8) {
      // Nested callout inside toggle: safe nested edit vs move out of nested callout.
      const innerAnchor = `INNER_${n}`;
      const moved = `NESTMOV_${n}`;
      const renderNested = (
        outerLines: readonly string[],
        innerLines: readonly string[],
      ) =>
        [
          "<details open>",
          "<summary>Outer</summary>",
          ...outerLines.map((l) => `\t${l}`),
          "\t<callout>",
          ...innerLines.map((l) => `\t\t${l}`),
          "\t</callout>",
          "</details>",
        ].join("\n");
      base = canonicalizeNfm(
        renderNested([`outer_${n}`], [innerAnchor, moved, `in2_${n}`]),
      );
      if (r() < 0.5) {
        // Safe non-overlapping edits inside inner callout -> valid.
        cand = canonicalizeNfm(
          renderNested(
            [`outer_${n}`],
            [innerAnchor, `${moved} ${tokA}`, `in2_${n}`],
          ),
        );
        curr = canonicalizeNfm(
          renderNested(
            [`outer_${n}`],
            [innerAnchor, moved, `in2_${n} ${tokB}`],
          ),
        );
        expectAInAnchor = innerAnchor;
        expectBInAnchor = innerAnchor;
      } else {
        // Move `moved` from inner callout to outer toggle -> MUST REFUSE.
        cand = canonicalizeNfm(
          renderNested(
            [`outer_${n}`, moved],
            [innerAnchor, `in2_${n}`],
          ),
        );
        curr = canonicalizeNfm(
          renderNested(
            [`outer_${n}`],
            [innerAnchor, moved, `in2_${n} ${tokB}`],
          ),
        );
        mustRefuse = true;
      }
    } else if (scenario === 9) {
      // Shell attribute change (summary title or callout icon) while other edits inside -> MUST REFUSE.
      if (r() < 0.5) {
        base = canonicalizeNfm(renderToggle("OldTitle", [`a_${n}`, `b_${n}`]));
        cand = canonicalizeNfm(
          renderToggle("NewTitle", [`a_${n} ${tokA}`, `b_${n}`]),
        );
        curr = canonicalizeNfm(
          renderToggle("OldTitle", [`a_${n}`, `b_${n} ${tokB}`]),
        );
      } else {
        base = canonicalizeNfm(
          `<callout icon="💡">\n\ta_${n}\n\tb_${n}\n</callout>`,
        );
        cand = canonicalizeNfm(
          `<callout icon="🔥">\n\ta_${n} ${tokA}\n\tb_${n}\n</callout>`,
        );
        curr = canonicalizeNfm(
          `<callout icon="💡">\n\ta_${n}\n\tb_${n} ${tokB}\n</callout>`,
        );
      }
      mustRefuse = true;
    } else {
      // Authored range crossing closing tag or covering peer's edited paragraph -> MUST REFUSE;
      // authored range strictly on own edited paragraph -> MUST MERGE.
      const anchor = `AUTH_${n}`;
      base = canonicalizeNfm(
        `${renderToggle("Notes", [anchor, `a_${n}`, `b_${n}`])}\nTail_${n}`,
      );
      if (r() < 0.5) {
        cand = base.replace(`b_${n}`, `b_${n} ${tokA}`);
        curr = base.replace(`a_${n}`, `a_${n} ${tokB}`);
        // Authored range intentionally spans from a_n through </details> -> MUST REFUSE.
        authored = [
          { start: base.indexOf(`a_${n}`), end: base.length },
        ];
        mustRefuse = true;
      } else {
        cand = base.replace(`b_${n}`, `b_${n} ${tokA}`);
        curr = base.replace(`a_${n}`, `a_${n} ${tokB}`);
        const at = base.indexOf(`b_${n}`);
        authored = [{ start: at, end: at + `b_${n}`.length }];
        expectAInAnchor = anchor;
        expectBInAnchor = anchor;
      }
    }

    // Default (no opt-in) must always refuse when both sides changed the same
    // top-level container block.
    const defaultRes = rebaseBodyEdit(base, cand, curr, authored);
    if (defaultRes === null) {
      defaultMatchedMain += 1;
    } else {
      failures.push({
        n,
        scenario,
        reason: "default_did_not_match_main_null",
        defaultRes,
      });
    }

    const optRes = rebaseBodyEdit(base, cand, curr, authored, {
      rebaseContainers: true,
    });
    if (mustRefuse) {
      if (optRes !== null) {
        failures.push({
          n,
          scenario,
          reason: "expected_null_but_merged",
          base,
          cand,
          curr,
          optRes,
        });
      } else {
        refusedUnsafe += 1;
      }
      continue;
    }

    if (optRes === null) {
      failures.push({
        n,
        scenario,
        reason: "expected_merge_but_got_null",
        base,
        cand,
        curr,
      });
      continue;
    }

    // Strict AST & exact count verification on every merged result.
    const parsed = nfmToDoc(optRes);
    const hasEmptyContainer = (nodes: readonly PMNode[]): boolean =>
      nodes.some((node) => {
        if (
          node.type === "notionToggle" ||
          node.type === "notionCallout" ||
          node.type === "blockquote" ||
          node.type === "notionColumns" ||
          node.type === "notionColumn"
        ) {
          const kids = node.content ?? [];
          if (kids.length === 0) return true;
          if (
            node.type === "notionToggle" &&
            itemAt(kids, 0)?.type === "notionToggleSummary" &&
            kids.length < 2
          ) {
            return true;
          }
          if (hasEmptyContainer(kids)) return true;
        }
        return false;
      });

    if (hasEmptyContainer(parsed.content)) {
      failures.push({ n, scenario, reason: "empty_container_in_result", optRes });
      continue;
    }
    if (countOccurrences(optRes, tokA) !== 1 || countOccurrences(optRes, tokB) !== 1) {
      failures.push({
        n,
        scenario,
        reason: "token_count_not_one",
        countA: countOccurrences(optRes, tokA),
        countB: countOccurrences(optRes, tokB),
        optRes,
      });
      continue;
    }
    if (expectAInAnchor !== null) {
      const containerA = findContainerWithAnchor(parsed.content, expectAInAnchor);
      if (!containerA || !nodePlainText(containerA).includes(tokA)) {
        failures.push({
          n,
          scenario,
          reason: "tokA_in_wrong_container",
          optRes,
        });
        continue;
      }
    }
    if (expectBInAnchor !== null) {
      const containerB = findContainerWithAnchor(parsed.content, expectBInAnchor);
      if (!containerB || !nodePlainText(containerB).includes(tokB)) {
        failures.push({
          n,
          scenario,
          reason: "tokB_in_wrong_container",
          optRes,
        });
        continue;
      }
    }
    for (const gone of mustNotContain) {
      if (optRes.includes(gone)) {
        failures.push({ n, scenario, reason: `deleted_returned:${gone}`, optRes });
      }
    }
    mergedValid += 1;
  }

  return { runs: count, mergedValid, refusedUnsafe, defaultMatchedMain, failures };
}

describe("revertBodyEdit", () => {
  it("takes an edit back to the exact body before it when nothing changed since", () => {
    expect(revertBodyEdit("One A\nTwo", "One\nTwo", "One A\nTwo")).toEqual({
      content: "One\nTwo",
      keptBack: [],
    });
  });

  it("keeps a later change to a block the edit didn't touch", () => {
    expect(revertBodyEdit("One A\nTwo", "One\nTwo", "One A\nTwo B")).toEqual({
      content: "One\nTwo B",
      keptBack: [],
    });
  });

  it("keeps back only the rewritten block a later change touched", () => {
    expect(revertBodyEdit("One A\nTwo A", "One\nTwo", "One AB\nTwo A")).toEqual(
      {
        content: "One AB\nTwo",
        keptBack: [{ changedTo: "One A", changedFrom: "One" }],
      },
    );
  });

  it("removes a block the edit added beside a block changed since", () => {
    expect(
      revertBodyEdit("One\nNew\nTwo", "One\nTwo", "One B\nNew\nTwo"),
    ).toEqual({ content: "One B\nTwo", keptBack: [] });
  });

  it("keeps back a removed block whose neighbor changed since", () => {
    expect(revertBodyEdit("One\nTwo", "One\nGone\nTwo", "One B\nTwo")).toEqual({
      content: "One B\nTwo",
      keptBack: [{ changedTo: "", changedFrom: "Gone" }],
    });
  });

  it("leaves a change the page already took back", () => {
    expect(revertBodyEdit("One A\nTwo", "One\nTwo", "One\nTwo B")).toEqual({
      content: "One\nTwo B",
      keptBack: [],
    });
  });

  it("leaves a page already back to the body before the edit", () => {
    expect(revertBodyEdit("A\nSame\nSame", "A\nSame", "A\nSame")).toEqual({
      content: "A\nSame",
      keptBack: [],
    });
  });

  it("refuses a page the parser can't keep in full", () => {
    expect(
      revertBodyEdit(
        "A\nB",
        "a\nB",
        "A\nB\n<table>\n<tr><td>Kept cell</td></tr>\nLATER WORDS\n</table>",
      ),
    ).toBeNull();
  });

  it("keeps back a change to a block that reads the same as another", () => {
    expect(
      revertBodyEdit("A\nSame\nSame", "A\nSame", "A2\nSame\nSame"),
    ).toEqual({
      content: "A2\nSame\nSame",
      keptBack: [{ changedTo: "Same", changedFrom: "" }],
    });
  });
});
