import { useState } from "react";

import {
  getMailSelectionSyncStatus,
  type MailSelectionSyncState,
} from "./mail-thread-selection-sync";

export const CONTEXT_SETTLE_MS = 150;

type ContextItem<T> = { item: T | null; ready: boolean };

export function useSettledContextItem<T extends { threadId: string }>(
  item: T | null,
  selection: MailSelectionSyncState,
): ContextItem<T> {
  const liveId = item?.threadId ?? null;
  const liveStatus = getMailSelectionSyncStatus(selection, liveId);
  const liveReady = liveStatus === "ready";
  const [shown, setShown] = useState<ContextItem<T>>({
    item,
    ready: liveReady,
  });
  if (liveStatus === "pending")
    return { item: shown.item ?? item, ready: false };
  if ((shown.item?.threadId ?? null) !== liveId || shown.ready !== liveReady)
    setShown({ item, ready: liveReady });
  return { item, ready: liveReady };
}
