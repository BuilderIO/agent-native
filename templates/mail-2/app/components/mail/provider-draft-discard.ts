export async function discardProviderDraft({
  persist,
  hide,
  remove,
  isCurrentScope,
  ownsComposer,
  hasOriginalNavigation,
  onSuccess,
  onFailure,
}: {
  persist: () => Promise<unknown>;
  hide: () => void;
  remove: () => Promise<unknown>;
  isCurrentScope: () => boolean;
  ownsComposer: () => boolean;
  hasOriginalNavigation: () => boolean;
  onSuccess: () => Promise<void>;
  onFailure: (error: unknown, restore: boolean) => void;
}): Promise<void> {
  let removed = false;
  try {
    await persist();
    if (!isCurrentScope()) return;
    if (ownsComposer() && hasOriginalNavigation()) hide();
    await remove();
    removed = true;
    if (!isCurrentScope()) return;
    await onSuccess();
  } catch (error) {
    if (!isCurrentScope()) return;
    onFailure(error, !removed && ownsComposer() && hasOriginalNavigation());
  }
}

export function discardedProviderRecoveryRecords({
  providerDraftId,
  discardedOwner,
  currentOwner,
  currentProviderDraftId,
}: {
  providerDraftId: string;
  discardedOwner: { generation: number; draftId: string | null };
  currentOwner: { generation: number; draftId: string | null };
  currentProviderDraftId: string | null;
}): string[] {
  const records = [`provider:${providerDraftId}`];
  if (
    currentOwner.generation !== discardedOwner.generation &&
    (currentProviderDraftId === providerDraftId ||
      (discardedOwner.draftId !== null &&
        currentOwner.draftId === discardedOwner.draftId))
  )
    return records;
  records.push(`provider-recovery:${providerDraftId}`);
  if (discardedOwner.draftId) records.push(discardedOwner.draftId);
  return records;
}

export function draftWriteAffectsComposer(
  pendingDiscard: { identity: string | null; generation: number } | null,
  currentComposer: { identity: string | null; generation: number },
): boolean {
  return (
    pendingDiscard === null ||
    (pendingDiscard.identity === currentComposer.identity &&
      pendingDiscard.generation === currentComposer.generation)
  );
}

export function selectValidProviderRecovery<
  T extends {
    providerDraftId?: string | null | undefined;
    providerMessageId?: string | null | undefined;
  },
>(
  recovered: T | null | undefined,
  draft: { draftId: string; messageId?: string | null | undefined },
): T | null {
  if (!recovered || recovered.providerDraftId !== draft.draftId) return null;
  if (
    recovered.providerMessageId &&
    draft.messageId &&
    recovered.providerMessageId !== draft.messageId
  ) {
    return null;
  }
  return recovered;
}

export async function removeComposeStoreEntry(
  remove: (key: string) => Promise<unknown>,
  key: string,
  onFailure?: (key: string, error: unknown) => void,
): Promise<boolean> {
  try {
    await remove(key);
    return true;
  } catch {
    try {
      await remove(key);
      return true;
    } catch (retryError) {
      onFailure?.(key, retryError);
      return false;
    }
  }
}

export function shouldFinalizeCloseComposer({
  composeOpen,
  attemptProviderDraftId,
  currentLocalDraftId,
}: {
  composeOpen: boolean;
  attemptProviderDraftId: string | null;
  currentLocalDraftId: string | null;
}): boolean {
  if (!composeOpen) return true;
  return (
    attemptProviderDraftId !== null &&
    currentLocalDraftId === attemptProviderDraftId
  );
}
