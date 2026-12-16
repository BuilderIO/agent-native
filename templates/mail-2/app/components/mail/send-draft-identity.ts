export type SendDraftIdentity = {
  localDraftId: string | null;
  providerMessageId: string | null;
};

type SavedProviderDraft = {
  draftId: string;
  baseMessageId?: string | null;
  messageId: string | null;
  session: number;
  ownerGeneration?: number;
  seq: number;
};

export type ActiveSend = {
  scope: string | null;
  overlayId: string | null;
  session: number;
  recoveryDraftId: string | null;
  providerDraftId: string | null;
  content: string;
  restore: () => void;
};

export function isActiveSendDraft(
  sends: ReadonlyMap<string, ActiveSend>,
  draftId: string | null | undefined,
): boolean {
  if (!draftId) return false;
  return [...sends.values()].some(
    (send) =>
      send.recoveryDraftId === draftId || send.providerDraftId === draftId,
  );
}

export function createSavedDraftLog() {
  const bySession = new Map<number, SavedProviderDraft>();
  let seq = 0;
  return {
    record(save: Omit<SavedProviderDraft, "seq">): void {
      seq += 1;
      bySession.set(save.session, { ...save, seq });
    },
    seq: () => seq,
    latest: (session: number) => bySession.get(session) ?? null,
    forget(draftId: string): void {
      for (const [session, save] of bySession)
        if (save.draftId === draftId) bySession.delete(session);
    },
    findForClose({
      session,
      ownerGeneration,
      seqAtClose,
      atClose,
    }: {
      session: number;
      ownerGeneration: number;
      seqAtClose: number;
      atClose: SendDraftIdentity;
    }): SendDraftIdentity | null {
      const latest = bySession.get(session);
      if (
        !latest ||
        latest.ownerGeneration !== ownerGeneration ||
        (atClose.localDraftId !== null &&
          latest.draftId !== atClose.localDraftId) ||
        (latest.seq <= seqAtClose &&
          latest.baseMessageId !== atClose.providerMessageId)
      )
        return null;
      return {
        localDraftId: latest.draftId,
        providerMessageId: latest.messageId,
      };
    },
  };
}

export async function settleSendDraftIdentity(input: {
  atClick: SendDraftIdentity;
  session: number;
  seqAtClick: number;
  waitForSaveIdle: () => Promise<void>;
  log: ReturnType<typeof createSavedDraftLog>;
}): Promise<SendDraftIdentity> {
  await input.waitForSaveIdle();
  const saved = input.log.latest(input.session);
  return saved && saved.seq > input.seqAtClick
    ? { localDraftId: saved.draftId, providerMessageId: saved.messageId }
    : input.atClick;
}
