/**
 * Leaves the composer before its draft save settles. A close that awaited the
 * save and then navigated would overwrite anything the user navigated to in
 * the meantime (Escape, then G D).
 */
export function closeComposeThenSave<T>(
  navigate: () => void,
  save: () => Promise<T>,
): Promise<T> {
  navigate();
  return save();
}

export async function saveThenCloseCompose(
  navigate: () => void,
  save: () => Promise<void>,
  isCurrent: () => boolean,
  onSavingChange: (saving: boolean) => void,
): Promise<void> {
  onSavingChange(true);
  try {
    await save();
    if (isCurrent()) navigate();
  } finally {
    onSavingChange(false);
  }
}

export function shouldApplyComposeSaveToComposer({
  isCurrentSession,
  ownerGeneration,
  currentGeneration,
}: {
  isCurrentSession: boolean;
  ownerGeneration: number;
  currentGeneration: number;
}): boolean {
  return isCurrentSession && ownerGeneration === currentGeneration;
}

export async function settleComposeClose({
  saved,
  owner,
  ownsRecovery,
  clearActive,
  removeDetached,
  preserveActive,
  preserveDetached,
  onSavedLocally,
}: {
  saved: boolean;
  owner: { generation: number; draftId: string | null };
  ownsRecovery: () => boolean;
  clearActive: () => void;
  removeDetached: (draftId: string) => Promise<unknown> | void;
  preserveActive: () => Promise<void>;
  preserveDetached: () => Promise<void>;
  onSavedLocally: () => void;
}): Promise<void> {
  if (saved) {
    if (ownsRecovery()) {
      clearActive();
    } else if (owner.draftId) {
      await removeDetached(owner.draftId);
    }
    return;
  }
  if (ownsRecovery()) {
    await preserveActive();
    if (ownsRecovery()) onSavedLocally();
    return;
  }
  await preserveDetached();
}
