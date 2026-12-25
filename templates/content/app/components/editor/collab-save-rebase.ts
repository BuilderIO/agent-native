import {
  bodyHoldsChanges,
  changedBlocksBetween,
  liveHoldsServerMergedChanges,
  mergeDocumentBodyIntents,
} from "@shared/document-intent-merge";
import { canonicalizeNfm, docToNfm, nfmToDoc } from "@shared/nfm";

export type RebaseDivergedPeerEditResult =
  | { status: "rebased"; content: string }
  | { status: "conflict" };

function selectRebaseBase(
  knownBase: string,
  localOrigin: string,
  candidate: string,
  freshContent: string,
): string {
  if (freshContent === localOrigin) return localOrigin;
  if (freshContent === knownBase) return knownBase;
  const knownBlocks = nfmToDoc(knownBase).content;
  const originBlocks = nfmToDoc(localOrigin).content;
  const candidateBlocks = nfmToDoc(candidate).content;
  const freshBlocks = nfmToDoc(freshContent).content;
  if (
    knownBlocks.length === originBlocks.length &&
    knownBlocks.length === candidateBlocks.length &&
    knownBlocks.length === freshBlocks.length &&
    knownBlocks.length > 0
  ) {
    const selected = knownBlocks.map((knownBlock, index) => {
      const originBlock = originBlocks[index];
      const candidateBlock = candidateBlocks[index];
      const freshBlock = freshBlocks[index];
      const knownText = docToNfm({ type: "doc", content: [knownBlock] });
      const originText = docToNfm({ type: "doc", content: [originBlock] });
      const candidateText = docToNfm({
        type: "doc",
        content: [candidateBlock],
      });
      const freshText = docToNfm({ type: "doc", content: [freshBlock] });
      // If this tab's local edit did not touch this block at all, keep
      // `originBlock` as the rebase base so `mergeDocumentBodyIntents` emits
      // zero incoming hunks on this block and preserves `freshBlock` untouched.
      if (candidateText === originText) {
        return originBlock;
      }
      if (
        originText === knownText ||
        freshText === originText ||
        bodyHoldsChanges(knownText, freshText, originText)
      ) {
        return originBlock;
      }
      return knownBlock;
    });
    const combined = docToNfm({ type: "doc", content: selected });
    if (nfmToDoc(combined).content.length === knownBlocks.length) {
      return combined;
    }
  }
  return bodyHoldsChanges(knownBase, freshContent, localOrigin)
    ? localOrigin
    : knownBase;
}

/**
 * Rebases a local edit authored on top of a live peer Yjs snapshot
 * (`localOrigin`) onto the server's latest fetched document (`freshContent`)
 * without any waiting timers.
 *
 * When SQL has not moved past `knownBase` (or on any block where SQL still
 * equals `knownBase`), the difference between `freshContent` and `localOrigin`
 * is an unsaved live peer edit — never a competing server insertion. The
 * returned text is guaranteed to hold the local user's typed change from
 * `localOrigin` to `candidate`.
 */
export function rebaseDivergedPeerEdit(args: {
  knownBase: string;
  knownBaseRevision?: string | undefined;
  localOrigin: string;
  candidate: string;
  freshContent: string;
  freshRevision?: string | undefined;
  writerId: string;
  operationId: string;
  generation: number;
}): RebaseDivergedPeerEditResult {
  const {
    knownBase,
    knownBaseRevision,
    localOrigin,
    candidate,
    freshContent,
    freshRevision,
    writerId,
    operationId,
    generation,
  } = args;

  // SQL has not moved since before the peer's Yjs edit, or already matches
  // the peer's Yjs snapshot exactly: send the live candidate directly on top
  // of `freshContent` instead of misreading an unsaved deletion as a server
  // insertion.
  if (
    freshContent === localOrigin ||
    freshContent === knownBase ||
    (freshRevision !== undefined &&
      knownBaseRevision !== undefined &&
      freshRevision === knownBaseRevision)
  ) {
    return { status: "rebased", content: candidate };
  }

  const rebaseBase = selectRebaseBase(
    knownBase,
    localOrigin,
    candidate,
    freshContent,
  );
  if (freshContent === rebaseBase) {
    return { status: "rebased", content: candidate };
  }

  const merged = mergeDocumentBodyIntents({
    authoredBaseContent: rebaseBase,
    authoredCandidateContent: candidate,
    currentContent: freshContent,
    currentRevision: 1,
    incoming: {
      writerId,
      operationId,
      authoredBaseRevision: 0,
      generation,
    },
    priorIntents: [
      {
        writerId: "peer:sync",
        operationId: "peer:sync:1",
        authoredBaseRevision: 0,
        committedRevision: 1,
        affectedBlockIndexes: changedBlocksBetween(rebaseBase, freshContent),
        canonicalChanged: true,
      },
    ],
  });

  if (merged.status !== "resolved" || merged.displaced) {
    return { status: "conflict" };
  }

  // Never accept a rebased text that drops the user's own change from
  // `localOrigin` to `candidate` (e.g. if `heldInsertion` picked an older
  // longer word over what the user actually typed).
  if (
    merged.content !== candidate &&
    !bodyHoldsChanges(localOrigin, merged.content, candidate)
  ) {
    return { status: "conflict" };
  }

  return { status: "rebased", content: merged.content };
}

export type FollowUpConvergedContent = {
  /** Content to save on top of the fresh server revision. */
  content: string;
  /**
   * True when `content` matches `liveContent` (no unseen external/agent edit
   * remains outside the editor, so the authored base may advance to the fresh
   * server revision). False when another block in `savedContent` carried an
   * unseen agent edit that was preserved in `content` and must stay protected.
   */
  liveHoldsAllSavedChanges: boolean;
};

/**
 * Computes a safe follow-up save right after a save is answered with
 * `savedContent` while the connected tabs' live text (`liveContent`) differs
 * from `savedContent`.
 *
 * Block-by-block:
 * - On any block where `live` already holds every change the server merged
 *   into `sentContent -> savedContent`, take `live`'s block (repairing e.g.
 *   a stale delayed deletion that merged over a peer's retype).
 * - On any block where `live` did not change from `sentContent` or where
 *   `savedContent` holds an unseen external/agent change, keep `savedContent`'s
 *   block untouched so an unseen agent edit is never overwritten.
 */
export function buildFollowUpConvergedContent(args: {
  sentContent: string | undefined;
  savedContent: string;
  liveContent: string | null;
}): FollowUpConvergedContent | null {
  const { sentContent, savedContent, liveContent } = args;
  if (sentContent === undefined || liveContent === null) return null;
  if (liveContent === savedContent) return null;
  if (canonicalizeNfm(liveContent) === canonicalizeNfm(savedContent)) {
    return null;
  }
  if (liveHoldsServerMergedChanges(sentContent, liveContent, savedContent)) {
    return { content: liveContent, liveHoldsAllSavedChanges: true };
  }

  const sentBlocks = nfmToDoc(sentContent).content;
  const savedBlocks = nfmToDoc(savedContent).content;
  const liveBlocks = nfmToDoc(liveContent).content;
  if (
    sentBlocks.length === 0 ||
    sentBlocks.length !== savedBlocks.length ||
    sentBlocks.length !== liveBlocks.length
  ) {
    return null;
  }

  let repairedCount = 0;
  let unseenExternalCount = 0;
  const combinedBlocks = savedBlocks.map((savedBlock, index) => {
    const sentBlock = sentBlocks[index];
    const liveBlock = liveBlocks[index];
    const sentText = docToNfm({ type: "doc", content: [sentBlock] });
    const savedText = docToNfm({ type: "doc", content: [savedBlock] });
    const liveText = docToNfm({ type: "doc", content: [liveBlock] });
    if (liveText === savedText) return savedBlock;
    if (liveText === sentText) {
      unseenExternalCount += 1;
      return savedBlock;
    }
    if (liveHoldsServerMergedChanges(sentText, liveText, savedText)) {
      repairedCount += 1;
      return liveBlock;
    }
    unseenExternalCount += 1;
    return savedBlock;
  });

  if (repairedCount === 0) return null;
  const combined = docToNfm({ type: "doc", content: combinedBlocks });
  if (canonicalizeNfm(combined) === canonicalizeNfm(savedContent)) {
    return null;
  }
  return {
    content: combined,
    liveHoldsAllSavedChanges: unseenExternalCount === 0,
  };
}

export function shouldSaveConvergedLiveAfterSave(args: {
  sentContent: string | undefined;
  savedContent: string;
  liveContent: string | null;
}): boolean {
  const followUp = buildFollowUpConvergedContent(args);
  return followUp !== null && followUp.liveHoldsAllSavedChanges;
}
