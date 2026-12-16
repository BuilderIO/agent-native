import { callAction } from "@agent-native/core/client/hooks";
import { useEffect, useState } from "react";

import type { EvaluateAiSplitBatchResult } from "../../../shared/mail-ai-split";
import type { MailSplitDefinition } from "../../../shared/mail-local-types";
import { isAiSplitDefinition } from "../../../shared/mail-split-definition";
import { MAIL_INBOX_PUSH_EVENT } from "../../lib/mail-inbox-push-events";

type Counts = Record<string, { total: number; complete: boolean }>;

export function useAiSplitCounts({
  enabled,
  accountEmail,
  splits,
  settingsRevision,
  activeSplitId,
}: {
  enabled: boolean;
  accountEmail: string | undefined;
  splits: readonly MailSplitDefinition[];
  settingsRevision: number;
  activeSplitId: string;
}): Counts {
  const ids =
    enabled && accountEmail
      ? splits
          .filter(
            (split) =>
              isAiSplitDefinition(split) && split.externalId !== activeSplitId,
          )
          .map((split) => split.externalId)
      : [];
  const scope = JSON.stringify([accountEmail, settingsRevision]);
  const idsKey = JSON.stringify(ids);
  const [state, setState] = useState<{ scope: string; counts: Counts }>({
    scope: "",
    counts: {},
  });

  useEffect(() => {
    if (!enabled || !accountEmail || !ids.length) return;
    const controller = new AbortController();
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    const refresh = async (splitId: string) => {
      try {
        const result = await callAction<EvaluateAiSplitBatchResult>(
          "list-split-tagged-threads",
          { accountEmail, splitId, offset: 0, batchSize: 1 },
          { method: "POST", uiOnly: true, signal: controller.signal },
        );
        if (
          controller.signal.aborted ||
          result.settingsRevision !== settingsRevision
        )
          return;
        setState((previous) => ({
          scope,
          counts: {
            ...(previous.scope === scope ? previous.counts : {}),
            [splitId]: {
              total: result.totalCandidates,
              complete:
                !result.classificationPending && result.aiStatus === "ok",
            },
          },
        }));
        if (result.classificationPending)
          timers.set(
            splitId,
            setTimeout(() => void refresh(splitId), 2000),
          );
      } catch {}
    };
    const normalizedAccount = accountEmail.trim().toLowerCase();
    const refreshAll = () => {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
      for (const id of ids) void refresh(id);
    };
    const onPush = (event: Event) => {
      const pushed = (
        event as CustomEvent<{ accountEmail?: unknown } | undefined>
      ).detail?.accountEmail;
      if (
        typeof pushed === "string" &&
        pushed.trim().toLowerCase() !== normalizedAccount
      )
        return;
      refreshAll();
    };
    refreshAll();
    window.addEventListener(MAIL_INBOX_PUSH_EVENT, onPush);
    return () => {
      controller.abort();
      for (const timer of timers.values()) clearTimeout(timer);
      window.removeEventListener(MAIL_INBOX_PUSH_EVENT, onPush);
    };
  }, [scope, idsKey]);

  return enabled && state.scope === scope ? state.counts : {};
}
