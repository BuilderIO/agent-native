import { writeClientAppState } from "@agent-native/core/client/hooks";
import { useSession } from "@agent-native/core/client/use-session";
import { useEffect, useRef } from "react";

import { TAB_ID } from "../../lib/tab-id";
import type { MailComposeMode } from "./use-workspace-compose-navigation";

const COMPOSER_SYNC_DEBOUNCE_MS = 400;

export type ComposerAttachmentSummary = {
  filename: string;
  mimeType: string;
  size: number;
};

type ComposerSyncSnapshot = {
  composeOpen: boolean;
  composeMode: MailComposeMode;
  replyAll: boolean;
  threadId: string | null;
  draftId: string | null;
  messageId: string | null;
  text: string;
  to: string;
  cc: string;
  bcc: string;
  from: string | null;
  subject: string;
  attachments: ComposerAttachmentSummary[];
};

/**
 * Publishes the open composer, including text typed by hand and not yet saved,
 * so the agent's view-screen reads what the user sees. Closing publishes at once.
 */
export function useWorkspaceComposerSync({
  composeOpen,
  composeMode,
  replyAll,
  threadId,
  draftId,
  messageId,
  text,
  to,
  cc,
  bcc,
  from,
  subject,
  attachments,
}: ComposerSyncSnapshot) {
  const previousRef = useRef<ComposerSyncSnapshot | null>(null);
  const sessionReady = useSession().status === "authenticated";
  useEffect(() => {
    if (!sessionReady) return;
    const previous = previousRef.current;
    previousRef.current = {
      composeOpen,
      composeMode,
      replyAll,
      threadId,
      draftId,
      messageId,
      text,
      to,
      cc,
      bcc,
      from,
      subject,
      attachments,
    };
    const write = () =>
      void writeClientAppState(
        `mail-composer:${TAB_ID}`,
        composeOpen
          ? {
              open: true,
              mode:
                composeMode === "reply" && replyAll ? "reply-all" : composeMode,
              threadId: composeMode === "new" ? null : threadId,
              draftId,
              messageId,
              text,
              to,
              cc,
              bcc,
              from,
              subject,
              attachments,
            }
          : { open: false },
        { requestSource: TAB_ID },
      ).catch((error) => {
        console.error("Failed to sync the Mail composer state.", error);
      });
    const immediate =
      !composeOpen ||
      !previous ||
      !previous.composeOpen ||
      previous.composeMode !== composeMode ||
      previous.replyAll !== replyAll ||
      previous.threadId !== threadId ||
      previous.draftId !== draftId ||
      previous.messageId !== messageId ||
      previous.from !== from ||
      Math.abs(text.length - previous.text.length) > 1 ||
      Math.abs(to.length - previous.to.length) > 1 ||
      Math.abs(cc.length - previous.cc.length) > 1 ||
      Math.abs(bcc.length - previous.bcc.length) > 1 ||
      Math.abs(subject.length - previous.subject.length) > 1 ||
      attachmentsChanged(previous.attachments, attachments);
    if (immediate) {
      write();
      return;
    }
    const timer = setTimeout(write, COMPOSER_SYNC_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [
    composeOpen,
    composeMode,
    replyAll,
    threadId,
    draftId,
    messageId,
    text,
    to,
    cc,
    bcc,
    from,
    subject,
    attachments,
    sessionReady,
  ]);
}

function attachmentsChanged(
  previous: ComposerAttachmentSummary[],
  next: ComposerAttachmentSummary[],
): boolean {
  if (previous.length !== next.length) return true;
  return next.some((attachment, index) => {
    const candidate = previous[index];
    return (
      candidate === undefined ||
      candidate.filename !== attachment.filename ||
      candidate.size !== attachment.size ||
      candidate.mimeType !== attachment.mimeType
    );
  });
}
