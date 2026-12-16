import { useMemo, useState } from "react";

import {
  priorityStatus,
  summarizePriority,
  groupMailByPriority,
  type MailPriority,
} from "../../../shared/mail-priority.js";
import type { InboxThreadItem } from "./types.js";

const PRIORITIES: MailPriority[] = ["high", "medium", "low", "noise"];

export function useMailImportanceInbox({
  enabled,
  items,
}: {
  enabled: boolean;
  accountEmail?: string | undefined;
  viewerScope: string;
  items: InboxThreadItem[];
}) {
  const [collapsed, setCollapsed] = useState<Set<MailPriority>>(
    () => new Set<MailPriority>(["noise"]),
  );
  const status = useMemo(
    () =>
      summarizePriority(
        items.map((item) =>
          item.priorityReason
            ? priorityStatus(item.priorityReason)
            : item.priority
              ? "ok"
              : "pending",
        ),
      ),
    [items],
  );
  const failed = status === "failed" || status === "not_configured";
  const classifiedItems = useMemo(() => {
    if (!enabled) return [];
    return items.map<InboxThreadItem>((item) => {
      const itemStatus = item.priorityReason
        ? priorityStatus(item.priorityReason)
        : item.priority
          ? "ok"
          : "pending";
      if (itemStatus === "ok") return item;
      const {
        priority: _priority,
        priorityScore: _priorityScore,
        ...unsorted
      } = item;
      return unsorted;
    });
  }, [enabled, items]);
  const groups = useMemo(
    () => groupMailByPriority(classifiedItems),
    [classifiedItems],
  );
  const prioritized = useMemo(
    () => PRIORITIES.flatMap((priority) => groups[priority]),
    [groups],
  );
  const visible = useMemo(
    () =>
      PRIORITIES.flatMap((priority) =>
        collapsed.has(priority) ? [] : groups[priority],
      ),
    [collapsed, groups],
  );
  const hasScoredItems = prioritized.length > 0;
  const fallbackToChronological = failed && !hasScoredItems;
  const sortedItems = useMemo(() => {
    if (!enabled) return items;
    if (fallbackToChronological)
      return [...items].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
    const unscored = classifiedItems.filter((item) => !item.priority);
    return unscored.length > 0 ? [...visible, ...unscored] : visible;
  }, [classifiedItems, enabled, fallbackToChronological, items, visible]);
  return {
    available: enabled,
    status: hasScoredItems && failed ? "pending" : status,
    items: sortedItems,
    groups,
    collapsed,
    toggleBucket: (priority: MailPriority) =>
      setCollapsed((current) => {
        const next = new Set(current);
        if (next.has(priority)) next.delete(priority);
        else next.add(priority);
        return next;
      }),
    loading: false,
    sorted: enabled && !fallbackToChronological,
    prioritized,
    counts: {
      high: groups.high.length,
      medium: groups.medium.length,
      low: groups.low.length,
      noise: groups.noise.length,
    },
  };
}
