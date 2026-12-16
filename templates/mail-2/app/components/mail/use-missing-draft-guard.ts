import { useEffect, useRef } from "react";

// A draft read that returns not-found while a composer is bound to it means
// the draft was sent or discarded elsewhere. `busy` covers this composer's own
// send/save, whose server-side delete also produces that not-found.
export function useMissingDraftGuard({
  missingDraftId,
  localDraftId,
  busy,
  hasUnsavedEdits,
  onGone,
  onDetach,
  onUnbound,
}: {
  missingDraftId: string | null;
  localDraftId: string | null;
  busy: boolean;
  hasUnsavedEdits: () => boolean;
  onGone: (draftId: string) => void;
  onDetach: (draftId: string) => void;
  onUnbound: (draftId: string) => void;
}) {
  const latest = useRef({ hasUnsavedEdits, onGone, onDetach, onUnbound });
  latest.current = { hasUnsavedEdits, onGone, onDetach, onUnbound };
  useEffect(() => {
    if (!missingDraftId || busy) return;
    const { hasUnsavedEdits, onGone, onDetach, onUnbound } = latest.current;
    if (localDraftId !== missingDraftId) onUnbound(missingDraftId);
    else if (hasUnsavedEdits()) onDetach(missingDraftId);
    else onGone(missingDraftId);
  }, [missingDraftId, localDraftId, busy]);
}
