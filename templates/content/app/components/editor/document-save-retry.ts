import { bodyHoldsChanges } from "@shared/document-intent-merge";

import type { PageSaveResult } from "./pageSession";

export function authoredCandidateMatchesContent(
  content: string,
  authoredCandidateContent: string | undefined,
): boolean {
  return (
    authoredCandidateContent !== undefined &&
    content === authoredCandidateContent
  );
}

type SaveSnapshot = {
  title: string;
  content: string;
  contentBase: {
    content: string;
    updatedAt: string | null;
    revision?: string;
  };
  titleBase: string;
  contentObservationEpoch: number;
};

type SaveOwner = {
  contentEditVersion: number;
  editGeneration: number;
  contentObservationEpoch: number;
};

export function pendingSaveRetrySnapshot(
  result: PageSaveResult,
  pending: SaveOwner & {
    authoredContentIntent?: { baseContent: string } | undefined;
  },
  current: SaveOwner & SaveSnapshot & { active: boolean; canEdit: boolean },
): SaveSnapshot | null {
  if (
    result.contentPersisted ||
    result.outcome === "abandoned" ||
    result.outcome === "pending_preservation" ||
    !current.active ||
    !current.canEdit ||
    current.contentEditVersion !== pending.contentEditVersion ||
    current.editGeneration !== pending.editGeneration ||
    (result.outcome !== "superseded" && !result.recoveryDraft)
  ) {
    return null;
  }

  // A save that never left keeps its own text and base. Text another writer
  // added since has no authored base here, and the server files a body without
  // one in History instead of saving it. The page already holding the editor's
  // text needs only its confirmation, and once the editor no longer holds what
  // this save wrote, sending it would bring back text someone removed.
  const unsent =
    result.outcome === "pending_collaboration_flush"
      ? result.recoveryDraft
      : undefined;
  const unsentBase =
    pending.authoredContentIntent?.baseContent ?? unsent?.baseContent;
  const keepsUnsent =
    unsent !== undefined &&
    unsentBase !== undefined &&
    current.content !== current.contentBase.content &&
    bodyHoldsChanges(unsentBase, current.content, unsent.content);
  if (
    !keepsUnsent &&
    current.contentObservationEpoch !== pending.contentObservationEpoch
  ) {
    return {
      title: current.title,
      content: current.content,
      contentBase: current.contentBase,
      titleBase: current.titleBase,
      contentObservationEpoch: current.contentObservationEpoch,
    };
  }

  if (result.outcome === "displaced_preserved") return null;

  const recovery = result.recoveryDraft;
  if (!recovery) return null;
  return {
    title: current.title,
    content: recovery.content,
    contentBase:
      recovery.baseContent === undefined
        ? current.contentBase
        : {
            content: recovery.baseContent,
            updatedAt: recovery.baseUpdatedAt ?? null,
            revision: recovery.baseRevision,
          },
    titleBase: current.titleBase,
    contentObservationEpoch: pending.contentObservationEpoch,
  };
}
