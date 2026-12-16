import { useEffect, useRef } from "react";

import type { useMailComposeDrafts } from "../../hooks/use-mail-compose-drafts";

export function useThreadComposeRecovery(options: {
  threadId: string | null;
  identity: string | null;
  composeOpen: boolean;
  blocked: boolean;
  store: ReturnType<typeof useMailComposeDrafts>;
  reopenExact: (id: string) => void;
  // A reply saved to Gmail leaves no local snapshot; the provider draft is the saved copy.
  findProviderDraft?: (threadId: string) => Promise<string | null>;
  openProviderDraft?: (draftId: string) => void;
  providerDraftHint?: boolean;
  isSendingDraft?: (draftId: string | null | undefined) => boolean;
  onOpen: () => void;
  onError: () => void;
}) {
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const latest = useRef(options);
  latest.current = options;
  const entry = useRef<{
    threadId: string | null;
    identity: string | null;
    attempted: boolean;
    inheritedBlock: boolean;
  }>({
    threadId: null,
    identity: null,
    attempted: true,
    inheritedBlock: false,
  });
  if (entry.current.threadId !== options.threadId) {
    // A mutation already in flight when the thread opens (saving the reply just left) does not own this entry; recovery waits for it to settle.
    entry.current = {
      threadId: options.threadId,
      identity: options.identity,
      attempted: options.composeOpen,
      inheritedBlock: options.blocked,
    };
  } else {
    const wasBlocked = entry.current.inheritedBlock;
    if (!options.blocked) entry.current.inheritedBlock = false;
    if (wasBlocked && !options.blocked) entry.current.attempted = true;
    if (!entry.current.identity && options.identity && !entry.current.attempted)
      entry.current.identity = options.identity;
    // A manual composer or in-flight mutation owns this entry, even after it closes.
    if (
      entry.current.identity !== options.identity ||
      options.composeOpen ||
      (options.blocked && !entry.current.inheritedBlock)
    )
      entry.current.attempted = true;
  }
  useEffect(() => {
    const current = entry.current;
    if (
      current.attempted ||
      !current.threadId ||
      !current.identity ||
      options.composeOpen ||
      options.blocked
    )
      return;
    if (options.store.storageFailed) {
      current.attempted = true;
      options.onError();
      return;
    }
    if (!options.store.ready) return;
    current.attempted = true;
    const scopeSignature = options.store.scopeSignature;
    const isCurrent = () =>
      mounted.current &&
      entry.current === current &&
      latest.current.identity === current.identity &&
      latest.current.store.scopeSignature === scopeSignature &&
      latest.current.store.read === options.store.read &&
      latest.current.threadId === current.threadId &&
      !latest.current.composeOpen &&
      !latest.current.blocked;
    void (async () => {
      const ids = await options.store.list();
      const matches: Array<{
        id: string;
        pending: boolean;
        providerDraftId: string | null;
        unsynced: boolean;
      }> = [];
      for (const id of ids) {
        if (!isCurrent()) return;
        const draft = await options.store.read(id);
        if (!isCurrent()) return;
        if (
          latest.current.isSendingDraft?.(id) ||
          latest.current.isSendingDraft?.(draft?.providerDraftId)
        )
          continue;
        if (
          draft?.mode === "reply" &&
          (draft.threading?.threadId ?? draft.contextThreadId) ===
            current.threadId
        )
          matches.push({
            id,
            pending: Boolean(draft.pendingSend || draft.pendingCreate),
            providerDraftId: draft.providerDraftId ?? null,
            unsynced: Boolean(draft.providerUnsynced),
          });
      }
      if (!isCurrent()) return;
      if (matches.length === 0) {
        const hadHint = Boolean(latest.current.providerDraftHint);
        const providerDraftId = await latest.current.findProviderDraft?.(
          current.threadId as string,
        );
        if (!providerDraftId) {
          if (!hadHint && isCurrent()) current.attempted = false;
          return;
        }
        if (!isCurrent()) return;
        latest.current.openProviderDraft?.(providerDraftId);
        return;
      }
      if (matches.length !== 1) return;
      const match = matches[0];
      if (!match || match.pending) return;
      if (
        match.providerDraftId &&
        !match.unsynced &&
        latest.current.openProviderDraft
      ) {
        latest.current.openProviderDraft(match.providerDraftId);
        return;
      }
      latest.current.reopenExact(match.id);
      latest.current.onOpen();
    })().catch(() => {
      if (isCurrent()) latest.current.onError();
    });
  }, [
    options.threadId,
    options.identity,
    options.store.ready,
    options.store.storageFailed,
    options.composeOpen,
    options.blocked,
    options.providerDraftHint,
  ]);
}
