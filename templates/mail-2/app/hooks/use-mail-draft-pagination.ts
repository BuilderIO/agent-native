import { isSurfaceHidden } from "@agent-native/core/surface-visibility";
import { useCallback, useEffect, useState } from "react";

import type { listGmailDrafts } from "../../server/lib/gmail-draft-list.js";
import { callInteractiveMailAction as callAction } from "../lib/mail-action-hooks";
import { useMailDraftContinuation } from "./use-mail-draft-continuation";
import { useMailDraftSession } from "./use-mail-draft-session";

type DraftPage = Awaited<ReturnType<typeof listGmailDrafts>>;

export function useMailDraftPagination({
  accountEmail,
  enabled,
  firstPage,
  viewerScope,
}: {
  accountEmail: string | null;
  enabled: boolean;
  firstPage: DraftPage | undefined;
  viewerScope: readonly unknown[];
}) {
  const { session, state } = useMailDraftSession(accountEmail, viewerScope);
  const { pages } = state;
  const lastPage = pages[pages.length - 1];
  const page = lastPage?.result ?? firstPage;
  const nextPageToken = lastPage?.result.partialError
    ? lastPage.cursor
    : page?.nextPageToken;
  const notBefore = page?.nextPageNotBefore ?? 0;
  const [now, setNow] = useState(Date.now);
  const waiting = notBefore > Math.max(now, Date.now());
  useEffect(() => {
    if (!enabled || !waiting) return;
    const timer = setTimeout(
      () => setNow(Date.now()),
      Math.max(0, notBefore - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [enabled, waiting, notBefore, now]);
  const seen = new Set<string>();
  const drafts = [firstPage, ...pages.map((page) => page.result)].flatMap(
    (page) =>
      (page?.drafts ?? []).filter((draft) => {
        if (seen.has(draft.draftId)) return false;
        seen.add(draft.draftId);
        return true;
      }),
  );

  const loadMore = useCallback(async () => {
    if (
      !enabled ||
      isSurfaceHidden() ||
      !accountEmail ||
      !nextPageToken ||
      Date.now() < notBefore
    )
      return;
    const current = session.getSnapshot();
    if (current.loading || current.tokens.has(nextPageToken)) return;
    current.tokens.add(nextPageToken);
    session.update({ loading: true, error: false });
    try {
      const page = await callAction<DraftPage>(
        "list-gmail-drafts",
        { accountEmail, pageToken: nextPageToken },
        { method: "GET", uiOnly: true },
      );
      if (session.getSnapshot().generation !== current.generation) return;
      if (
        !page.partialError &&
        page.nextPageToken &&
        current.tokens.has(page.nextPageToken)
      )
        throw new Error("Draft pagination did not advance.");
      session.update({
        pages: [
          ...current.pages.filter((entry) => entry.cursor !== nextPageToken),
          { cursor: nextPageToken, result: page },
        ],
        loading: false,
        error: Boolean(page.partialError),
      });
    } catch {
      if (session.getSnapshot().generation === current.generation)
        session.update({ loading: false, error: true });
    }
  }, [accountEmail, enabled, nextPageToken, notBefore, session]);

  const retryLoadMore = useCallback(async () => {
    const current = session.getSnapshot();
    if (!current.error || current.loading || !nextPageToken) return;
    current.tokens.delete(nextPageToken);
    await loadMore();
  }, [loadMore, nextPageToken, session]);

  useMailDraftContinuation({
    session,
    enabled: enabled && Boolean(lastPage?.result.partialError),
    cursor: lastPage?.cursor,
    notBefore: lastPage?.result.nextPageNotBefore,
    resume: retryLoadMore,
  });

  return {
    drafts,
    hasMore: enabled && Boolean(nextPageToken),
    isLoadingMore: state.loading || (enabled && waiting),
    loadMoreError: state.error,
    loadMore,
    retryLoadMore,
  };
}
