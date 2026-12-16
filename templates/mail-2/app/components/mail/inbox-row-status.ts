type RowStatusLabels = {
  unread: string;
  starred: string;
  unreadStarred: string;
  reminder: string;
  reminderStarred: string;
};

const englishLabels: RowStatusLabels = {
  unread: "Unread",
  starred: "Starred",
  unreadStarred: "Unread and starred",
  reminder: "Conversation returned from a Reminder",
  reminderStarred: "Conversation returned from a Reminder, starred",
};

export function inboxRowStatusLabel(
  state: {
    reminderUnread: boolean;
    isUnread?: boolean;
    isStarred?: boolean;
  },
  labels: RowStatusLabels = englishLabels,
): string {
  if (state.reminderUnread)
    return state.isStarred ? labels.reminderStarred : labels.reminder;
  if (state.isUnread)
    return state.isStarred ? labels.unreadStarred : labels.unread;
  return labels.starred;
}
