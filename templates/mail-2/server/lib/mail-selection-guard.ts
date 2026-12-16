/**
 * The UI writes `mail-selection` right after a thread is selected, but the
 * `navigation` state is debounced (see use-navigation-state.ts), so the first
 * contact/thread reads after a load can arrive before any navigation state
 * exists. A missing navigation state is not evidence of another destination;
 * only an explicit non-mail destination blocks the read.
 */
export function navigationAllowsMailRead(
  navigation: { destination?: unknown; view?: unknown } | null | undefined,
): boolean {
  if (!navigation) return true;
  const current = navigation.destination ?? navigation.view;
  return current === undefined || current === "mail";
}

/**
 * Resolve the conversation actually open in the Mail pane, distinguishing an
 * open thread view from a highlighted inbox-list cursor row.
 *
 * `mail-selection.openThreadId` is written immediately by the client on open
 * and close (null on list views). For legacy tabs that do not write
 * `openThreadId`, `navigation.threadId` distinguishes an open conversation
 * from a list view; if neither is present, fall back to `selectedThreadId`.
 */
export function resolveOpenConversationThreadId(input: {
  selection: Record<string, unknown> | null | undefined;
  navigation?: Record<string, unknown> | null | undefined;
}): string | null {
  const { selection, navigation } = input;
  if (selection && "openThreadId" in selection) {
    return typeof selection.openThreadId === "string" && selection.openThreadId
      ? selection.openThreadId
      : null;
  }
  if (navigation) {
    const destination = navigation.destination ?? navigation.view;
    if (destination === "mail") {
      return typeof navigation.threadId === "string" && navigation.threadId
        ? navigation.threadId
        : null;
    }
    if (destination !== undefined) {
      return null;
    }
  }
  return typeof selection?.selectedThreadId === "string" &&
    selection.selectedThreadId
    ? selection.selectedThreadId
    : null;
}

/**
 * An agent turn that writes to a thread other than the one the user has open
 * must confirm first: the id usually comes from the agent's own earlier calls,
 * not from the user. No open conversation means nothing to contradict.
 */
export function threadSelectionConflict(input: {
  requestedThreadId: string | undefined;
  selectedThreadId: unknown;
  userNamedThread: boolean | undefined;
}): { selectedThreadId: string; requestedThreadId: string } | null {
  const { requestedThreadId, selectedThreadId } = input;
  if (!requestedThreadId || input.userNamedThread) return null;
  if (typeof selectedThreadId !== "string" || !selectedThreadId) return null;
  if (selectedThreadId === requestedThreadId) return null;
  return { selectedThreadId, requestedThreadId };
}
