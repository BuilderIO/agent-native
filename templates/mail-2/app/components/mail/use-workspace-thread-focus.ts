import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";

import type { InboxThreadMessage } from "../../../shared/thread-detail";
import { initialSelectedMessage } from "./thread-message-state";

export function useWorkspaceThreadFocus({
  threadId,
  selectedThreadId,
  threadMessages,
  setFocusedThreadMessage,
  showTrashedMessageMarkers = true,
}: {
  threadId: string | null;
  selectedThreadId: string | undefined;
  threadMessages: InboxThreadMessage[] | undefined;
  showTrashedMessageMarkers?: boolean;
  setFocusedThreadMessage: Dispatch<
    SetStateAction<{ threadId: string; messageId: string } | null>
  >;
}) {
  const initialFocusThread = useRef<string | null>(null);
  const focusScope = JSON.stringify([threadId, showTrashedMessageMarkers]);
  useEffect(() => {
    if (initialFocusThread.current !== focusScope) {
      initialFocusThread.current = null;
    }
    if (
      !threadId ||
      initialFocusThread.current ||
      selectedThreadId !== threadId ||
      !threadMessages?.length
    )
      return;
    const message = initialSelectedMessage(
      threadMessages,
      showTrashedMessageMarkers,
    );
    if (message) {
      initialFocusThread.current = focusScope;
      setFocusedThreadMessage({ threadId, messageId: message.id });
    }
  }, [
    threadId,
    selectedThreadId,
    threadMessages,
    showTrashedMessageMarkers,
    focusScope,
  ]);
}
