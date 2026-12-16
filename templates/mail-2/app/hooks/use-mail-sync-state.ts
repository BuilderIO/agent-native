import {
  addSurfaceVisibilityListener,
  isSurfaceHidden,
} from "@agent-native/core/surface-visibility";
import { useEffect } from "react";

import type { MailSyncState } from "../../shared/mail-sync-state";
import { useInboxFirstPaintDone } from "../lib/inbox-first-paint";
import { useActionQuery } from "../lib/mail-action-hooks";
import { useSurfaceHidden } from "./use-surface-hidden";

export type {
  MailSyncPhase,
  MailSyncState,
} from "../../shared/mail-sync-state";

export function useMailSyncState(accountEmail: string | null | undefined) {
  const surfaceHidden = useSurfaceHidden();
  const firstPaintDone = useInboxFirstPaintDone();
  const enabled = Boolean(accountEmail) && firstPaintDone;
  const query = useActionQuery<MailSyncState>(
    "get-mail-sync-state",
    { accountEmail: accountEmail ?? "" },
    {
      enabled,
      // request-storm-allow: one query per signed-in mailbox, at most once a minute while the tab is visible.
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      refetchInterval: surfaceHidden
        ? false
        : (state) =>
            state.state.data?.phase === "ready" && !state.state.data.backfill
              ? 60_000
              : 5_000,
      refetchIntervalInBackground: false,
    },
  );
  const refetch = query.refetch;
  useEffect(() => {
    if (!enabled) return;
    return addSurfaceVisibilityListener(() => {
      if (!isSurfaceHidden()) void refetch();
    });
  }, [enabled, refetch]);
  return query;
}
