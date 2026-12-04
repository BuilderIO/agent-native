import { describe, expect, it } from "vitest";

import {
  acceptedPieces,
  forgetAccept,
  rememberAccept,
  reopenFailureIsFinal,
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
    pieces: [{ id: `${key}-suggestion`, revision: 1 }],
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
    const saved = [{ id: "saved-id", revision: 2 }];
    accepts = settleAccept(accepts, "first", saved, typedSince);
    expect(accepts).toEqual([accept("first", typedSince, { pieces: saved })]);
    expect(settleAccept(accepts, "first", [])).toEqual([]);
  });

  it("keeps the pieces an undo didn't reach, in place, for the next Ctrl+Z", () => {
    const pieces = [
      { id: "a", revision: 1 },
      { id: "b", revision: 1 },
    ];
    let accepts = [
      accept("first", typed, { pieces }),
      accept("second", typedSince),
    ];
    accepts = settleAccept(accepts, "first", pieces.slice(0, 1));
    expect(accepts).toEqual([
      accept("first", typed, { pieces: pieces.slice(0, 1) }),
      accept("second", typedSince),
    ]);
  });

  it("ignores accepts on other pages, and an editor with no history yet", () => {
    const accepts = [accept("first", 0, { documentId: "page-b" })];
    expect(undoAfterAccept(accepts, "page-a", 0).kind).toBe("history");
    expect(undoAfterAccept([], "page-a", null).kind).toBe("history");
  });

  it("remembers each accepted piece at the revision it was accepted", () => {
    expect(
      acceptedPieces([
        { id: "a", revision: 3, status: "accepted" },
        { id: "b", revision: 1, status: "pending" },
      ]),
    ).toEqual([{ id: "a", revision: 3 }]);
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

  it("forgets an accept only when its undo was refused for good", () => {
    const failure = (status?: number, errorCode?: string) =>
      Object.assign(new Error("reopen failed"), { status, errorCode });
    for (const final of [
      failure(409, "suggestion_stale"),
      failure(409, "suggestion_not_accepted"),
      failure(409, "suggestion_reopen_unavailable"),
      failure(422, "suggestion_reopen_unavailable"),
      failure(403, "forbidden"),
      failure(404),
    ])
      expect(reopenFailureIsFinal(final)).toBe(true);
    for (const passing of [
      failure(409, "suggestion_conflict"),
      failure(409, "DOCUMENT_METADATA_SCOPE_CHANGED"),
      failure(409),
      failure(429),
      failure(500),
      failure(503),
      failure(),
      new TypeError("Failed to fetch"),
      undefined,
    ])
      expect(reopenFailureIsFinal(passing)).toBe(false);
  });
});
