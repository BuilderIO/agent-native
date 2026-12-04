import { describe, expect, it } from "vitest";

import {
  forgetAccept,
  rememberAccept,
  settleAccept,
  undoAfterAccept,
  type UndoableAccept,
} from "./undo-accept";

const typed = { step: "typed before the accept" };
const typedSince = { step: "typed after the accept" };

function accept(
  key: string,
  marker: unknown,
  overrides: Partial<UndoableAccept> = {},
): UndoableAccept {
  return {
    key,
    documentId: "page-a",
    suggestionIds: [`${key}-suggestion`],
    marker,
    saving: false,
    ...overrides,
  };
}

describe("Ctrl+Z after Accept", () => {
  it("undoes the newest accept while nothing was typed since", () => {
    const accepts = [accept("first", typed)];
    expect(undoAfterAccept(accepts, "page-a", typed)).toEqual({
      kind: "reopen",
      accept: accepts[0],
    });
  });

  it("leaves typing since the accept to the editor, then undoes the accept", () => {
    const accepts = [accept("first", typed)];
    expect(undoAfterAccept(accepts, "page-a", typedSince)).toEqual({
      kind: "history",
    });
    expect(undoAfterAccept(accepts, "page-a", typed).kind).toBe("reopen");
  });

  it("undoes accepts newest first, with typing between them in turn", () => {
    let accepts = [accept("first", typed), accept("second", typedSince)];
    expect(undoAfterAccept(accepts, "page-a", typedSince)).toMatchObject({
      kind: "reopen",
      accept: { key: "second" },
    });
    accepts = forgetAccept(accepts, "second");
    expect(undoAfterAccept(accepts, "page-a", typedSince).kind).toBe("history");
    expect(undoAfterAccept(accepts, "page-a", typed)).toMatchObject({
      kind: "reopen",
      accept: { key: "first" },
    });
  });

  it("waits for an accept that's still saving instead of undoing older typing", () => {
    const accepts = [accept("first", typed, { saving: true })];
    expect(undoAfterAccept(accepts, "page-a", typed)).toEqual({
      kind: "wait",
    });
  });

  it("uses the marker read once the accept shows, and drops one that accepted nothing", () => {
    let accepts = [accept("first", typed, { saving: true })];
    accepts = settleAccept(accepts, "first", ["saved-id"], typedSince);
    expect(accepts).toEqual([
      accept("first", typedSince, { suggestionIds: ["saved-id"] }),
    ]);
    expect(settleAccept(accepts, "first", [])).toEqual([]);
  });

  it("ignores accepts on other pages, and an editor with no history yet", () => {
    const accepts = [accept("first", 0, { documentId: "page-b" })];
    expect(undoAfterAccept(accepts, "page-a", 0).kind).toBe("history");
    expect(undoAfterAccept([], "page-a", null).kind).toBe("history");
  });

  it("remembers only the newest accepts", () => {
    let accepts: UndoableAccept[] = [];
    for (let index = 0; index < 25; index += 1)
      accepts = rememberAccept(accepts, accept(`accept-${index}`, index));
    expect(accepts).toHaveLength(20);
    expect(accepts.map((remembered) => remembered.key).slice(0, 1)).toEqual([
      "accept-5",
    ]);
  });
});
