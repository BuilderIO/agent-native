export type PendingDraftCreate = {
  /** Stable id for one create intent, minted before the first attempt. */
  clientCreateId: string;
  /** ISO time the first create was attempted, so older identical drafts are ignored. */
  attemptedAt: string;
  recipients: readonly string[];
  subject: string;
};

export async function recreateDraftAfterProviderDelete<T>({
  checkpoint,
  onDraftReplaced,
  persistCheckpoint,
  discardRecovery,
  create,
}: {
  checkpoint: PendingDraftCreate;
  onDraftReplaced?: (checkpoint: PendingDraftCreate) => void;
  persistCheckpoint?: (checkpoint: PendingDraftCreate) => Promise<void>;
  discardRecovery: () => void;
  create: () => Promise<T>;
}): Promise<T> {
  onDraftReplaced?.(checkpoint);
  if (persistCheckpoint) await persistCheckpoint(checkpoint);
  discardRecovery();
  return create();
}

export function resolveDraftSaveTarget(
  localDraftId: string | null,
  pendingCreate: PendingDraftCreate | null,
  newCreateId: () => string,
) {
  return localDraftId
    ? { operation: "update" as const, id: localDraftId }
    : {
        operation: "create" as const,
        clientCreateId: pendingCreate?.clientCreateId ?? newCreateId(),
        createRetry: pendingCreate !== null,
      };
}

export async function createDraftReplayingOnce<T>(
  create: (target: {
    clientCreateId: string;
    createRetry: boolean;
  }) => Promise<T>,
  newCreateId: () => string,
  outcomeUnknown: (error: unknown) => boolean,
): Promise<T> {
  const clientCreateId = newCreateId();
  try {
    return await create({ clientCreateId, createRetry: false });
  } catch (error) {
    if (!outcomeUnknown(error)) throw error;
    return await create({ clientCreateId, createRetry: true });
  }
}

export class DraftGoneDuringAutosave extends Error {
  readonly noticeKey = "mail.compose.draftChangedElsewhere";
  constructor() {
    super("The draft was removed before the autosave landed.");
    this.name = "DraftGoneDuringAutosave";
  }
}

export async function updateDraftRecreatingWhenGone<T>(
  update: () => Promise<T>,
  recreate: () => Promise<T>,
  isGone: (error: unknown) => boolean,
  { autosave = false }: { autosave?: boolean } = {},
): Promise<T> {
  try {
    return await update();
  } catch (error) {
    if (!isGone(error)) throw error;
    if (autosave) throw new DraftGoneDuringAutosave();
    return await recreate();
  }
}

export async function recreateDraftCheckpointed<T>({
  persistCheckpoint,
  create,
  cleanupStale,
}: {
  persistCheckpoint: () => Promise<void>;
  create: () => Promise<T>;
  cleanupStale: () => void;
}): Promise<T> {
  await persistCheckpoint();
  const result = await create();
  cleanupStale();
  return result;
}
