import { getUserSetting, mutateUserSetting } from "@agent-native/core/settings";

import {
  bulkActionsHistorySchema,
  EMPTY_BULK_ACTIONS_HISTORY,
  pruneBulkActionsHistory,
  visibleBulkActions,
  type BulkActionRecord,
  type BulkActionStatus,
  type BulkActionType,
  type BulkActionsHistory,
} from "../../shared/bulk-actions.js";

const BULK_ACTIONS_KEY = "mail-2.bulk-actions";

async function readHistory(ownerEmail: string): Promise<BulkActionsHistory> {
  const stored = await getUserSetting(ownerEmail, BULK_ACTIONS_KEY);
  if (stored === null) return { ...EMPTY_BULK_ACTIONS_HISTORY };
  return bulkActionsHistorySchema.parse(stored);
}

/** The dialog's list: the owner's runs from the last 7 days, newest first. */
export async function listBulkActions(
  ownerEmail: string,
  now = Date.now(),
): Promise<BulkActionRecord[]> {
  const history = await readHistory(ownerEmail);
  return visibleBulkActions(history.actions, now);
}

export interface RecordBulkActionInput {
  id: string;
  accountEmail: string;
  actionType: BulkActionType;
  query: string;
  threadIds: string[];
  threadCount?: number;
  totalAppliedThreadCount?: number;
  status?: BulkActionStatus;
  active?: boolean;
}

/** Record a cleanup run before its threads are touched, so undo has its list. */
export async function recordBulkAction(
  ownerEmail: string,
  input: RecordBulkActionInput,
  now = Date.now(),
): Promise<BulkActionRecord> {
  const threadCount = Math.max(0, input.threadCount ?? input.threadIds.length);
  const totalAppliedThreadCount = Math.max(
    threadCount,
    input.totalAppliedThreadCount ?? input.threadIds.length,
  );
  const record: BulkActionRecord = {
    id: input.id,
    accountEmail: input.accountEmail,
    actionType: input.actionType,
    query: input.query,
    status: input.status ?? "applying",
    active: input.active ?? false,
    threadCount,
    totalAppliedThreadCount,
    threadIds: input.threadIds,
    sortTimestamp: now,
    createdAt: now,
    updatedAt: now,
  };
  await mutateUserSetting(ownerEmail, BULK_ACTIONS_KEY, (current) => {
    const history =
      current === null
        ? { ...EMPTY_BULK_ACTIONS_HISTORY }
        : bulkActionsHistorySchema.parse(current);
    const without = history.actions.filter((item) => item.id !== record.id);
    return pruneBulkActionsHistory({ actions: [record, ...without] }, now);
  });
  return record;
}

export interface UpdateBulkActionInput {
  id: string;
  status?: BulkActionStatus;
  active?: boolean;
  threadCount?: number;
  totalAppliedThreadCount?: number;
}

/** Advance one run's status; a missing id is reported rather than created. */
export async function updateBulkAction(
  ownerEmail: string,
  input: UpdateBulkActionInput,
  now = Date.now(),
): Promise<BulkActionRecord | null> {
  let updated: BulkActionRecord | null = null;
  await mutateUserSetting(ownerEmail, BULK_ACTIONS_KEY, (current) => {
    const history =
      current === null
        ? { ...EMPTY_BULK_ACTIONS_HISTORY }
        : bulkActionsHistorySchema.parse(current);
    const actions = history.actions.map((record) => {
      if (record.id !== input.id) return record;
      updated = {
        ...record,
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.active !== undefined ? { active: input.active } : {}),
        ...(input.threadCount !== undefined
          ? { threadCount: Math.max(0, input.threadCount) }
          : {}),
        ...(input.totalAppliedThreadCount !== undefined
          ? {
              totalAppliedThreadCount: Math.max(
                0,
                input.totalAppliedThreadCount,
              ),
            }
          : {}),
        updatedAt: now,
      };
      return updated;
    });
    return pruneBulkActionsHistory({ actions }, now);
  });
  return updated;
}

/**
 * A row click either cancels a queued run or starts undoing a run/completed one.
 * The caller restores the returned thread ids through the normal triage path and
 * then completes the undo.
 */
export async function beginBulkActionUndo(
  ownerEmail: string,
  id: string,
  now = Date.now(),
): Promise<{ record: BulkActionRecord | null; threadIds: string[] }> {
  const history = await readHistory(ownerEmail);
  const record = history.actions.find((item) => item.id === id) ?? null;
  if (!record) return { record: null, threadIds: [] };
  if (record.status === "reverted" || record.status === "failed")
    return { record, threadIds: [] };
  if (record.status === "applying" && !record.active) {
    const cancelled = await updateBulkAction(
      ownerEmail,
      { id, status: "reverted", active: false, threadCount: 0 },
      now,
    );
    return { record: cancelled, threadIds: record.threadIds };
  }
  const reverting = await updateBulkAction(
    ownerEmail,
    { id, status: "reverting", active: false },
    now,
  );
  return { record: reverting, threadIds: record.threadIds };
}

export async function completeBulkActionUndo(
  ownerEmail: string,
  id: string,
  now = Date.now(),
): Promise<BulkActionRecord | null> {
  const history = await readHistory(ownerEmail);
  const record = history.actions.find((item) => item.id === id) ?? null;
  if (record && record.status !== "reverting") return record;
  return updateBulkAction(
    ownerEmail,
    { id, status: "reverted", active: false, threadCount: 0 },
    now,
  );
}
