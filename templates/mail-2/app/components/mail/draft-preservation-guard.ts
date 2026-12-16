/**
 * Decides whether reopening a Gmail draft must be refused with the
 * "content that can't be safely preserved here" warning.
 *
 * Kept as a pure function so the four independent conditions can be tested
 * without a rendered composer. The `isStandalone` check is deliberately
 * `=== false`: an undefined flag means the thread membership was never
 * computed (the detail path only computes it when it fetched attachment
 * data), and treating "unknown" as "unsafe" turned ordinary subject-only
 * drafts into a warning that the tester could not clear.
 */
export interface DraftPreservationDraft {
  messageId: string;
  threadId?: string | undefined;
  threading?: unknown;
  hasAttachments: boolean;
  attachments?: unknown[] | undefined;
  preservationSupported: boolean;
  isStandalone?: boolean | undefined;
}

export interface DraftPreservationLocal {
  providerHasAttachments?: boolean | undefined;
  providerMessageId?: string | null | undefined;
}

export function draftPreservationBlocked(input: {
  draft: DraftPreservationDraft;
  local: DraftPreservationLocal | null;
  cachedAttachments: unknown[] | null;
}): boolean {
  const { draft, local, cachedAttachments } = input;
  return Boolean(
    Boolean(
      local?.providerHasAttachments ||
      (local?.providerMessageId && local.providerMessageId !== draft.messageId),
    ) ||
    (!draft.preservationSupported && !cachedAttachments) ||
    (draft.hasAttachments && !draft.attachments && !cachedAttachments) ||
    Boolean(draft.threadId && !draft.threading && draft.isStandalone === false),
  );
}

export function draftBlockedNoticeKey({
  remote,
  localDraftId,
  providerMessageId,
}: {
  remote: { draftId: string; messageId: string } | null;
  localDraftId: string | null;
  providerMessageId: string | null;
}) {
  return remote &&
    providerMessageId &&
    remote.draftId === localDraftId &&
    remote.messageId !== providerMessageId
    ? "mail.compose.draftChangedElsewhere"
    : "mail.compose.draftContentUnavailable";
}
