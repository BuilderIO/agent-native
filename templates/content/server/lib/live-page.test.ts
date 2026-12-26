import { describe, expect, it } from "vitest";
import * as Y from "yjs";

import { liveCopyHeldSnapshot } from "./live-page.js";

function docOf(...lines: string[]) {
  const doc = new Y.Doc();
  doc.getXmlFragment("default").insert(
    0,
    lines.map((line) => {
      const paragraph = new Y.XmlElement("paragraph");
      paragraph.insert(0, [new Y.XmlText(line)]);
      return paragraph;
    }),
  );
  return doc;
}

const copyOf = (doc: Y.Doc) => {
  const copy = new Y.Doc();
  Y.applyUpdate(copy, Y.encodeStateAsUpdate(doc));
  return copy;
};
const lineOf = (doc: Y.Doc, index: number) => {
  const paragraph = doc.getXmlFragment("default").get(index);
  if (!(paragraph instanceof Y.XmlElement)) throw new Error("no paragraph");
  const text = paragraph.get(0);
  if (!(text instanceof Y.XmlText)) throw new Error("no text");
  return text;
};
const held = (live: Y.Doc, editor: Y.Doc, body: string) =>
  liveCopyHeldSnapshot(
    Y.encodeStateAsUpdate(live),
    Y.encodeSnapshot(Y.snapshot(editor)),
    body,
  );

describe("a snapshot of the editor's own doc", () => {
  it("counts when the live copy reads the same", () => {
    const editor = docOf("Plan", "Budget");
    expect(held(copyOf(editor), editor, "Plan\nBudget")).toBe(true);
  });

  it("counts when others typed on in the live copy", () => {
    const editor = docOf("Plan", "Budget");
    const live = copyOf(editor);
    lineOf(live, 0).insert(4, " today");
    expect(held(live, editor, "Plan\nBudget")).toBe(true);
    expect(held(live, editor, "Plan today\nBudget")).toBe(false);
  });

  it("counts when others took words or a whole line out since", () => {
    const editor = docOf("Plan for today", "Budget", "End");
    const live = copyOf(editor);
    lineOf(live, 0).delete(4, 4);
    live.getXmlFragment("default").delete(1, 1);
    expect(held(live, editor, "Plan for today\nBudget\nEnd")).toBe(true);
  });

  it("counts when others replaced every line since", () => {
    const editor = docOf("Plan", "Budget");
    const live = copyOf(editor);
    const body = live.getXmlFragment("default");
    body.delete(0, 2);
    expect(held(live, editor, "Plan\nBudget")).toBe(true);
  });

  it("doesn't count when the text isn't the one the doc held", () => {
    const editor = docOf("Plan for today", "Budget");
    const live = copyOf(editor);
    expect(held(live, editor, "Plan for today, too\nBudget")).toBe(false);
    lineOf(live, 0).delete(4, 4);
    expect(held(live, editor, "Plan for tomorrow\nBudget")).toBe(false);
  });

  it("doesn't count when the live copy lacks the editor's typing or deletion", () => {
    const editor = docOf("Plan today", "Budget");
    const live = copyOf(editor);
    lineOf(editor, 1).insert(6, " approved");
    expect(held(live, editor, "Plan today\nBudget approved")).toBe(false);
    const other = copyOf(live);
    lineOf(other, 0).delete(4, 6);
    expect(held(live, other, "Plan\nBudget")).toBe(false);
  });

  it("proves nothing when it can't be read", () => {
    const editor = docOf("Plan");
    expect(
      liveCopyHeldSnapshot(
        Y.encodeStateAsUpdate(editor),
        new Uint8Array([255, 255, 255]),
        "Plan",
      ),
    ).toBe(false);
  });
});
