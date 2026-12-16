import { z } from "zod";

export const MAIL_MULTI_SELECTION_APP_STATE_KEY = "mail-multi-selection";
export const MAIL_MULTI_SELECTION_MAX_THREADS = 50;

const ThreadIdSchema = z.string().trim().min(1).max(256);

export const MailMultiSelectionSchema = z
  .object({
    threadIds: z.array(ThreadIdSchema).max(MAIL_MULTI_SELECTION_MAX_THREADS),
    source: z.enum(["agent", "ui"]),
    requestId: z.string().max(64).optional(),
    accountEmail: z.email().optional(),
  })
  .strict();

export type MailMultiSelection = z.infer<typeof MailMultiSelectionSchema>;

export function uniqueThreadIds(ids: readonly string[]): string[] {
  return [...new Set(ids)].slice(0, MAIL_MULTI_SELECTION_MAX_THREADS);
}

export function readMailMultiSelection(value: unknown): MailMultiSelection {
  const parsed = MailMultiSelectionSchema.safeParse(value);
  return parsed.success
    ? { ...parsed.data, threadIds: uniqueThreadIds(parsed.data.threadIds) }
    : { threadIds: [], source: "ui" };
}

export function pendingAgentSelection(
  value: unknown,
  lastAppliedRequestId: string | null,
): (MailMultiSelection & { requestId: string }) | null {
  const selection = readMailMultiSelection(value);
  if (selection.source !== "agent" || !selection.requestId) return null;
  if (selection.requestId === lastAppliedRequestId) return null;
  return { ...selection, requestId: selection.requestId };
}

export function sameThreadIds(
  left: readonly string[],
  right: readonly string[],
): boolean {
  if (left.length !== right.length) return false;
  const set = new Set(left);
  return right.every((id) => set.has(id));
}
