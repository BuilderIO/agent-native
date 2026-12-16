// Bulk actions history: the record the Triage "Bulk Actions" dialog lists and the
// authority for the status labels and the display query; this module only carries
// the states our cleanup runs can reach (an applying run, a cancelled run, a
// completed run and its undo).

import { z } from "zod";

export const BULK_ACTIONS_HISTORY_DAYS = 7;

export const BULK_ACTION_STALL_MS = 10 * 60 * 1000;

export type BulkActionStatus =
  | "applying"
  | "applied"
  | "reverting"
  | "reverted"
  | "failed";

export const BULK_ACTION_TYPES = ["getMeToZero", "archiveMatching"] as const;
export type BulkActionType = (typeof BULK_ACTION_TYPES)[number];

export interface BulkActionRecord {
  id: string;
  accountEmail: string;
  actionType: BulkActionType;
  query: string;
  status: BulkActionStatus;
  /** A run still walking its thread list shows the spinner and a count. */
  active: boolean;
  /** Threads this run has reached so far. */
  threadCount: number;
  /** Threads the run matched when it started. */
  totalAppliedThreadCount: number;
  /** The threads the run acted on; undo restores these. */
  threadIds: string[];
  /** Sorts the dialog rows newest first. */
  sortTimestamp: number;
  createdAt: number;
  updatedAt: number;
}

export const BULK_ACTION_DISPLAY_NAMES: Record<BulkActionType, string> = {
  getMeToZero: "Get Me To Zero",
  archiveMatching: "Archive Matching",
};

export const BULK_ACTIONS_COPY = {
  header: "Bulk Actions",
  empty: "There are no recent bulk actions.",
  history: "See the bulk actions you took in the past week.",
  footerLead: "Make space in your inbox. Press",
  footerTail: "→ Get Me To Zero.",
  cancelTitle: "Cancel action",
  undoTitle: "Undo action",
  cancelOk: "Cancel",
  keep: "Keep",
  undoOk: "Undo",
} as const;

export function bulkActionDisplayText(record: BulkActionRecord): string {
  return BULK_ACTION_DISPLAY_NAMES[record.actionType] ?? "Change Label";
}

export function bulkActionDisplayQuery(record: BulkActionRecord): string {
  const query = record.query ?? "";
  if (record.actionType === "archiveMatching") return query;
  if (!query.includes("before:")) return query.replace("in:inbox", "").trim();
  const stamp = query
    .split(" ")
    .find((term) => term.startsWith("before"))
    ?.split(":")[1];
  if (!stamp) return query.replace("in:inbox", "").trim();
  const date = new Date(1000 * Number(stamp));
  if (Number.isNaN(date.getTime())) return query.replace("in:inbox", "").trim();
  const formatted = `${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, "0")}/${String(date.getDate()).padStart(2, "0")}`;
  return query
    .replace(`before:${stamp}`, `before:${formatted}`)
    .replace("in:inbox", "")
    .trim();
}

export function bulkActionIsStalled(
  record: BulkActionRecord,
  now: number = Date.now(),
): boolean {
  const inFlight =
    (record.status === "applying" && record.active) ||
    record.status === "reverting";
  return inFlight && now - record.updatedAt > BULK_ACTION_STALL_MS;
}

/** "Cancel" while applying, "Undo" once running or done, "Undoing" mid-undo. */
export function bulkActionActionName(
  record: BulkActionRecord,
  now: number = Date.now(),
): string {
  if (record.status === "applying" && !record.active) return "Cancel";
  if (record.status === "applying" || record.status === "applied")
    return "Undo";
  if (record.status === "reverting")
    return bulkActionIsStalled(record, now) ? "Undo" : "Undoing";
  if (record.status === "reverted") return "Undone";
  return "";
}

/**
 * A row is clickable only while the run can still be cancelled or undone, and a
 * completed run with no threads has nothing to undo.
 */
export function bulkActionIsEditable(
  record: BulkActionRecord,
  now: number = Date.now(),
): boolean {
  if (record.status === "applying") return true;
  if (record.status === "reverting") return bulkActionIsStalled(record, now);
  return record.status === "applied" && record.threadCount > 0;
}

/** Spinner states: running, undoing, and a queued undo. */
export function bulkActionShowsSpinner(
  record: BulkActionRecord,
  now: number = Date.now(),
): boolean {
  return (
    ((record.status === "applying" && record.active) ||
      record.status === "reverting") &&
    !bulkActionIsStalled(record, now)
  );
}

export interface BulkActionCountFormatters {
  formatNumber: (value: number) => string;
  ofMany: (count: string) => string;
  of: (count: string, total: string) => string;
}

export function bulkActionStatusCount(
  record: BulkActionRecord,
  formatters: BulkActionCountFormatters,
): string {
  const { formatNumber, ofMany, of } = formatters;
  const count = Math.max(0, record.threadCount);
  const total = Math.max(0, record.totalAppliedThreadCount);
  if (record.status === "applying" && record.active) {
    const shown = count === 0 ? 1 : count;
    if (total === 0 || total === count) return ofMany(formatNumber(shown));
    return of(formatNumber(shown), formatNumber(total));
  }
  if (record.status === "reverting") {
    const undone = Math.max(0, total - count);
    return of(formatNumber(undone), formatNumber(total));
  }
  if (record.status === "reverted") {
    return formatNumber(Math.max(0, total - count));
  }
  return formatNumber(count);
}

export function withinBulkActionsHistory(
  record: BulkActionRecord,
  now: number,
): boolean {
  const cutoff = now - BULK_ACTIONS_HISTORY_DAYS * 24 * 60 * 60 * 1000;
  return record.createdAt >= cutoff;
}

/** The dialog's list: only the 7-day window, newest run first. */
export function visibleBulkActions(
  records: readonly BulkActionRecord[],
  now: number,
): BulkActionRecord[] {
  return records
    .filter((record) => withinBulkActionsHistory(record, now))
    .sort((left, right) => right.sortTimestamp - left.sortTimestamp);
}

/**
 * The confirmation copy for a row click: a queued run can be cancelled, a run or
 * a completed one can be undone. A run with nothing editable gets no dialog.
 */
export function bulkActionConfirmCopy(
  record: BulkActionRecord,
): { title: string; text: string; ok: string; cancel: string } | null {
  if (!bulkActionIsEditable(record)) return null;
  const displayText = bulkActionDisplayText(record);
  if (record.status === "applying" && !record.active) {
    return {
      title: BULK_ACTIONS_COPY.cancelTitle,
      text: `Would you like to cancel this ${displayText} action?`,
      ok: BULK_ACTIONS_COPY.cancelOk,
      cancel: BULK_ACTIONS_COPY.keep,
    };
  }
  return {
    title: BULK_ACTIONS_COPY.undoTitle,
    text: `Would you like to undo this ${displayText} action?`,
    ok: BULK_ACTIONS_COPY.undoOk,
    cancel: BULK_ACTIONS_COPY.cancelOk,
  };
}

export const bulkActionRecordSchema = z
  .object({
    id: z.string().min(1),
    accountEmail: z.string().min(1),
    actionType: z.enum(BULK_ACTION_TYPES),
    query: z.string(),
    status: z.enum(["applying", "applied", "reverting", "reverted", "failed"]),
    active: z.boolean(),
    threadCount: z.number().int().min(0),
    totalAppliedThreadCount: z.number().int().min(0),
    threadIds: z.array(z.string().min(1)),
    sortTimestamp: z.number(),
    createdAt: z.number(),
    updatedAt: z.number(),
  })
  .strict();

export const bulkActionsHistorySchema = z
  .object({ actions: z.array(bulkActionRecordSchema) })
  .strict();

export type BulkActionsHistory = z.infer<typeof bulkActionsHistorySchema>;

export const EMPTY_BULK_ACTIONS_HISTORY: BulkActionsHistory = { actions: [] };

/** Newest 7 days only; prune the rest as the history grows. */
export function pruneBulkActionsHistory(
  history: BulkActionsHistory,
  now: number,
): BulkActionsHistory {
  return {
    actions: history.actions.filter((record) =>
      withinBulkActionsHistory(record, now),
    ),
  };
}
