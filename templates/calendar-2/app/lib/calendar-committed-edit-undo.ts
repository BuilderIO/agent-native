export type CommittedTitleUndo = {
  eventId: string;
  title: string;
  savedTitle: string;
  recurrenceScope?: "all" | "following";
};

export function committedTitleUndo(input: {
  eventId: string;
  openedTitle: string;
  savedTitle: string;
  saved: boolean;
  recurrenceScope?: "all" | "following";
}): CommittedTitleUndo | null {
  if (!input.saved || input.savedTitle === input.openedTitle) return null;
  return {
    eventId: input.eventId,
    title: input.openedTitle,
    savedTitle: input.savedTitle,
    ...(input.recurrenceScope
      ? { recurrenceScope: input.recurrenceScope }
      : {}),
  };
}

export function runCalendarUndo(
  undoPendingDelete: (() => boolean) | null | undefined,
  undoAutosavedCreate: () => boolean,
  undoCommittedTitle: () => boolean,
): boolean {
  return undoPendingDelete?.() || undoAutosavedCreate() || undoCommittedTitle();
}
