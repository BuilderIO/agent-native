import { useEffect, useRef } from "react";

export interface RemoteDraftVersion {
  draftId: string;
  messageId: string;
}

// Flags the open Gmail draft when its remote version is one this composer did
// not produce. `saving` must cover the whole save: the save's own mutation
// refetches the open draft before the saved messageId reaches
// `providerMessageId`, and that version is ours, not a foreign edit.
export function useForeignDraftVersionGuard({
  remote,
  openedDraftId,
  localDraftId,
  providerMessageId,
  saving,
  onForeignVersion,
}: {
  remote: RemoteDraftVersion | null;
  openedDraftId: string | null;
  localDraftId: string | null;
  providerMessageId: string | null;
  saving: boolean;
  onForeignVersion: () => void;
}) {
  const ignoredRef = useRef<RemoteDraftVersion | null>(null);
  const foreignRef = useRef(onForeignVersion);
  foreignRef.current = onForeignVersion;
  useEffect(() => {
    if (!remote) return;
    if (remote.messageId === providerMessageId) ignoredRef.current = null;
    if (
      saving ||
      !openedDraftId ||
      localDraftId !== openedDraftId ||
      remote.draftId !== openedDraftId ||
      !providerMessageId ||
      remote.messageId === providerMessageId
    )
      return;
    if (
      ignoredRef.current?.draftId === remote.draftId &&
      ignoredRef.current.messageId === remote.messageId
    )
      return;
    foreignRef.current();
  }, [remote, openedDraftId, localDraftId, providerMessageId, saving]);
  return ignoredRef;
}
