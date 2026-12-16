export type RestoredSendDraftGate = {
  mark: (draftId: string | null) => void;
  holds: (draftId: string) => boolean;
  consume: (draftId: string) => boolean;
};

export function createRestoredSendDraftGate(): RestoredSendDraftGate {
  let marked: string | null = null;
  return {
    mark: (draftId) => {
      marked = draftId;
    },
    holds: (draftId) => marked === draftId,
    consume: (draftId) => {
      if (marked !== draftId) return false;
      marked = null;
      return true;
    },
  };
}
