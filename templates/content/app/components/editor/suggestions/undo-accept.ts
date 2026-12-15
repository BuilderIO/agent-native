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

export interface RedoableAccept {
  key: string;
  documentId: string;
  pieces: readonly AcceptedPiece[];
  position: string;
}

export function forgetRedo(
  redos: readonly RedoableAccept[],
  key: string,
): RedoableAccept[] {
  return redos.filter((redo) => redo.key !== key);
}

export function rememberRedo(
  redos: readonly RedoableAccept[],
  redo: RedoableAccept,
  positionBeforeUndo: string | null,
): RedoableAccept[] {
  const earlier = redos.find(
    ({ key, position }) => key === redo.key && position === positionBeforeUndo,
  );
  const whole = earlier
    ? { ...redo, pieces: [...redo.pieces, ...earlier.pieces] }
    : redo;
  return [...forgetRedo(redos, redo.key), whole].slice(-REMEMBERED_ACCEPTS);
}

export function forgetPageRedos(
  redos: readonly RedoableAccept[],
  documentId: string,
): RedoableAccept[] {
  return redos.filter((redo) => redo.documentId !== documentId);
}

export type RedoAfterUndo =
  | { kind: "history" }
  | { kind: "accept"; redo: RedoableAccept };

export function redoAfterUndo(
  redos: readonly RedoableAccept[],
  documentId: string,
  position: string,
): RedoAfterUndo {
  const newest = redos.filter((redo) => redo.documentId === documentId).pop();
  if (!newest || newest.position !== position) return { kind: "history" };
  return { kind: "accept", redo: newest };
}

export function redoMembers<
  Suggestion extends AcceptedPiece & {
    status: string;
    proposalId?: string | null;
  },
>(
  redo: RedoableAccept,
  suggestions: readonly Suggestion[],
): Suggestion[] | null {
  const members: Suggestion[] = [];
  for (const piece of redo.pieces) {
    const current = suggestions.find(({ id }) => id === piece.id);
    if (current?.status !== "pending" || current.revision !== piece.revision)
      return null;
    members.push(current);
  }
  const listed: readonly (Suggestion | undefined)[] = members;
  const first = listed[0];
  if (!first) return null;
  const { proposalId } = first;
  if (
    members.length > 1 &&
    (!proposalId || members.some((member) => member.proposalId !== proposalId))
  )
    return null;
  return members;
}
