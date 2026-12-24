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
  pending: SaveOwner,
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
  // one in History instead of saving it.
  const neverSent = result.outcome === "pending_collaboration_flush";
  if (
    !neverSent &&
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
