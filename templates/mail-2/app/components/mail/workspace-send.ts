import {
  actionErrorMessage,
  invalidateForegroundActionQueries,
  type useActionMutation,
} from "@agent-native/core/client/hooks";
import type { useQueryClient } from "@tanstack/react-query";
import type {
  ComponentProps,
  Dispatch,
  RefObject,
  SetStateAction,
} from "react";
import { z } from "zod";

import { outgoingComposeBody } from "../../lib/compose-draft-body";
import { replyFallbackSubject } from "../compose/mail-draft-content";
import { saveDraftReminder } from "../reminders/compose-draft-reminder";
import type { LocalComposeDeferredSelection } from "./LocalCompose";
import type { LocalCompose } from "./LocalCompose";
import { getReplyThreading } from "./mail-workspace-utils";
import { sendAndMarkDone } from "./send-and-done";
import { sendThreadToMarkDone } from "./send-mark-done";
import type { InboxThreadItem } from "./types";
import type { MailComposeMode } from "./use-workspace-compose-navigation";
import type { GmailDraftThreading } from "./workspace-composer-shortcut";

type SendMutation = ReturnType<
  typeof useActionMutation<undefined, undefined, "send-gmail-message">
>;
type DraftMutation = ReturnType<
  typeof useActionMutation<undefined, undefined, "manage-gmail-draft">
>;
// The shared action registry reports these results as unknown, so read the
// fields this flow uses from the validated payload instead of trusting it.
const sendResultSchema = z
  .object({
    status: z.string().optional(),
    reminderStatus: z.string().optional(),
    result: z.object({ status: z.string().optional() }).optional(),
  })
  .passthrough();
const unresolvedSendIds = new Map<string, string>();
function sendIdFor(key: string) {
  let id = unresolvedSendIds.get(key);
  if (!id) {
    id = crypto.randomUUID();
    unresolvedSendIds.set(key, id);
  }
  return id;
}
export function resetUnresolvedSendIds() {
  unresolvedSendIds.clear();
}
export async function withUnresolvedScheduleId<T>(
  request: { accountEmail: string; message: unknown },
  attempt: (clientMutationId: string) => Promise<T>,
): Promise<T> {
  const key = JSON.stringify([
    "schedule",
    request.accountEmail,
    request.message,
  ]);
  try {
    const result = await attempt(sendIdFor(key));
    unresolvedSendIds.delete(key);
    return result;
  } catch (error) {
    if ((error as { status?: unknown } | null)?.status === 409)
      unresolvedSendIds.delete(key);
    throw error;
  }
}

export function createWorkspaceSend({
  composeReminder,
  setComposeReminder,
  ownerEmail,
  sendingGmailRef,
  savingGmailDraftRef,
  setComposeNotice,
  t,
  sampleMode,
  gmailConnected,
  gmailCanWrite,
  gmailAccountEmail,
  localDraftId,
  gmailDraftHasAttachments,
  composeMode,
  gmailDraftThreading,
  selectedItem,
  threadId,
  setIsSendingGmail,
  gmailSendMutation,
  updateThreadTriage,
  gmailDraftMutation,
  reportGmailActionError,
  setGmailActionError,
  setLocalDraftId,
  queryClient,
  updateParams,
}: {
  composeReminder: Extract<
    LocalComposeDeferredSelection,
    { kind: "remind-me" }
  > | null;
  setComposeReminder: Dispatch<
    SetStateAction<Extract<
      LocalComposeDeferredSelection,
      { kind: "remind-me" }
    > | null>
  >;
  ownerEmail: string | undefined;
  sendingGmailRef: RefObject<boolean>;
  savingGmailDraftRef: RefObject<boolean>;
  setComposeNotice: Dispatch<SetStateAction<string>>;
  t: (key: string) => string;
  sampleMode: boolean;
  gmailConnected: boolean | undefined;
  gmailCanWrite: boolean | undefined;
  gmailAccountEmail: string | undefined;
  localDraftId: string | null;
  gmailDraftHasAttachments: boolean;
  composeMode: MailComposeMode;
  gmailDraftThreading: GmailDraftThreading | null;
  selectedItem: InboxThreadItem | null;
  threadId: string | null;
  setIsSendingGmail: Dispatch<SetStateAction<boolean>>;
  gmailSendMutation: SendMutation;
  updateThreadTriage: (
    patch: {
      isArchived?: boolean;
      reminderAt?: string | null;
      reminderReplyRule?: "if-no-reply" | "regardless";
    },
    threadId?: string,
  ) => void;
  gmailDraftMutation: DraftMutation;
  reportGmailActionError: (error: unknown) => void;
  setGmailActionError: Dispatch<SetStateAction<string>>;
  setLocalDraftId: Dispatch<SetStateAction<string | null>>;
  queryClient: ReturnType<typeof useQueryClient>;
  updateParams: (
    updates: Record<string, string | null>,
    replace?: boolean,
  ) => void;
}) {
  const sendLocal = (
    draft: Parameters<ComponentProps<typeof LocalCompose>["onSendLocal"]>[0],
    recipients: Parameters<
      ComponentProps<typeof LocalCompose>["onSendLocal"]
    >[1],
    markDone = false,
  ) => {
    if (sendingGmailRef.current || savingGmailDraftRef.current) return;
    if (!recipients.to.length) {
      setComposeNotice(t("mail.compose.invalidRecipient"));
      return;
    }
    if (sampleMode) {
      if (composeReminder && selectedItem) {
        updateThreadTriage(
          {
            reminderAt: composeReminder.scheduledAt.toISOString(),
            reminderReplyRule: composeReminder.condition,
          },
          selectedItem.threadId,
        );
        setComposeReminder(null);
      }
      setComposeNotice(t("mail.compose.simulatedSendNotice"));
      return;
    }
    if (!gmailConnected) {
      setComposeNotice(t("mail.workspace.noAccountConnected"));
      return;
    }
    if (!gmailCanWrite || !gmailAccountEmail) {
      setComposeNotice(t("mail.compose.gmailActionError"));
      return;
    }
    if (localDraftId && gmailDraftHasAttachments) {
      setComposeNotice(t("mail.compose.gmailActionError"));
      return;
    }
    const threading =
      composeMode === "reply"
        ? (gmailDraftThreading ?? getReplyThreading(selectedItem, threadId))
        : null;
    if (composeMode === "reply" && !threading) {
      setComposeNotice(t("mail.compose.gmailActionError"));
      return;
    }
    const subject =
      composeMode === "reply"
        ? replyFallbackSubject(draft.subject, selectedItem?.subject)
        : draft.subject;
    sendingGmailRef.current = true;
    setIsSendingGmail(true);
    void (async () => {
      let reminderStatus: string | undefined;
      const result = await sendAndMarkDone(
        async () => {
          const message = {
            to: recipients.to,
            cc: recipients.cc,
            bcc: recipients.bcc,
            subject,
            ...outgoingComposeBody(draft),
            ...(threading ?? {}),
          };
          const sendKey = JSON.stringify([gmailAccountEmail, message]);
          const sent = await gmailSendMutation.mutateAsync({
            accountEmail: gmailAccountEmail,
            clientMutationId: sendIdFor(sendKey),
            ...(recipients.managedAutoBcc?.length
              ? { autoBccManaged: recipients.managedAutoBcc }
              : {}),
            message,
            ...(composeReminder
              ? {
                  reminder: {
                    until: composeReminder.scheduledAt.toISOString(),
                    replyRule: composeReminder.condition,
                  },
                }
              : {}),
          });
          unresolvedSendIds.delete(sendKey);
          const parsed = sendResultSchema.safeParse(sent);
          if (!parsed.success) return {};
          reminderStatus = parsed.data.reminderStatus;
          const { status, result: sendResult } = parsed.data;
          return {
            ...(status !== undefined ? { status } : {}),
            ...(sendResult?.status !== undefined
              ? { result: { status: sendResult.status } }
              : {}),
          };
        },
        sendThreadToMarkDone({
          markDone,
          composeMode,
          replyThreadId: threading?.threadId,
          sourceThreadId: selectedItem?.threadId ?? threadId,
        }) ?? undefined,
        (id) => updateThreadTriage({ isArchived: true }, id),
      );
      if (!result) {
        setComposeNotice(t("mail.compose.gmailActionError"));
        return;
      }
      const reminderFailed = Boolean(
        composeReminder &&
        ![
          "scheduled",
          "cancelled",
          "completed",
          "queued",
          "processing",
        ].includes(reminderStatus ?? ""),
      );
      const reminderConfirmed = Boolean(
        composeReminder &&
        ["scheduled", "completed", "queued", "processing"].includes(
          reminderStatus ?? "",
        ),
      );
      if (composeReminder && !reminderFailed) {
        void queryClient.invalidateQueries({
          queryKey: ["action", "list-inbox-threads"],
        });
        void queryClient.invalidateQueries({
          queryKey: ["action", "get-gmail-thread"],
        });
      }
      const savedDraftId = localDraftId;
      if (savedDraftId && ownerEmail)
        saveDraftReminder(ownerEmail, gmailAccountEmail, savedDraftId, null);
      let draftRemoved = true;
      if (savedDraftId) {
        try {
          await gmailDraftMutation.mutateAsync({
            operation: "delete",
            accountEmail: gmailAccountEmail,
            id: savedDraftId,
          });
        } catch (error) {
          draftRemoved = false;
          reportGmailActionError(error);
        }
      }
      setGmailActionError("");
      setLocalDraftId(null);
      setComposeReminder(null);
      const sentKey = sentNoticeKey(composeMode, markDone);
      setComposeNotice(
        `${t(sentKey)}${draftRemoved ? "" : ` ${t("mail.compose.discardDraftError")}`}${reminderFailed ? ` ${t("mail.compose.remindMe")}: ${t("mail.compose.gmailActionError")}` : ""}${reminderConfirmed ? ` ${t("mail.thread.reminderSetTitle")}. ${t("mail.thread.reminderSetBody")}` : ""}`,
      );
      void invalidateForegroundActionQueries(
        queryClient,
        { queryKey: ["action", "list-gmail-drafts"] },
        true,
        { cancelRefetch: false },
      );
      updateParams({ compose: null, draftId: null, selectedDraft: null });
    })()
      .catch((error) => {
        reportGmailActionError(error);
        setComposeNotice(
          actionErrorMessage(error) ?? t("mail.compose.gmailActionError"),
        );
      })
      .finally(() => {
        sendingGmailRef.current = false;
        setIsSendingGmail(false);
      });
  };

  return sendLocal;
}

/** The sent notice names what went out: a reply, a forward or a new message. */
export function sentNoticeKey(
  composeMode: "new" | "reply" | "forward" | undefined,
  markDone: boolean,
) {
  if (composeMode === "forward")
    return markDone
      ? "mail.compose.forwardedMarkedDone"
      : "mail.compose.messageForwarded";
  if (composeMode === "reply")
    return markDone
      ? "mail.compose.replySentMarkedDone"
      : "mail.compose.replySent";
  return "mail.compose.messageSent";
}
