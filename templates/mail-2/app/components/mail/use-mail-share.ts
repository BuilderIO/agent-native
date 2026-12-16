import { appPath } from "@agent-native/core/client/api-path";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import type { SharedConversationKind } from "../../../shared/shared-conversation.js";
import {
  invalidateForegroundActionQueries,
  useActionMutation,
  useActionQuery,
} from "../../lib/mail-action-hooks";

export type MailShareLink = { token: string; path: string; url: string };

export type MailShareState =
  | { status: "loading" }
  | { status: "private" }
  /** The share state could not be read; never shown as private. */
  | { status: "unavailable" }
  | ({ status: "shared" } & MailShareLink);

export type MailShareDraftContent = {
  draftId: string;
  subject: string;
  to: string;
  body: string;
};

type ShareTarget = {
  kind: SharedConversationKind;
  accountEmail: string | null | undefined;
  threadId: string | null | undefined;
  /** The draft to share; required for kind draft. */
  draft?: MailShareDraftContent | null;
  enabled?: boolean;
};

/** The link a person copies: this origin and base path, never a server guess. */
export function absoluteShareUrl(link: MailShareLink): string {
  return new URL(appPath(link.path), window.location.origin).toString();
}

/**
 * One conversation's (or draft's) link-sharing state and its share and stop
 * actions. Every call goes through the share actions; nothing is stored here.
 */
export function useMailShare({
  kind,
  accountEmail,
  threadId,
  draft = null,
  enabled = true,
}: ShareTarget) {
  const queryClient = useQueryClient();
  const targetId = kind === "draft" ? (draft?.draftId ?? null) : threadId;
  const active = enabled && Boolean(accountEmail && targetId);
  const state = useActionQuery(
    "get-mail-share-state",
    { accountEmail: accountEmail ?? "", kind, targetId: targetId ?? "" },
    { uiOnly: true, method: "GET", enabled: active, retry: false },
  );
  const shareThread = useActionMutation("share-mail-thread", {
    skipActionQueryInvalidation: true,
  });
  const shareDraft = useActionMutation("share-mail-draft", {
    skipActionQueryInvalidation: true,
  });
  const unshareThread = useActionMutation("unshare-mail-thread", {
    skipActionQueryInvalidation: true,
  });
  const unshareDraft = useActionMutation("unshare-mail-draft", {
    skipActionQueryInvalidation: true,
  });

  const refresh = useCallback(
    // Always after the person's own click, so the readback is a foreground read.
    () =>
      invalidateForegroundActionQueries(
        queryClient,
        { queryKey: ["action", "get-mail-share-state"] },
        true,
      ),
    [queryClient],
  );

  const share = useCallback(
    async (participants: string[] = []): Promise<MailShareLink> => {
      if (!accountEmail) throw new Error("No conversation to share.");
      try {
        if (kind === "draft") {
          if (!draft) throw new Error("No draft to share.");
          return await shareDraft.mutateAsync({
            accountEmail,
            ...(threadId ? { threadId } : {}),
            draftId: draft.draftId,
            subject: draft.subject,
            to: draft.to,
            body: draft.body,
            participants,
          });
        }
        if (!threadId) throw new Error("No conversation to share.");
        return await shareThread.mutateAsync({
          accountEmail,
          threadId,
          participants,
        });
      } finally {
        void refresh();
      }
    },
    [accountEmail, draft, kind, refresh, shareDraft, shareThread, threadId],
  );

  const refetchState = state.refetch;
  const stop = useCallback(async (): Promise<void> => {
    try {
      let result: { revoked: boolean };
      if (kind === "draft") {
        if (!draft || !accountEmail)
          throw new Error("No draft to stop sharing.");
        result = await unshareDraft.mutateAsync({
          accountEmail,
          draftId: draft.draftId,
        });
      } else if (threadId && accountEmail) {
        result = await unshareThread.mutateAsync({ accountEmail, threadId });
      } else {
        throw new Error("No conversation to stop sharing.");
      }
      // revoked: false means no live link was found; only a fresh read that
      // shows the link gone confirms the stop, otherwise it is a failure.
      if (!result.revoked) {
        const readback = await refetchState();
        if (readback.isError || readback.data?.shared !== false)
          throw new Error("Sharing was not stopped.");
      }
    } catch (error) {
      console.warn("[mail] could not stop sharing", error);
      throw error;
    } finally {
      void refresh();
    }
  }, [
    draft,
    accountEmail,
    kind,
    refetchState,
    refresh,
    threadId,
    unshareDraft,
    unshareThread,
  ]);

  const data = state.data;
  const current: MailShareState = !active
    ? { status: "private" }
    : state.isError
      ? { status: "unavailable" }
      : !data
        ? { status: "loading" }
        : data.shared
          ? {
              status: "shared",
              token: data.token,
              path: data.path,
              url: data.url,
            }
          : { status: "private" };

  return {
    state: current,
    share,
    stop,
    refresh,
    busy:
      shareThread.isPending ||
      shareDraft.isPending ||
      unshareThread.isPending ||
      unshareDraft.isPending,
  };
}
