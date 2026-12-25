import { prosemirrorJSONToYXmlFragment } from "@tiptap/y-tiptap";
import { describe, expect, it } from "vitest";
import * as Y from "yjs";

import { materializeLiveBody } from "../../shared/live-body.js";
import { canonicalizeNfm, nfmToDoc } from "../../shared/nfm.js";
import {
  operationAnchor,
  suggestionEditorSchema,
  type AcceptedSiblingRange,
} from "../../shared/suggestion-apply.js";
import { markdownSuggestionOperationsForFindReplace } from "../../shared/suggestion-diff.js";
import {
  applySuggestionEdit,
  type ApplySuggestionRefusal,
} from "./apply-suggestion-edit.js";

function seededDoc(markdown: string) {
  const doc = new Y.Doc();
  prosemirrorJSONToYXmlFragment(
    suggestionEditorSchema(),
    nfmToDoc(markdown),
    doc.getXmlFragment("default"),
  );
  return doc;
}

function copyOf(doc: Y.Doc) {
  const copy = new Y.Doc();
  Y.applyUpdate(copy, Y.encodeStateAsUpdate(doc));
  return copy;
}

function bodyOf(doc: Y.Doc) {
  const copy = copyOf(doc);
  const live = materializeLiveBody(copy);
  copy.destroy();
  if (live.kind !== "body") throw new Error(`live copy is ${live.kind}`);
  return live.markdown;
}

function suggestion(before: string, find: string, replace: string) {
  const start = before.indexOf(find);
  if (start < 0) throw new Error(`"${find}" is not in the page`);
  const [operation] = markdownSuggestionOperationsForFindReplace({
    before,
    find,
    replace,
    start,
  });
  return operation!;
}

function accept(
  doc: Y.Doc,
  operation: ReturnType<typeof suggestion>,
): void | ApplySuggestionRefusal {
  return applySuggestionEdit(doc, "default", {
    steps: [{ operation, acceptedSiblingRanges: [] }],
  });
}

/** Runs the edit on a worker's copy and returns the update it produced. */
function acceptElsewhere(doc: Y.Doc, operation: ReturnType<typeof suggestion>) {
  const worker = copyOf(doc);
  const base = Y.encodeStateVector(worker);
  const result = accept(worker, operation);
  if (result) throw new Error(`refused: ${JSON.stringify(result)}`);
  const update = Y.encodeStateAsUpdate(worker, base);
  worker.destroy();
  return update;
}

describe("applySuggestionEdit", () => {
  const page = [
    "# Plan",
    "",
    "The first paragraph sets the scene.",
    "",
    "The budget is $60 for the team.",
    "",
    "A closing paragraph sits here.",
  ].join("\n");

  it("applies exactly the suggestion's change and keeps every other block's element", () => {
    const doc = seededDoc(page);
    const body = bodyOf(doc);
    const before = doc.getXmlFragment("default").toArray();
    expect(
      accept(doc, suggestion(body, "sets the scene", "opens")),
    ).toBeUndefined();
    expect(bodyOf(doc)).toBe(body.replace("sets the scene", "opens"));
    const after = doc.getXmlFragment("default").toArray();
    expect(after).toHaveLength(before.length);
    // Every block keeps its element; the edited paragraph is changed in place.
    after.forEach((element, index) => expect(element).toBe(before[index]));
  });

  it("places the change on the live text, keeping edits the stored copy has not seen", () => {
    const doc = seededDoc(page);
    const operation = suggestion(bodyOf(doc), "sets the scene", "opens");
    // A tab types in another block after the suggestion was made.
    const peer = copyOf(doc);
    const closing = peer.getXmlFragment("default").get(3) as Y.XmlElement;
    (closing.get(0) as Y.XmlText).insert(0, "Unsaved typing. ");
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(peer, Y.encodeStateVector(doc)));

    expect(accept(doc, operation)).toBeUndefined();
    const body = bodyOf(doc);
    expect(body).toContain("The first paragraph opens.");
    expect(body).toContain("Unsaved typing. A closing paragraph sits here.");
  });

  it("merges with a concurrent edit inside the same block", () => {
    const doc = seededDoc(page);
    const update = acceptElsewhere(doc, suggestion(bodyOf(doc), "$60", "$75"));
    const peer = copyOf(doc);
    const budget = peer.getXmlFragment("default").get(2) as Y.XmlElement;
    const text = budget.get(0) as Y.XmlText;
    text.insert(text.length, " Approved.");
    Y.applyUpdate(peer, update);
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(peer, Y.encodeStateVector(doc)));
    expect(bodyOf(doc)).toBe(bodyOf(peer));
    expect(bodyOf(doc)).toContain("$75 for the team. Approved.");
  });

  it("deletes the paragraph the suggestion names when another one reads the same", () => {
    const doc = seededDoc("Repeat.\n\nRepeat.\n\nTail.");
    const body = bodyOf(doc);
    expect(body).toBe("Repeat.\nRepeat.\nTail.");
    const update = acceptElsewhere(doc, suggestion(body, "Repeat.\n", ""));
    // A tab types in the second paragraph, which the suggestion keeps.
    const peer = copyOf(doc);
    const second = peer.getXmlFragment("default").get(1) as Y.XmlElement;
    (second.get(0) as Y.XmlText).insert(7, " Approved.");
    Y.applyUpdate(peer, update);
    expect(bodyOf(peer)).toBe("Repeat. Approved.\nTail.");
  });

  it("adds a paragraph where the suggestion puts it when the one beside it reads the same", () => {
    const doc = seededDoc("Repeat.\n\nTail.");
    const body = bodyOf(doc);
    expect(body).toBe("Repeat.\nTail.");
    const update = acceptElsewhere(doc, {
      ordinal: 0,
      kind: "insert_text",
      targetId: "body",
      before: { markdown: body, changedText: "" },
      after: { markdown: `Repeat.\n${body}`, changedText: "Repeat.\n" },
      anchor: { from: 0, to: 0, prefix: "", suffix: body },
      schemaVersion: 1,
    });
    // A tab types in the original paragraph, which now comes second.
    const peer = copyOf(doc);
    const original = peer.getXmlFragment("default").get(0) as Y.XmlElement;
    (original.get(0) as Y.XmlText).insert(7, " Approved.");
    Y.applyUpdate(peer, update);
    expect(bodyOf(peer)).toBe("Repeat.\nRepeat. Approved.\nTail.");
  });

  it("deletes the list item the suggestion names when another one reads the same", () => {
    const doc = seededDoc("- Repeat.\n- Repeat.\n- Tail.");
    const body = bodyOf(doc);
    expect(body).toBe("- Repeat.\n- Repeat.\n- Tail.");
    const update = acceptElsewhere(doc, suggestion(body, "- Repeat.\n", ""));
    // A tab types in the second item, which the suggestion keeps.
    const peer = copyOf(doc);
    const list = peer.getXmlFragment("default").get(0) as Y.XmlElement;
    const item = list.get(1) as Y.XmlElement;
    ((item.get(0) as Y.XmlElement).get(0) as Y.XmlText).insert(7, " Approved.");
    Y.applyUpdate(peer, update);
    expect(bodyOf(peer)).toBe("- Repeat. Approved.\n- Tail.");
  });

  it("adds a block between two others without touching them", () => {
    const doc = seededDoc(page);
    const body = bodyOf(doc);
    const before = doc.getXmlFragment("default").toArray();
    expect(
      accept(
        doc,
        suggestion(body, "The budget is", "A new paragraph.\nThe budget is"),
      ),
    ).toBeUndefined();
    expect(bodyOf(doc)).toBe(
      body.replace("The budget is", "A new paragraph.\nThe budget is"),
    );
    const after = doc.getXmlFragment("default").toArray();
    expect(after).toHaveLength(before.length + 1);
    expect(after[0]).toBe(before[0]);
    expect(after[1]).toBe(before[1]);
    expect(after[after.length - 1]).toBe(before[before.length - 1]);
  });

  it("keeps a toggle's rich title when it changes the block after it", () => {
    const doc = seededDoc(
      [
        '<details markdown="1">',
        "<summary>**Plan** for today</summary>",
        "\tBody",
        "</details>",
        "The budget is $60.",
      ].join("\n"),
    );
    const body = bodyOf(doc);
    const [toggle] = doc.getXmlFragment("default").toArray() as Y.XmlElement[];
    expect(accept(doc, suggestion(body, "$60", "$75"))).toBeUndefined();
    expect(bodyOf(doc)).toBe(body.replace("$60", "$75"));
    expect(doc.getXmlFragment("default").get(0)).toBe(toggle);
    expect((toggle!.get(0) as Y.XmlElement).nodeName).toBe(
      "notionToggleSummary",
    );
  });

  it("refuses to replace text a second time once the replaced text is gone", () => {
    const doc = seededDoc(page);
    const operation = suggestion(bodyOf(doc), "sets the scene", "opens");
    expect(accept(doc, operation)).toBeUndefined();
    const state = Y.encodeStateAsUpdate(doc);
    expect(accept(doc, operation)).toEqual({
      kind: "refused",
      reason: "suggestion_stale",
      detail: "step 0",
    });
    expect(Y.encodeStateAsUpdate(doc)).toEqual(state);
  });

  it("refuses a suggestion whose text is gone and leaves the page alone", () => {
    const doc = seededDoc(page);
    const operation = suggestion(bodyOf(doc), "sets the scene", "opens");
    const first = doc.getXmlFragment("default").get(1) as Y.XmlElement;
    const text = first.get(0) as Y.XmlText;
    text.delete(0, text.length);
    text.insert(0, "Rewritten entirely.");
    const state = Y.encodeStateAsUpdate(doc);
    expect(accept(doc, operation)).toEqual({
      kind: "refused",
      reason: "suggestion_stale",
      detail: "step 0",
    });
    expect(Y.encodeStateAsUpdate(doc)).toEqual(state);
  });

  it("refuses a change to a structure suggestions cannot review", () => {
    const doc = seededDoc("Intro.\n\n| A | B |\n| --- | --- |\n| one | two |");
    const body = bodyOf(doc);
    const row = "<tr>\n<td>one</td>\n<td>two</td>\n</tr>";
    expect(body).toContain(row);
    const state = Y.encodeStateAsUpdate(doc);
    const addedRow = row.replace("one", "three").replace("two", "four");
    expect(
      accept(doc, suggestion(body, row, `${row}\n${addedRow}`)),
    ).toMatchObject({
      kind: "refused",
      reason: "suggestion_structure_unsupported",
    });
    expect(Y.encodeStateAsUpdate(doc)).toEqual(state);
  });

  it("refuses a page with an inline database", () => {
    const doc = seededDoc(
      'Intro.\n\n<InlineDatabase databaseId="db-1" databaseDocumentId="doc-db-1" ownerBlockId="block-1" />',
    );
    const body = bodyOf(doc);
    expect(body).toContain("<InlineDatabase");
    expect(accept(doc, suggestion(body, "Intro", "Opening"))).toMatchObject({
      kind: "refused",
      reason: "suggestion_body_unavailable",
    });
  });

  it("refuses a field other than the page body", () => {
    const doc = seededDoc("Intro.");
    const operation = suggestion(bodyOf(doc), "Intro", "Opening");
    expect(
      applySuggestionEdit(doc, "other", {
        steps: [{ operation, acceptedSiblingRanges: [] }],
      }),
    ).toMatchObject({ kind: "refused", reason: "suggestion_unmappable" });
  });

  it("accepts a proposal's members together, each on the text the ones before it left", () => {
    const doc = seededDoc(page);
    const body = bodyOf(doc);
    const find = "first paragraph sets the scene";
    const replace = "opening paragraph sets the whole scene";
    const operations = markdownSuggestionOperationsForFindReplace({
      before: body,
      find,
      replace,
      start: body.indexOf(find),
    });
    expect(operations.length).toBeGreaterThan(1);
    const before = doc.getXmlFragment("default").toArray();
    expect(
      applySuggestionEdit(doc, "default", {
        steps: operations.map((operation, index) => ({
          operation,
          // Accept passes the members it accepted before this one.
          acceptedSiblingRanges: operations.slice(0, index).map((sibling) => {
            const { from, to } = operationAnchor(sibling);
            return { from, to };
          }),
        })),
      }),
    ).toBeUndefined();
    expect(bodyOf(doc)).toBe(body.replace(find, replace));
    const after = doc.getXmlFragment("default").toArray();
    after.forEach((element, index) => expect(element).toBe(before[index]));
  });

  it("refuses a proposal whose later member no longer places, leaving the page alone", () => {
    const doc = seededDoc(page);
    const body = bodyOf(doc);
    const state = Y.encodeStateAsUpdate(doc);
    expect(
      applySuggestionEdit(doc, "default", {
        steps: [
          {
            operation: suggestion(body, "sets the scene", "opens"),
            acceptedSiblingRanges: [],
          },
          {
            operation: suggestion(
              body.replace("closing", "final"),
              "final",
              "last",
            ),
            acceptedSiblingRanges: [],
          },
        ],
      }),
    ).toEqual({
      kind: "refused",
      reason: "suggestion_stale",
      detail: "step 1",
    });
    expect(Y.encodeStateAsUpdate(doc)).toEqual(state);
  });

  it("places each piece of an agent's edit on a page saved without its blank lines", () => {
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
        find: "which regions to test, and who reviews the benchmark.",
        replace:
          "\n\t- **Regions.** Which three should we test?\n\t- **Benchmark.** Who reviews it?",
      },
      {
        find: "whether to feature request signing, and in which piece; which plan includes the retry hooks we'd use; whether the vendor's test tool can point at our host; and the vendor's technical reviewer.",
        replace:
          "\n\t- **Request signing.** Would the vendor like to show that, and in which article?\n\t- **Retries.** Which vendor plan includes them?\n\t- **Testing.** Can its test tool point at our host?\n\t- **Reviewer.** Who should check the vendor claims?",
      },
    ];
    const operations = rewrites.flatMap(({ find, replace }) =>
      markdownSuggestionOperationsForFindReplace({
        before: written,
        find,
        replace,
        start: written.indexOf(find),
      }),
    );
    const doc = seededDoc(written);
    expect(bodyOf(doc)).toBe(canonicalizeNfm(written));
    expect(bodyOf(doc)).not.toBe(written);
    const accepted: AcceptedSiblingRange[] = [];
    for (const operation of operations) {
      expect(
        applySuggestionEdit(doc, "default", {
          steps: [{ operation, acceptedSiblingRanges: [...accepted] }],
        }),
      ).toBeUndefined();
      const { from, to } = operationAnchor(operation);
      accepted.push({ from, to, text: operation.after.changedText });
    }
    expect(bodyOf(doc)).toBe(
      canonicalizeNfm(
        rewrites.reduce(
          (text, { find, replace }) => text.replace(find, replace),
          written,
        ),
      ),
    );
  });

  describe("on pages an agent wrote", () => {
    // Each page as an agent sends it, and a change to make in its live text.
    const fixtures: Array<{
      name: string;
      page: string;
      find: string;
      replace: string;
    }> = [
      {
        name: "an escaped underscore",
        page: "Run snake\\_case\\_name first.\n\nThen the rest.",
        find: "first",
        replace: "last",
      },
      {
        name: "underscore bold",
        page: "Keep __bold words__ here.\n\nThen the rest.",
        find: "here",
        replace: "there",
      },
      {
        name: "a dollar amount",
        page: "It costs $60 today.\n\nThen the rest.",
        find: "today",
        replace: "now",
      },
      {
        name: "table cells with edge spaces",
        page: "Intro.\n\n|  Name  | Cost |\n| --- | --- |\n|  Tea  | $60 |\n\nThen the rest.",
        find: "Intro",
        replace: "Opening",
      },
      {
        name: "blank lines",
        page: "First.\n\n\n\nSecond.\n\n\nThird.",
        find: "Second",
        replace: "Middle",
      },
    ];

    for (const fixture of fixtures) {
      it.each([false, true])(
        `accepts on ${fixture.name} and leaves the other blocks alone (empty final line %s)`,
        (trailing) => {
          const doc = seededDoc(fixture.page);
          if (trailing) {
            const fragment = doc.getXmlFragment("default");
            fragment.insert(fragment.length, [new Y.XmlElement("paragraph")]);
          }
          const body = bodyOf(doc);
          const before = doc.getXmlFragment("default").toArray();
          expect(
            accept(doc, suggestion(body, fixture.find, fixture.replace)),
          ).toBeUndefined();
          expect(bodyOf(doc)).toBe(body.replace(fixture.find, fixture.replace));
          const after = doc.getXmlFragment("default").toArray();
          expect(after).toHaveLength(before.length);
          after.forEach((element, index) =>
            expect(element).toBe(before[index]),
          );
        },
      );
    }
  });

  it("accepts a suggestion into an empty cell of a resized table with a trailing empty paragraph and preserves colwidth", () => {
    const tablePage = [
      "Opening words of the page.",
      "",
      "| Name | Status |",
      "| --- | --- |",
      "| Alpha |  |",
      "| Beta |  |",
    ].join("\n");
    const doc = seededDoc(tablePage);
    const fragment = doc.getXmlFragment("default");
    const table = fragment.get(1) as Y.XmlElement;
    // Simulate column resize (`colwidth: [180]`) and TipTap's trailing empty paragraph.
    doc.transact(() => {
      for (const row of table.toArray()) {
        if (!(row instanceof Y.XmlElement)) continue;
        for (const cell of row.toArray()) {
          if (cell instanceof Y.XmlElement) {
            cell.setAttribute("colwidth", [180] as unknown as string);
          }
        }
      }
      fragment.insert(fragment.length, [new Y.XmlElement("paragraph")]);
    });
    const trailingBefore = fragment.get(fragment.length - 1);
    const alphaRowBefore = table.get(1);

    const peer = new Y.Doc();
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(doc));

    const body = bodyOf(doc);
    const find = "<tr>\n<td>Beta</td>\n<td></td>\n</tr>";
    const replace = "<tr>\n<td>Beta</td>\n<td>Shipped</td>\n</tr>";
    expect(body).toContain(find);

    const sv = Y.encodeStateVector(doc);
    expect(accept(doc, suggestion(body, find, replace))).toBeUndefined();
    const update = Y.encodeStateAsUpdate(doc, sv);
    Y.applyUpdate(peer, update);

    expect(bodyOf(doc)).toContain("<td>Shipped</td>");
    expect(bodyOf(peer)).toBe(bodyOf(doc));
    expect(fragment.get(fragment.length - 1)).toBe(trailingBefore);
    expect(table.get(1)).toBe(alphaRowBefore);

    // Every table cell & header keeps its resized colwidth.
    let cellCount = 0;
    for (const row of table.toArray()) {
      if (!(row instanceof Y.XmlElement)) continue;
      for (const cell of row.toArray()) {
        if (!(cell instanceof Y.XmlElement)) continue;
        cellCount += 1;
        expect(cell.getAttribute("colwidth")).toEqual([180]);
      }
    }
    expect(cellCount).toBe(6);

    // Accepting a plain-paragraph suggestion on the same page with trailing filler also works.
    const body2 = bodyOf(doc);
    expect(
      accept(doc, suggestion(body2, "Opening words", "Updated opening")),
    ).toBeUndefined();
    expect(bodyOf(doc)).toContain("Updated opening of the page.");
    expect(bodyOf(doc)).toContain("<td>Shipped</td>");

    peer.destroy();
  });
});
