import {
  readClientAppState,
  useChangeVersions,
} from "@agent-native/core/client/hooks";
import { useSession } from "@agent-native/core/client/use-session";
import { useCallback, useEffect, useRef } from "react";

import {
  MAIL_MULTI_SELECTION_APP_STATE_KEY,
  type MailMultiSelection,
  pendingAgentSelection,
  readMailMultiSelection,
  sameThreadIds,
  uniqueThreadIds,
} from "../../../shared/mail-multi-selection";
import { writeMailAppState } from "../../lib/mail-app-state";
import { TAB_ID } from "../../lib/tab-id";

const TAB_KEY = `${MAIL_MULTI_SELECTION_APP_STATE_KEY}:${TAB_ID}`;
const RETRY_BASE_MS = 1_000;
const RETRY_MAX_MS = 30_000;

function multiSelectionRetryDelay(attempt: number): number {
  return Math.min(RETRY_MAX_MS, RETRY_BASE_MS * 2 ** attempt);
}

function reportMultiSelectionWriteError(error: unknown): void {
  if (typeof navigator === "undefined" || navigator.onLine !== false) {
    console.error("Failed to sync Mail multi-selection state.", error);
  }
}

export function useAgentMultiSelection(
  selectedThreadIds: ReadonlySet<string>,
  applyAgentSelection: (threadIds: string[]) => void,
  currentList?: {
    accountEmail: string | undefined;
    items: readonly { threadId: string }[];
  },
) {
  const version = useChangeVersions([
    `app-state:${MAIL_MULTI_SELECTION_APP_STATE_KEY}`,
    `app-state:${TAB_KEY}`,
  ]);
  const lastApplied = useRef<string | null>(null);
  const published = useRef<string[]>([]);
  const restored = useRef(false);
  const applyRef = useRef(applyAgentSelection);
  applyRef.current = applyAgentSelection;
  const currentListRef = useRef(currentList);
  currentListRef.current = currentList;

  const persistSelection = useCallback(
    (threadIds: string[], selection: MailMultiSelection) => {
      let active = true;
      let retryTimer: ReturnType<typeof setTimeout> | undefined;
      let attempt = 0;
      const send = () => {
        if (!active) return;
        void writeMailAppState(MAIL_MULTI_SELECTION_APP_STATE_KEY, selection, {
          requestSource: TAB_ID,
        }).then(
          () => {
            if (active) published.current = threadIds;
          },
          (error: unknown) => {
            if (!active) return;
            reportMultiSelectionWriteError(error);
            if (attempt === 0) {
              void Promise.resolve().then(send);
            } else {
              retryTimer = setTimeout(
                send,
                multiSelectionRetryDelay(attempt - 1),
              );
            }
            attempt += 1;
          },
        );
      };
      send();
      return () => {
        active = false;
        if (retryTimer !== undefined) clearTimeout(retryTimer);
      };
    },
    [],
  );

  useEffect(() => {
    let active = true;
    let cancelMirror: (() => void) | undefined;
    void Promise.all([
      readClientAppState(MAIL_MULTI_SELECTION_APP_STATE_KEY),
      readClientAppState(TAB_KEY),
    ]).then(([shared, own]) => {
      if (!active) return;
      const pending =
        pendingAgentSelection(shared, lastApplied.current) ??
        pendingAgentSelection(own, lastApplied.current);
      if (!pending) {
        if (restored.current) return;
        restored.current = true;
        const saved = readMailMultiSelection(own);
        if (saved.source !== "ui" || saved.threadIds.length === 0) return;
        published.current = saved.threadIds;
        applyRef.current(saved.threadIds);
        return;
      }
      restored.current = true;
      lastApplied.current = pending.requestId;
      const list = currentListRef.current;
      if (pending.accountEmail) {
        if (list?.accountEmail?.toLowerCase() !== pending.accountEmail) return;
        const visibleIds = new Set(list.items.map(({ threadId }) => threadId));
        if (pending.threadIds.some((id) => !visibleIds.has(id))) return;
      }
      published.current = pending.threadIds;
      cancelMirror = persistSelection(pending.threadIds, pending);
      applyRef.current(pending.threadIds);
    });
    return () => {
      active = false;
      cancelMirror?.();
    };
  }, [persistSelection, version]);

  const sessionReady = useSession().status === "authenticated";
  useEffect(() => {
    if (!sessionReady) return;
    const ids = uniqueThreadIds([...selectedThreadIds]);
    if (sameThreadIds(ids, published.current)) return;
    return persistSelection(
      ids,
      readMailMultiSelection({ threadIds: ids, source: "ui" }),
    );
  }, [persistSelection, selectedThreadIds, sessionReady]);
}
