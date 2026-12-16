export function resolveReminderUnreadLabel<
  T extends { id: string; identity?: string | undefined },
>(labels: readonly T[]): T | undefined {
  return labels.find((label) => label.identity === "reminder-unread");
}

export function resolveAccountLabelByName<
  T extends { id: string; name: string; type?: string | undefined },
>(labels: readonly T[], name: string | null): T | undefined {
  if (!name) return undefined;
  let selected: T | undefined;
  for (const label of labels) {
    if (
      label.name === name &&
      (selected?.type !== "system" || label.type === "system")
    )
      selected = label;
  }
  return selected;
}

export function reminderLabelSettingKey(accountEmail: string): string {
  return `mail-2.reminder-label-name.v1:${accountEmail.trim().toLowerCase()}`;
}
