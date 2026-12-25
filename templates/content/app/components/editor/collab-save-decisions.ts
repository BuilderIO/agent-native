import {
  bodyHoldsChanges,
  changedBlocksBetween,
  mergeDocumentBodyIntents,
} from "@shared/document-intent-merge";

import type { AuthoredContentBase } from "./authored-content-base";
import {
  rebaseDivergedPeerEdit,
  shouldSaveConvergedLiveAfterSave,
} from "./collab-save-rebase";

export type SavedContentWatermark = {
  content: string;
  updatedAt: string | null;
  revision?: string;
};

export type AcceptedAuthoredIntentRecord = {
  baseRevision: string;
  editGeneration: number;
  candidateContent: string;
};

export type SentAuthoredIntent = {
  editGeneration: number;
  baseRevision?: string | undefined;
  baseContent: string;
  candidateContent: string;
};

export type FollowUpConvergenceMarker = {
  revision: string;
  live: string;
};

export type PeerRebaseDecision =
  | { status: "conflict" }
  | {
      status: "rebased";
      effectiveContent: string;
      effectiveContentBase: SavedContentWatermark;
      editorSnapshotContent: string;
      preRebaseAuthoredBase?: AuthoredContentBase;
      shouldUpdateJournal: boolean;
    };

export type ConfirmedSaveSettlement = {
  typedWordsMissing: boolean;
  nextAcceptedIntent: AcceptedAuthoredIntentRecord | null | "keep";
  baseTrackerAction:
    | { kind: "none" }
    | { kind: "merged"; revision: string }
    | {
        kind: "saved";
        saved: AuthoredContentBase;
        sentContent: string | undefined;
        authoredOn: AuthoredContentBase | null;
      };
  followUpAction:
    | { kind: "none" }
    | { kind: "live"; revision: string; content: string };
};

export type ConvergedRemoteSaveDecision =
  | { kind: "already_synced"; nextLastSaved?: SavedContentWatermark }
  | {
      kind: "adopt_and_wait";
      nextLastSaved: SavedContentWatermark;
      authoredOn: AuthoredContentBase;
    }
  | { kind: "save_live" };

/**
 * Decides the `editorSnapshotContent` recorded on save options when
 * `saveDocumentImmediately` starts. Always preserves an explicit caller
 * snapshot (the text the editor actually holds) rather than overwriting it
 * with a rebased or merged payload.
 */
export function resolveEditorSnapshotContentForSave(
  sentContent: string,
  callerSnapshotContent?: string,
): string {
  return callerSnapshotContent ?? sentContent;
}

/**
 * Decides whether a save authored on top of a remote Yjs peer snapshot should
 * fetch `get-document` and run `rebaseDivergedPeerEdit`.
 *
 * When `authoredContentBase` is currently holding an older base because the
 * editor has not yet received an external/agent edit in `effectiveContentBase`,
 * skip peer rebase so the save proceeds directly on the held authored base and
 * never bypasses or deletes the unseen external edit.
 */
export function shouldAttemptPeerRebase(args: {
  hasContentUpdate: boolean;
  isLinkedLocalSourceDocument: boolean;
  isLocalFileDocument: boolean;
  authoredLocalOrigin: string | undefined;
  effectiveContentBase: SavedContentWatermark;
  currentAuthoredBase: AuthoredContentBase;
}): boolean {
  if (
    !args.hasContentUpdate ||
    args.isLinkedLocalSourceDocument ||
    args.isLocalFileDocument ||
    args.authoredLocalOrigin === undefined ||
    args.authoredLocalOrigin === args.effectiveContentBase.content
  ) {
    return false;
  }
  const hasHeldExternalBase =
    args.effectiveContentBase.revision !== undefined &&
    args.currentAuthoredBase.revision !== undefined &&
    args.currentAuthoredBase.revision !== args.effectiveContentBase.revision;
  return !hasHeldExternalBase;
}

/**
 * Applies peer rebase onto a freshly fetched server document.
 */
export function applyPeerRebaseOnFreshDoc(args: {
  content: string;
  localOrigin: string;
  effectiveContentBase: SavedContentWatermark;
  freshDoc: {
    content: string;
    revision: string;
    updatedAt?: string | null;
  };
  writerId: string;
  operationId: string;
  generation: number;
}): PeerRebaseDecision {
  const rebased = rebaseDivergedPeerEdit({
    knownBase: args.effectiveContentBase.content,
    knownBaseRevision: args.effectiveContentBase.revision,
    localOrigin: args.localOrigin,
    candidate: args.content,
    freshContent: args.freshDoc.content,
    freshRevision: args.freshDoc.revision,
  });
  if (rebased.status !== "rebased") {
    return { status: "conflict" };
  }
  const rebasedContent = rebased.content;
  const preRebaseContentBase = args.effectiveContentBase;
  const effectiveContentBase: SavedContentWatermark = {
    content: args.freshDoc.content,
    updatedAt: args.freshDoc.updatedAt || args.effectiveContentBase.updatedAt,
    revision: args.freshDoc.revision,
  };
  return {
    status: "rebased",
    effectiveContent: rebasedContent,
    effectiveContentBase,
    editorSnapshotContent: args.content,
    ...(rebasedContent !== args.content
      ? {
          preRebaseAuthoredBase: {
            ...(preRebaseContentBase.revision !== undefined
              ? { revision: preRebaseContentBase.revision }
              : {}),
            content: preRebaseContentBase.content,
          },
        }
      : {}),
    shouldUpdateJournal:
      rebasedContent === args.content ||
      bodyHoldsChanges(args.localOrigin, rebasedContent, args.content),
  };
}

/**
 * Chooses the `authoredOn` base passed to `authoredContentBase.adopted(...)`
 * when a poll or converged-save fetch brings a newer server revision. Always
 * keeps the already-held authored base so repeated polling cannot advance the
 * base past an unseen external/agent edit.
 */
export function computePollAdoptionAuthoredOn(args: {
  lastSaved: AuthoredContentBase;
  currentAuthoredBase: AuthoredContentBase;
}): AuthoredContentBase {
  return args.currentAuthoredBase;
}

/**
 * Decides how to settle a confirmed server save response: base-tracker update,
 * accepted-intent tracking, `typedWordsMissing`, and whether a whole-document
 * follow-up save of the editor's real live text should run.
 *
 * Never fabricates or sends a synthetic cross-block body that the editor does
 * not hold. Only triggers a follow-up when `liveContent` already holds every
 * server-merged change from `editorSnapshotContent -> savedContent` across the
 * entire document (and the save did not rebase over an unseen external edit).
 */
export function settleConfirmedSaveDecision(args: {
  hasContentUpdate: boolean;
  adoptedDisplacedWinner: boolean;
  effectiveOrigin: string | undefined;
  effectiveContent: string;
  editorSnapshotContent: string | undefined;
  savedContent: string;
  savedRevision: string | undefined;
  savedUpdatedAt: string;
  liveContent: string | null;
  isNewerOrEqualOrder: boolean;
  sentIntent: SentAuthoredIntent | undefined;
  preRebaseAuthoredBase: AuthoredContentBase | undefined;
  isLiveCopyBodySave: boolean;
  bodyIntentOutcomeStatus: string | undefined;
  previousAcceptedIntent: AcceptedAuthoredIntentRecord | null;
  canTriggerFollowUp: boolean;
  lastFollowUp: FollowUpConvergenceMarker | null;
  currentAuthoredBase: AuthoredContentBase;
}): ConfirmedSaveSettlement {
  const typedWordsMissing =
    args.hasContentUpdate &&
    !args.adoptedDisplacedWinner &&
    args.effectiveOrigin !== undefined &&
    args.savedContent !== args.effectiveContent &&
    !bodyHoldsChanges(
      args.effectiveOrigin,
      args.savedContent,
      args.effectiveContent,
    );

  const canFollowUpLive =
    args.hasContentUpdate &&
    args.isNewerOrEqualOrder &&
    !args.adoptedDisplacedWinner &&
    Boolean(args.savedRevision) &&
    args.preRebaseAuthoredBase === undefined &&
    shouldSaveConvergedLiveAfterSave({
      authoredBaseContent: args.sentIntent?.baseContent,
      sentContent: args.editorSnapshotContent,
      savedContent: args.savedContent,
      liveContent: args.liveContent,
    });

  let nextAcceptedIntent: AcceptedAuthoredIntentRecord | null | "keep" = "keep";
  let baseTrackerAction: ConfirmedSaveSettlement["baseTrackerAction"] = {
    kind: "none",
  };

  if (args.hasContentUpdate && args.isNewerOrEqualOrder) {
    const sentIntent = args.sentIntent;
    if (
      !args.adoptedDisplacedWinner &&
      !typedWordsMissing &&
      args.preRebaseAuthoredBase === undefined &&
      sentIntent?.baseRevision &&
      !args.isLiveCopyBodySave &&
      (args.bodyIntentOutcomeStatus === "applied" ||
        args.savedContent === sentIntent.candidateContent)
    ) {
      const prev = args.previousAcceptedIntent;
      if (
        !prev ||
        prev.baseRevision !== sentIntent.baseRevision ||
        sentIntent.editGeneration >= prev.editGeneration
      ) {
        nextAcceptedIntent = {
          baseRevision: sentIntent.baseRevision,
          editGeneration: sentIntent.editGeneration,
          candidateContent: sentIntent.candidateContent,
        };
      }
    }

    if (canFollowUpLive && args.savedRevision) {
      baseTrackerAction = { kind: "merged", revision: args.savedRevision };
    } else {
      baseTrackerAction = {
        kind: "saved",
        saved: {
          ...(args.savedRevision !== undefined
            ? { revision: args.savedRevision }
            : {}),
          content: args.savedContent,
        },
        sentContent: args.editorSnapshotContent,
        authoredOn:
          args.preRebaseAuthoredBase ??
          (sentIntent
            ? {
                ...(sentIntent.baseRevision !== undefined
                  ? { revision: sentIntent.baseRevision }
                  : {}),
                content: sentIntent.baseContent,
              }
            : null),
      };
    }
  }

  let followUpAction: ConfirmedSaveSettlement["followUpAction"] = {
    kind: "none",
  };
  if (
    canFollowUpLive &&
    args.savedRevision &&
    args.liveContent !== null &&
    args.canTriggerFollowUp &&
    (args.lastFollowUp?.revision !== args.savedRevision ||
      args.lastFollowUp.live !== args.liveContent)
  ) {
    followUpAction = {
      kind: "live",
      revision: args.savedRevision,
      content: args.liveContent,
    };
  }

  return {
    typedWordsMissing,
    nextAcceptedIntent,
    baseTrackerAction,
    followUpAction,
  };
}

/**
 * Decides what `saveConvergedRemoteContent` does after fetching `freshDoc`.
 */
export function decideConvergedRemoteSaveAction(args: {
  freshDoc:
    | { content: string; revision?: string; updatedAt?: string | null }
    | undefined;
  lastSaved: SavedContentWatermark;
  currentAuthoredBase: AuthoredContentBase;
  live: string;
}): ConvergedRemoteSaveDecision {
  const { freshDoc, lastSaved, currentAuthoredBase, live } = args;
  if (!freshDoc) {
    return { kind: "save_live" };
  }
  if (freshDoc.content === live) {
    return {
      kind: "already_synced",
      ...(freshDoc.revision
        ? {
            nextLastSaved: {
              content: freshDoc.content,
              updatedAt: freshDoc.updatedAt || lastSaved.updatedAt,
              revision: freshDoc.revision,
            },
          }
        : {}),
    };
  }
  if (freshDoc.revision && freshDoc.revision !== lastSaved.revision) {
    return {
      kind: "adopt_and_wait",
      nextLastSaved: {
        content: freshDoc.content,
        updatedAt: freshDoc.updatedAt || lastSaved.updatedAt,
        revision: freshDoc.revision,
      },
      authoredOn: computePollAdoptionAuthoredOn({
        lastSaved,
        currentAuthoredBase,
      }),
    };
  }
  return { kind: "save_live" };
}

/**
 * Updates `peerObservedBase` and `localEditOrigin` when a remote Yjs snapshot
 * arrives.
 */
export function shiftLocalOriginAfterRemoteChange(args: {
  previousLive: string | null;
  nextLive: string;
  lastSavedContent: string;
  peerObservedBase: string | null;
  localEditOrigin: string | null;
}): { peerObservedBase: string | null; localEditOrigin: string | null } {
  const { previousLive, nextLive, lastSavedContent } = args;
  let { peerObservedBase, localEditOrigin } = args;
  if (nextLive !== lastSavedContent) {
    if (localEditOrigin === null) {
      peerObservedBase = nextLive;
    } else if (previousLive !== null && previousLive !== nextLive) {
      const shifted = mergeDocumentBodyIntents({
        authoredBaseContent: previousLive,
        authoredCandidateContent: nextLive,
        currentContent: localEditOrigin,
        currentRevision: 1,
        incoming: {
          writerId: "peer:yjs",
          operationId: "peer:yjs:1",
          authoredBaseRevision: 0,
          generation: 1,
        },
        priorIntents: [
          {
            writerId: "local:pending",
            operationId: "local:pending:1",
            authoredBaseRevision: 0,
            committedRevision: 1,
            affectedBlockIndexes: changedBlocksBetween(
              previousLive,
              localEditOrigin,
            ),
            canonicalChanged: true,
          },
        ],
      });
      if (shifted.status === "resolved" && !shifted.displaced) {
        localEditOrigin = shifted.content;
      }
    }
  } else if (localEditOrigin === null) {
    peerObservedBase = null;
  }
  return { peerObservedBase, localEditOrigin };
}
