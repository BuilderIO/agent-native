import { useCallback, useLayoutEffect, useRef, useState } from "react";

import { outgoingComposeBody } from "../../lib/compose-draft-body";

export type RestorableDiscardedDraft = {
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  bodyText: string;
  bodyHtml?: string | undefined;
  threading?:
    | {
        threadId: string;
        inReplyToRfc822Id: string;
        references: string;
      }
    | undefined;
};

export function discardedDraftRestoreInput(
  detail: RestorableDiscardedDraft,
  accountEmail: string,
) {
  return {
    operation: "create" as const,
    accountEmail,
    to: detail.to,
    cc: detail.cc,
    bcc: detail.bcc,
    subject: detail.subject,
    ...outgoingComposeBody({
      body: detail.bodyText,
      ...(detail.bodyHtml !== undefined ? { bodyHtml: detail.bodyHtml } : {}),
    }),
    ...(detail.threading ?? {}),
  };
}

export function discardableDraftIds(
  requested: readonly string[],
  shown: readonly { draftId: string }[],
): string[] {
  const shownIds = new Set(shown.map((draft) => draft.draftId));
  return requested.filter((id) => shownIds.has(id));
}

export type DraftBatchReadResult<T> =
  | { status: "ok"; detail: T }
  | { status: "attachments" }
  | { status: "unreadable" };

export type DraftBatchDiscardDeps<T> = {
  isCurrent: () => boolean;
  readDraft: (id: string) => Promise<DraftBatchReadResult<T>>;
  deleteDraft: (id: string) => Promise<unknown>;
  forgetDraft: (id: string) => void;
  reportError: (error: unknown) => void;
};

export async function discardDraftBatch<T>(
  ids: readonly string[],
  deps: DraftBatchDiscardDeps<T>,
): Promise<{ discarded: T[]; failed: Set<string> }> {
  const discarded: T[] = [];
  const failed = new Set<string>();
  for (const id of ids) {
    let read: DraftBatchReadResult<T>;
    try {
      read = await deps.readDraft(id);
    } catch {
      read = { status: "unreadable" };
    }
    if (!deps.isCurrent()) break;
    if (read.status === "unreadable") {
      failed.add(id);
      continue;
    }
    try {
      await deps.deleteDraft(id);
      if (!deps.isCurrent()) break;
      deps.forgetDraft(id);
      if (read.status === "ok") discarded.push(read.detail);
    } catch (error) {
      if (!deps.isCurrent()) break;
      failed.add(id);
      deps.reportError(error);
    }
  }
  return { discarded, failed };
}

export function useDiscardedDraftBatch<T>(scope: string) {
  const [offer, setOffer] = useState(() => ({
    owner: { scope },
    batch: [] as T[],
    restoreFailed: false,
  }));
  const { owner, batch, restoreFailed } = offer;
  // Each visit gets a new identity, even when switching back to the same account.
  if (owner.scope !== scope) {
    setOffer({ owner: { scope }, batch: [], restoreFailed: false });
  }
  const active = useRef<typeof owner | null>(null);
  const generationRef = useRef(0);
  const discardingRef = useRef(false);
  useLayoutEffect(() => {
    active.current = owner;
    return () => {
      active.current = null;
      generationRef.current += 1;
      discardingRef.current = false;
    };
  }, [owner]);

  const replace = useCallback(
    (items: T[], failed = false) => {
      if (owner !== active.current) return;
      generationRef.current += 1;
      setOffer({ owner, batch: items, restoreFailed: failed });
    },
    [owner],
  );

  const clear = useCallback(() => replace([]), [replace]);

  const runDiscard = useCallback(
    async (discard: (isCurrent: () => boolean) => Promise<T[]>) => {
      if (owner !== active.current || discardingRef.current) return;
      const generation = generationRef.current;
      const isCurrent = () => generation === generationRef.current;
      discardingRef.current = true;
      try {
        const discarded = await discard(isCurrent);
        if (isCurrent() && discarded.length) replace(discarded);
      } finally {
        if (owner === active.current) discardingRef.current = false;
      }
    },
    [owner, replace],
  );

  const restore = useCallback(
    async (
      create: (item: T) => Promise<unknown>,
      reportError: (error: unknown) => void,
    ) => {
      if (owner !== active.current) return;
      replace([]);
      const generation = generationRef.current;
      const failed: T[] = [];
      for (const item of batch) {
        if (generation !== generationRef.current) break;
        try {
          await create(item);
        } catch (error) {
          if (generation !== generationRef.current) break;
          failed.push(item);
          reportError(error);
        }
      }
      if (owner !== active.current) return;
      if (!failed.length || generation !== generationRef.current) return false;
      replace(failed, true);
      return true;
    },
    [batch, owner, replace],
  );

  return { batch, restoreFailed, clear, runDiscard, restore };
}
