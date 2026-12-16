type ComposeReminder = {
  scheduledAt: Date;
  condition: "if-no-reply" | "regardless";
};

export function finishSimulatedSend({
  markDone,
  selectedItem,
  composeReminder,
  updateThreadTriage,
  setComposeReminder,
  setLocalDraftId,
  clearRecovery,
  setComposeNotice,
  notice,
  updateParams,
}: {
  markDone: boolean;
  selectedItem: { threadId: string } | null | undefined;
  composeReminder: ComposeReminder | null;
  updateThreadTriage: (
    patch: {
      isArchived?: boolean;
      reminderAt?: string | null;
      reminderReplyRule?: ComposeReminder["condition"];
    },
    threadId: string,
  ) => unknown;
  setComposeReminder: (reminder: null) => void;
  setLocalDraftId: (id: null) => void;
  clearRecovery: () => unknown;
  setComposeNotice: (notice: string) => void;
  notice: string;
  updateParams: (updates: Record<string, string | null>) => void;
}) {
  if (selectedItem && composeReminder) {
    void updateThreadTriage(
      {
        reminderAt: composeReminder.scheduledAt.toISOString(),
        reminderReplyRule: composeReminder.condition,
      },
      selectedItem.threadId,
    );
    setComposeReminder(null);
  }
  if (markDone && selectedItem) {
    void updateThreadTriage({ isArchived: true }, selectedItem.threadId);
  }
  setLocalDraftId(null);
  void clearRecovery();
  setComposeNotice(notice);
  updateParams({ compose: null, draftId: null, selectedDraft: null });
}
