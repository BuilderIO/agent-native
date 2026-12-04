export interface UndoableAccept {
  key: string;
  documentId: string;
  suggestionIds: readonly string[];
  marker: unknown;
  saving: boolean;
}

const REMEMBERED_ACCEPTS = 20;

export function rememberAccept(
  accepts: readonly UndoableAccept[],
  accept: UndoableAccept,
): UndoableAccept[] {
  return [...accepts, accept].slice(-REMEMBERED_ACCEPTS);
}

export function settleAccept(
  accepts: readonly UndoableAccept[],
  key: string,
  acceptedIds: readonly string[],
  marker?: unknown,
): UndoableAccept[] {
  if (!acceptedIds.length)
    return accepts.filter((accept) => accept.key !== key);
  return accepts.map((accept) =>
    accept.key === key
      ? {
          ...accept,
          suggestionIds: acceptedIds,
          saving: false,
          ...(marker === undefined ? {} : { marker }),
        }
      : accept,
  );
}

export function forgetAccept(
  accepts: readonly UndoableAccept[],
  key: string,
): UndoableAccept[] {
  return accepts.filter((accept) => accept.key !== key);
}

export type UndoAfterAccept =
  | { kind: "history" }
  | { kind: "wait" }
  | { kind: "reopen"; accept: UndoableAccept };

export function undoAfterAccept(
  accepts: readonly UndoableAccept[],
  documentId: string,
  marker: unknown,
): UndoAfterAccept {
  const newest = accepts
    .filter((accept) => accept.documentId === documentId)
    .pop();
  if (!newest || newest.marker !== marker) return { kind: "history" };
  return newest.saving ? { kind: "wait" } : { kind: "reopen", accept: newest };
}
