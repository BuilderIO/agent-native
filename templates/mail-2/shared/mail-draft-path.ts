export function mailDraftPath(input: {
  accountEmail: string;
  draftId: string;
  threadId?: string | null | undefined;
  messageId?: string | undefined;
}): string {
  const params = new URLSearchParams({
    destination: "mail",
    account: input.accountEmail,
    ...(input.threadId
      ? { thread: input.threadId }
      : { folder: "drafts", selectedDraft: input.draftId }),
    draftId: input.draftId,
  });
  if (input.messageId) params.set("draftMessageId", input.messageId);
  return `/home?${params.toString()}`;
}
