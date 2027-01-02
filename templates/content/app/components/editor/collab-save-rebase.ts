import { liveHoldsServerMergedChanges } from "@shared/document-intent-merge";
import { canonicalizeNfm, docToNfm, nfmToDoc } from "@shared/nfm";

export type RebaseDivergedPeerEditResult =
  | { status: "rebased"; content: string }
  | { status: "conflict" };

function onlyInsertsText(before: string, after: string): boolean {
  if (after.length < before.length) return false;
  let kept = 0;
  for (let at = 0; at < after.length && kept < before.length; at += 1) {
    if (after[at] === before[kept]) kept += 1;
  }
  return kept === before.length;
}

/**
 * Checks whether a local edit authored on top of a live peer Yjs snapshot
 * (`localOrigin`) can be sent directly against the server's latest fetched
 * document (`freshContent`) without fabricating a synthetic merged body.
 *
 * Only two cases are exact and lossless:
 * 1. `freshContent === localOrigin`: the peer's Yjs edit already landed on SQL
 *    with no unseen external changes.
 * 2. `freshContent === knownBase` (or `freshRevision === knownBaseRevision`):
 *    SQL has not moved past `knownBase`, so any difference from `localOrigin`
 *    is strictly an unsaved live peer edit, not a competing server write.
 *
 * In every other case (an unseen agent or third writer changed SQL), returns
 * `conflict` so the caller falls through to the standard server-side merge on
 * `knownBase` (identical to live/main, never fabricating a client merge).
 */
export function rebaseDivergedPeerEdit(args: {
  knownBase: string;
  knownBaseRevision?: string | undefined;
  localOrigin: string;
  candidate: string;
  freshContent: string;
  freshRevision?: string | undefined;
}): RebaseDivergedPeerEditResult {
  const {
    knownBase,
    knownBaseRevision,
    localOrigin,
    candidate,
    freshContent,
    freshRevision,
  } = args;

  if (
    freshContent === localOrigin ||
    freshContent === knownBase ||
    (freshRevision !== undefined &&
      knownBaseRevision !== undefined &&
      freshRevision === knownBaseRevision)
  ) {
    return { status: "rebased", content: candidate };
  }

  return { status: "conflict" };
}

/**
 * Whether, right after a confirmed save is answered with `savedContent`, the
 * tab's real current live Yjs text (`liveContent`) differs from `savedContent`
 * AND can be safely saved once more on top of the confirmed revision:
 *
 * 1. Whole-document `liveHoldsServerMergedChanges(sent, live, saved)` must hold
 *    (so no unseen agent edit, replacement, or deletion is ever overwritten).
 * 2. Block count must be identical and every differing block must be a pure
 *    insertion on top of `saved[i]` (e.g. a peer's retyped word `"red!" ->
 *    "red fox!"` or `"Delta W" -> "Delta fox W"`) OR, when `sent[i] ===
 *    saved[i]` (zero server merges on that block), a pure deletion (e.g. a
 *    peer's Backspace `"A3xq" -> "A3x"`). Reordered, swapped, added, or
 *    deleted blocks never trigger a follow-up save.
 */
export function shouldSaveConvergedLiveAfterSave(args: {
  authoredBaseContent?: string | undefined;
  sentContent: string | undefined;
  savedContent: string;
  liveContent: string | null;
}): boolean {
  const { authoredBaseContent, sentContent, savedContent, liveContent } = args;
  if (sentContent === undefined || liveContent === null) return false;
  if (liveContent === savedContent) return false;
  if (canonicalizeNfm(liveContent) === canonicalizeNfm(savedContent)) {
    return false;
  }
  if (!liveHoldsServerMergedChanges(sentContent, liveContent, savedContent)) {
    return false;
  }
  const sentBlocks = nfmToDoc(sentContent).content;
  const savedBlocks = nfmToDoc(savedContent).content;
  const liveBlocks = nfmToDoc(liveContent).content;
  const baseBlocks =
    authoredBaseContent !== undefined
      ? nfmToDoc(authoredBaseContent).content
      : null;
  if (
    sentBlocks.length === 0 ||
    sentBlocks.length !== savedBlocks.length ||
    sentBlocks.length !== liveBlocks.length ||
    (baseBlocks !== null && baseBlocks.length !== savedBlocks.length)
  ) {
    return false;
  }
  let touchesOwnEditedBlock = false;
  for (let i = 0; i < savedBlocks.length; i += 1) {
    const sentBlock = sentBlocks[i];
    const savedBlock = savedBlocks[i];
    const liveBlock = liveBlocks[i];
    // oxlint-disable-next-line typescript/no-unnecessary-condition -- guard:compiler-strictness enables noUncheckedIndexedAccess
    if (!sentBlock || !savedBlock || !liveBlock) return false;
    const sentText = docToNfm({ type: "doc", content: [sentBlock] });
    const savedText = docToNfm({ type: "doc", content: [savedBlock] });
    const liveText = docToNfm({ type: "doc", content: [liveBlock] });
    if (liveText === savedText) continue;
    const isPureInsertOverSaved = onlyInsertsText(savedText, liveText);
    const isPureDeleteFromUnmergedSent =
      sentText === savedText && onlyInsertsText(liveText, savedText);
    if (!isPureInsertOverSaved && !isPureDeleteFromUnmergedSent) {
      return false;
    }
    if (baseBlocks !== null) {
      const baseBlock = baseBlocks[i];
      // oxlint-disable-next-line typescript/no-unnecessary-condition -- guard:compiler-strictness enables noUncheckedIndexedAccess
      if (!baseBlock) return false;
      const baseText = docToNfm({ type: "doc", content: [baseBlock] });
      if (sentText !== baseText) {
        touchesOwnEditedBlock = true;
      }
    } else {
      touchesOwnEditedBlock = true;
    }
  }
  return touchesOwnEditedBlock;
}
