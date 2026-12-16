import type { InboxThreadItem } from "../../../shared/inbox-threads";

export type InboxRowDateInfo = {
  text: string;
  dateTime: string;
  tone: "reminder" | null;
};

// A pending timed reminder replaces the received date with when it fires.
export function inboxRowDateInfo(
  item: Pick<InboxThreadItem, "date" | "reminder" | "reminderAt">,
  formatDate: (value: string) => string,
  remindLabel: (date: string) => string,
): InboxRowDateInfo {
  const remindAt =
    item.reminder !== undefined
      ? item.reminder?.kind === "scheduled"
        ? item.reminder.scheduledAt
        : null
      : item.reminderAt?.trim() || null;
  const reminderText = remindAt ? formatDate(remindAt) : "";
  if (remindAt && reminderText) {
    return {
      text: remindLabel(reminderText),
      dateTime: remindAt,
      tone: "reminder",
    };
  }
  return { text: formatDate(item.date), dateTime: item.date, tone: null };
}

const FOLDER_DATE_LABEL: Record<string, string> = {
  sent: "SENT",
  drafts: "DRAFT",
};

export function withFolderRowDates<
  T extends Pick<
    InboxThreadItem,
    "date" | "messageDatesByMessage" | "messageLabelIdsByMessage"
  >,
>(items: T[], folderId: string | null, searching: boolean): T[] {
  const label = folderId && !searching ? FOLDER_DATE_LABEL[folderId] : null;
  if (!label) return items;
  return items.map((item) => {
    const dates = item.messageDatesByMessage;
    const labels = item.messageLabelIdsByMessage;
    if (!dates || !labels || dates.length !== labels.length) return item;
    let newestDate = "";
    let newestTime = -Infinity;
    for (const [index, value] of dates.entries()) {
      const time = value ? Date.parse(value) : NaN;
      if (time > newestTime && labels[index]?.includes(label)) {
        newestDate = value ?? "";
        newestTime = time;
      }
    }
    return newestDate ? { ...item, date: newestDate } : item;
  });
}
