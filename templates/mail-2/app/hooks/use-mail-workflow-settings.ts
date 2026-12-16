import { useCallback, useEffect, useRef } from "react";

import type { MailWorkflowSettings } from "../../shared/mail-workflow-settings";
import {
  saveMailSetting,
  useMailSettings,
} from "../components/settings/mail-settings-store";
import { useInboxFirstPaintDone } from "../lib/inbox-first-paint";
import { useActionMutation, useActionQuery } from "../lib/mail-action-hooks";

function storeLocally(
  key: "sendAndDone" | "includeSignatureOnReplies",
  value: boolean,
) {
  try {
    saveMailSetting(key, value);
  } catch {
    return;
  }
}

export function useMailWorkflowSettings() {
  const settings = useMailSettings();
  const firstPaintDone = useInboxFirstPaintDone();
  const query = useActionQuery<MailWorkflowSettings>(
    "get-mail-workflow-settings",
    undefined,
    { enabled: firstPaintDone },
  );
  const update = useActionMutation<
    MailWorkflowSettings,
    Partial<MailWorkflowSettings>
  >("update-mail-workflow-settings", { errorNotification: "shared" });
  const syncedRef = useRef<string | null>(null);

  useEffect(() => {
    const server = query.data;
    if (!server) return;
    const key = JSON.stringify(server);
    if (syncedRef.current === key) return;
    syncedRef.current = key;
    if (server.sendAndDone !== settings.sendAndDone) {
      storeLocally("sendAndDone", server.sendAndDone);
    }
    if (
      server.includeSignatureOnReplies !== settings.includeSignatureOnReplies
    ) {
      storeLocally(
        "includeSignatureOnReplies",
        server.includeSignatureOnReplies,
      );
    }
  }, [query.data, settings.sendAndDone, settings.includeSignatureOnReplies]);

  const persist = useCallback(
    (patch: Partial<MailWorkflowSettings>) => update.mutateAsync(patch),
    [update],
  );

  return {
    sendAndDone: settings.sendAndDone,
    includeSignatureOnReplies: settings.includeSignatureOnReplies,
    persist,
  };
}
