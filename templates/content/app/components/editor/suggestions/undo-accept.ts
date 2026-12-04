export interface AcceptedPiece {
  id: string;
  revision: number;
}

export interface UndoableAccept {
  key: string;
  documentId: string;
  pieces: readonly AcceptedPiece[];
  marker: unknown;
  saving: boolean;
}

const REMEMBERED_ACCEPTS = 20;

const FINAL_REOPEN_CONFLICTS: ReadonlySet<unknown> = new Set([
  "suggestion_stale",
  "suggestion_not_accepted",
  "suggestion_reopen_unavailable",
  "idempotency_conflict",
]);

export function reopenFailureIsFinal(error: unknown): boolean {
  const { status, errorCode } =
    (error as { status?: unknown; errorCode?: unknown } | null) ?? {};
  if (typeof status !== "number" || status >= 500 || status === 429)
    return false;
  return status !== 409 || FINAL_REOPEN_CONFLICTS.has(errorCode);
}

export function acceptedPieces(
  suggestions: readonly (AcceptedPiece & { status: string })[],
): AcceptedPiece[] {
  return suggestions
    .filter((suggestion) => suggestion.status === "accepted")
    .map(({ id, revision }) => ({ id, revision }));
}

export function rememberAccept(
  accepts: readonly UndoableAccept[],
  accept: UndoableAccept,
): UndoableAccept[] {
  return [...accepts, accept].slice(-REMEMBERED_ACCEPTS);
}

export function settleAccept(
  accepts: readonly UndoableAccept[],
  key: string,
  pieces: readonly AcceptedPiece[],
  marker?: unknown,
): UndoableAccept[] {
  if (!pieces.length) return accepts.filter((accept) => accept.key !== key);
  return accepts.map((accept) =>
    accept.key === key
      ? {
          ...accept,
          pieces,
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
