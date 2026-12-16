import { useInboxFirstPaintDone } from "../../lib/inbox-first-paint";
import { useActionQuery } from "../../lib/mail-action-hooks";
import type { InboxThreadItem } from "./types";

export type MailAutoAdvance = "down" | "up" | "off";

export function useMailAutoAdvance(
  accountEmail: string | undefined,
): MailAutoAdvance | undefined {
  const firstPaintDone = useInboxFirstPaintDone();
  const settings = useActionQuery(
    "get-mail-auto-advance",
    { accountEmail: accountEmail ?? "" },
    {
      enabled: !!accountEmail && firstPaintDone,
      queryKeyScope: ["mail-auto-advance", accountEmail ?? ""],
    },
  );
  if (!accountEmail) return "down";
  if (!settings.data) return undefined;
  const value = (settings.data as { autoAdvance?: string }).autoAdvance;
  return value === "up" || value === "off" ? value : "down";
}

/**
 * The conversation to open after the open one leaves the list: the neighbour
 * in the saved direction ("down" is the next row, "up" the previous), the
 * other neighbour when that side is empty, none when Auto Advance is off or
 * nothing is left.
 */
export function pickAutoAdvanceTarget(
  items: readonly Pick<InboxThreadItem, "threadId">[],
  leavingThreadId: string,
  autoAdvance: MailAutoAdvance | undefined,
): string | null {
  if (autoAdvance !== "up" && autoAdvance !== "down") return null;
  const index = items.findIndex((item) => item.threadId === leavingThreadId);
  if (index < 0) return null;
  const after = items
    .slice(index + 1)
    .find((i) => i.threadId !== leavingThreadId);
  const before = items
    .slice(0, index)
    .reverse()
    .find((i) => i.threadId !== leavingThreadId);
  const target = autoAdvance === "down" ? (after ?? before) : (before ?? after);
  return target?.threadId ?? null;
}
