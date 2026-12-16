import {
  compareAndSetAppState,
  readAppState,
  readAppStateForCurrentTab,
} from "@agent-native/core/application-state";
import { getUserSetting } from "@agent-native/core/settings";

import { AGENT_DRAFT_SIGNAL_KEY } from "../../shared/agent-draft-signal.js";
import {
  AGENT_SENDS_KEY,
  appendAgentSend,
  attachmentKey,
  isSentComposeRequest,
  sameSentMail,
  type AgentSend,
} from "../../shared/agent-sent-reply.js";
import type { GmailSendOperation } from "../../shared/gmail-outbox.js";
import {
  GmailReadError,
  requireMail2GmailReadConnection,
} from "./gmail-connection.js";
import {
  getGmailDraft,
  htmlToText,
  listGmailDrafts,
} from "./gmail-draft-list.js";
import { deleteGmailDraft } from "./gmail-drafts.js";
import { listGmailSendAsForConnection } from "./gmail-send-as.js";
import { readSignatureMap } from "./mail-account-signatures.js";
import { readMailAutoBcc } from "./mail-auto-bcc.js";

const MAX_DRAFT_PAGES = 5;
const MAX_RECORD_ATTEMPTS = 5;

async function recordAgentSend(send: AgentSend): Promise<void> {
  for (let attempt = 0; attempt < MAX_RECORD_ATTEMPTS; attempt += 1) {
    const stored = await readAppState(AGENT_SENDS_KEY);
    if (
      await compareAndSetAppState(AGENT_SENDS_KEY, stored, {
        ...appendAgentSend(stored, send),
      })
    )
      return;
  }
  throw new Error("The sent email could not be recorded for open pages.");
}

async function readSignatures(
  ownerEmail: string,
  accountEmail: string,
): Promise<string[]> {
  const [aliases, stored] = await Promise.all([
    requireMail2GmailReadConnection(ownerEmail, accountEmail).then(
      listGmailSendAsForConnection,
    ),
    getUserSetting(ownerEmail, "mail-2.account-signatures"),
  ]);
  return [
    ...aliases.map((alias) => htmlToText(alias.signature ?? "")),
    ...Object.entries(readSignatureMap(stored))
      .filter(([key]) => key.trim().toLowerCase() === accountEmail)
      .map(([, signature]) => signature),
  ].filter((signature) => signature.trim());
}

async function removeSavedCopies(
  ownerEmail: string,
  send: AgentSend,
): Promise<void> {
  const account = { ownerEmail, accountEmail: send.accountEmail };
  const { autoBccAddresses } = await readMailAutoBcc(
    ownerEmail,
    send.accountEmail,
  );
  let signatures: string[] | undefined;
  let pageToken: string | undefined;
  for (let page = 0; page < MAX_DRAFT_PAGES; page += 1) {
    const listed = await listGmailDrafts({
      ...account,
      ...(pageToken ? { pageToken } : {}),
    });
    for (const { draftId, threadId, subject } of listed.drafts) {
      if (send.threadId ? threadId !== send.threadId : subject !== send.subject)
        continue;
      const draft = await getGmailDraft({ ...account, draftId }).catch(
        (error: unknown) => {
          if (
            error instanceof GmailReadError &&
            error.errorCode === "gmail_resource_not_found"
          )
            return null;
          throw error;
        },
      );
      if (!draft) continue;
      if (draft.hasAttachments || (!send.threadId && draft.threading)) continue;
      signatures ??= await readSignatures(ownerEmail, send.accountEmail).catch(
        (error: unknown) => {
          console.warn("[mail2-send] Signature unavailable", error);
          return [];
        },
      );
      if (
        sameSentMail(
          send,
          { ...draft, attachments: [] },
          { autoBccAddresses, signatures },
        )
      )
        await deleteGmailDraft({
          ...account,
          draftId,
          expectedMessageId: draft.messageId,
        });
    }
    pageToken = listed.nextPageToken;
    if (!pageToken) return;
  }
}

async function dropPendingCompose(send: AgentSend): Promise<void> {
  const [command, signal] = await Promise.all([
    readAppStateForCurrentTab("navigate"),
    readAppState(AGENT_DRAFT_SIGNAL_KEY),
  ]);
  await Promise.all([
    command && isSentComposeRequest(send, command)
      ? compareAndSetAppState("navigate", command, null)
      : undefined,
    signal && isSentComposeRequest(send, signal)
      ? compareAndSetAppState(AGENT_DRAFT_SIGNAL_KEY, signal, null)
      : undefined,
  ]);
}

export function isSendOutcomeUnknown(error: unknown): boolean {
  const code = (error as { errorCode?: unknown } | null)?.errorCode;
  return (
    code === "gmail_send_result_uncertain" || code === "gmail_send_in_progress"
  );
}

export async function retireAgentSentMail(input: {
  ownerEmail: string;
  accountEmail: string;
  mutationId: string;
  outcome: AgentSend["outcome"];
  draftId?: string;
  message: Pick<
    GmailSendOperation,
    "to" | "cc" | "bcc" | "subject" | "bodyText" | "attachments" | "threadId"
  >;
}): Promise<void> {
  const { message } = input;
  const send: AgentSend = {
    mutationId: input.mutationId,
    at: Date.now(),
    outcome: input.outcome,
    accountEmail: input.accountEmail.trim().toLowerCase(),
    to: message.to,
    cc: message.cc,
    bcc: message.bcc,
    subject: message.subject,
    bodyText: message.bodyText,
    attachments: (message.attachments ?? []).map(({ filename, data }) =>
      attachmentKey(filename, Buffer.byteLength(data, "base64")),
    ),
    ...(message.threadId ? { threadId: message.threadId } : {}),
    ...(input.draftId ? { draftId: input.draftId } : {}),
  };
  const retired = await Promise.allSettled([
    recordAgentSend(send),
    send.outcome === "sent" ? dropPendingCompose(send) : undefined,
    send.outcome === "sent" && !send.attachments.length
      ? removeSavedCopies(input.ownerEmail, send)
      : undefined,
  ]);
  for (const result of retired)
    if (result.status === "rejected")
      console.error(
        "[mail2-send] Retiring the sent copy failed",
        result.reason,
      );
}
