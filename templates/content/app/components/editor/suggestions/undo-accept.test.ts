import { describe, expect, it } from "vitest";

import {
  acceptedPieces,
  forgetAccept,
  forgetPageRedos,
  forgetRedo,
  redoAfterUndo,
  redoMembers,
  rememberAccept,
  rememberRedo,
  reopenFailureIsFinal,
  settleAccept,
  undoAfterAccept,
  type RedoableAccept,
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

const atUndo = "1:0:2:0";
const typedAfterUndo = "1:1:3:0";

function redo(
  key: string,
  position: string,
  overrides: Partial<RedoableAccept> = {},
): RedoableAccept {
  return {
    key,
    documentId: "page-a",
    pieces: [{ id: `${key}-suggestion`, revision: 2 }],
    position,
    ...overrides,
  };
}

function reopened(
  id: string,
  overrides: Partial<{
    revision: number;
    status: string;
    proposalId: string | null;
  }> = {},
) {
  return { id, revision: 2, status: "pending", proposalId: null, ...overrides };
}

describe("Redo after Ctrl+Z took back an Accept", () => {
  it("accepts the undone suggestion again while the editor's history is where the undo left it", () => {
    const redos = [redo("first", atUndo)];
    expect(redoAfterUndo(redos, "page-a", atUndo)).toEqual({
      kind: "accept",
      redo: redos[0],
    });
  });

  it("leaves typing since the undo to the editor's own redo", () => {
    const redos = [redo("first", atUndo)];
    expect(redoAfterUndo(redos, "page-a", typedAfterUndo)).toEqual({
      kind: "history",
    });
  });

  it("redoes the newest undo first, then the one before it", () => {
    let redos = [redo("first", atUndo), redo("second", atUndo)];
    expect(redoAfterUndo(redos, "page-a", atUndo)).toMatchObject({
      kind: "accept",
      redo: { key: "second" },
    });
    redos = forgetRedo(redos, "second");
    expect(redoAfterUndo(redos, "page-a", atUndo)).toMatchObject({
      kind: "accept",
      redo: { key: "first" },
    });
    redos = forgetRedo(redos, "first");
    expect(redoAfterUndo(redos, "page-a", atUndo).kind).toBe("history");
  });

  it("ignores undos on other pages, and forgets a page's when it decides again", () => {
    const redos = [
      redo("first", atUndo),
      redo("second", atUndo, { documentId: "page-b" }),
    ];
    expect(redoAfterUndo(redos, "page-a", atUndo)).toMatchObject({
      kind: "accept",
      redo: { key: "first" },
    });
    expect(redoAfterUndo(redos.slice(1), "page-a", atUndo).kind).toBe(
      "history",
    );
    expect(forgetPageRedos(redos, "page-a")).toEqual([redos[1]]);
    expect(redoAfterUndo([], "page-a", atUndo).kind).toBe("history");
  });

  it("keeps a group whose undo was retried as one redo, in the order it was accepted", () => {
    const a = { id: "a", revision: 2 };
    const b = { id: "b", revision: 2 };
    let redos = rememberRedo([], redo("group", atUndo, { pieces: [b] }), null);
    redos = rememberRedo(redos, redo("other", atUndo), atUndo);
    redos = rememberRedo(redos, redo("group", atUndo, { pieces: [a] }), atUndo);
    expect(redos).toEqual([
      redo("other", atUndo),
      redo("group", atUndo, { pieces: [a, b] }),
    ]);
    redos = forgetRedo(redos, "group");
    expect(redos).toEqual([redo("other", atUndo)]);
  });

  it("drops the first part of a retried undo once history moved on before the retry", () => {
    const a = { id: "a", revision: 2 };
    const b = { id: "b", revision: 2 };
    let redos = rememberRedo([], redo("group", atUndo, { pieces: [b] }), null);
    redos = rememberRedo(
      redos,
      redo("group", "1:2:2:0", { pieces: [a] }),
      typedAfterUndo,
    );
    expect(redos).toEqual([redo("group", "1:2:2:0", { pieces: [a] })]);
  });

  it("remembers only the newest undos", () => {
    let redos: RedoableAccept[] = [];
    for (let index = 0; index < 25; index += 1)
      redos = rememberRedo(redos, redo(`undo-${index}`, `${index}`), null);
    expect(redos).toHaveLength(20);
    expect(redos.map(({ key }) => key).slice(0, 2)).toEqual([
      "undo-5",
      "undo-6",
    ]);
  });

  it("accepts the suggestion as the undo left it", () => {
    const current = reopened("first-suggestion");
    expect(
      redoMembers(redo("first", atUndo), [reopened("other"), current]),
    ).toEqual([current]);
  });

  it("refuses a suggestion edited, decided or gone since the undo", () => {
    const undone = redo("first", atUndo);
    for (const since of [
      [reopened("first-suggestion", { revision: 3 })],
      [reopened("first-suggestion", { status: "accepted" })],
      [reopened("first-suggestion", { status: "rejected" })],
      [],
    ])
      expect(redoMembers(undone, since)).toBeNull();
    expect(redoMembers(redo("empty", atUndo, { pieces: [] }), [])).toBeNull();
  });

  it("accepts a group again as one group in its own order, or not at all", () => {
    const undone = redo("group", atUndo, {
      pieces: [
        { id: "a", revision: 2 },
        { id: "b", revision: 2 },
      ],
    });
    const a = reopened("a", { proposalId: "proposal" });
    const b = reopened("b", { proposalId: "proposal" });
    expect(redoMembers(undone, [b, a])).toEqual([a, b]);
    expect(redoMembers(undone, [a, { ...b, status: "rejected" }])).toBeNull();
    expect(redoMembers(undone, [a, { ...b, proposalId: "other" }])).toBeNull();
    expect(
      redoMembers(undone, [
        { ...a, proposalId: null },
        { ...b, proposalId: null },
      ]),
    ).toBeNull();
  });
});
