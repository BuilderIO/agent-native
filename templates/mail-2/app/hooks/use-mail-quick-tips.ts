import { useCallback, useEffect, useState } from "react";

import type { MailQuickTipsSettings } from "../../shared/mail-quick-tips-settings";
import {
  saveMailSetting,
  useMailSettings,
} from "../components/settings/mail-settings-store";
import { useInboxFirstPaintDone } from "../lib/inbox-first-paint";
import { useActionMutation, useActionQuery } from "../lib/mail-action-hooks";

// The Quick Tips show/hide preference is an app setting: it lives in the
// server-backed action surface (`get-mail-quick-tips` /
// `update-mail-quick-tips`) so the UI, the command palette and the agent all
// change the same value. `mail-settings-store` stays the synchronous local
// cache the workspace and palette read while the query is in flight, and the
// server value is mirrored into it when it arrives.
function storeLocally(enabled: boolean) {
  try {
    saveMailSetting("quickTipsEnabled", enabled);
  } catch {
    // No browser store (SSR/tests); the action remains the source.
  }
}

export function useMailQuickTips() {
  const settings = useMailSettings();
  const firstPaintDone = useInboxFirstPaintDone();
  const query = useActionQuery<MailQuickTipsSettings>(
    "get-mail-quick-tips",
    undefined,
    { enabled: firstPaintDone },
  );
  const update = useActionMutation<MailQuickTipsSettings, { enabled: boolean }>(
    "update-mail-quick-tips",
    { errorNotification: "shared" },
  );
  const serverEnabled = query.data?.enabled;
  const localEnabled = settings.quickTipsEnabled;
  // Keep the user's just-clicked value until the server catches up, so a
  // still-stale query result cannot flip the bar back mid-request.
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const [settledAt, setSettledAt] = useState<number | null>(null);
  const dataUpdatedAt = query.dataUpdatedAt ?? 0;

  useEffect(() => {
    if (serverEnabled === undefined) return;
    if (optimistic !== null) {
      if (
        serverEnabled === optimistic ||
        (settledAt !== null && dataUpdatedAt > settledAt)
      ) {
        setOptimistic(null);
        setSettledAt(null);
      }
      return;
    }
    if (serverEnabled === localEnabled) return;
    try {
      saveMailSetting("quickTipsEnabled", serverEnabled);
    } catch {
      // No browser store (SSR/tests); the server value still applies.
    }
  }, [serverEnabled, localEnabled, optimistic, settledAt, dataUpdatedAt]);

  const setEnabled = useCallback(
    (enabled: boolean) => {
      setOptimistic(enabled);
      setSettledAt(null);
      storeLocally(enabled);
      void update
        .mutateAsync({ enabled })
        .then(() => setSettledAt(Date.now()))
        .catch(() => {
          setOptimistic(null);
          storeLocally(!enabled);
        });
    },
    [update],
  );

  return { enabled: optimistic ?? serverEnabled ?? localEnabled, setEnabled };
}
