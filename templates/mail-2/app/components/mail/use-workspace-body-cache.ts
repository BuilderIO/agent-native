import { actionErrorMessage } from "@agent-native/core/client/hooks";
import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";

import type { InboxThreadDetailResult } from "../../../shared/thread-detail";
import type { useMailLocalInbox } from "../../hooks/use-mail-local-inbox";

export function useWorkspaceBodyCache({
  queryFetching,
  detailData,
  threadId,
  store,
  setGmailActionError,
  t,
}: {
  queryFetching: boolean;
  detailData: InboxThreadDetailResult | undefined;
  threadId: string | null;
  store: ReturnType<typeof useMailLocalInbox>["store"];
  setGmailActionError: Dispatch<SetStateAction<string>>;
  t: (key: string) => string;
}) {
  const bodyReadVersionRef = useRef<{
    threadId: string;
    historyId: string | null | undefined;
    generation: number | undefined;
    fetching: boolean;
  } | null>(null);
  if (
    queryFetching &&
    (!bodyReadVersionRef.current?.fetching ||
      bodyReadVersionRef.current.threadId !== threadId)
  )
    bodyReadVersionRef.current = {
      threadId: threadId ?? "",
      historyId: store?.getThreadHistoryId(threadId ?? ""),
      generation: store?.getBodyReadGeneration(threadId ?? ""),
      fetching: true,
    };
  if (!queryFetching && bodyReadVersionRef.current)
    bodyReadVersionRef.current.fetching = false;
  useEffect(() => {
    const detail = detailData;
    const version = bodyReadVersionRef.current;
    if (
      !store ||
      !detail ||
      detail.threadId !== threadId ||
      !version ||
      version.threadId !== threadId ||
      version.historyId === undefined ||
      version.generation === undefined
    )
      return;
    void store
      .cacheBody(detail, version.historyId, version.generation)
      .catch((error) =>
        setGmailActionError(
          actionErrorMessage(error) ?? t("mail.workspace.sharing.loadFailed"),
        ),
      );
  }, [detailData, store, threadId, t]);
}
