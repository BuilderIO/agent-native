export function continuesFromSavedHistory(input: {
  chunkCount: number;
  threadData: string | null | undefined;
  userMessageId: string;
}): boolean {
  if (input.chunkCount <= 1 || !input.threadData) return false;
  try {
    const repo = JSON.parse(input.threadData) as { messages?: unknown };
    return (
      Array.isArray(repo.messages) &&
      repo.messages.some(
        (message) =>
          (message as { id?: unknown } | null)?.id === input.userMessageId,
      )
    );
  } catch {
    // coercion-ok: unreadable history reaches the model as no history, so the question must be sent again
    return false;
  }
}
