import type { InboxFilterFlags } from "@shared/inbox-filters.js";
import type { InboxThreadItem } from "@shared/inbox-threads.js";

import type { InboxTabWindows, InboxThreadRow } from "./inbox-store.js";
import {
  partitionInboxItems,
  type ResolvedInboxTab,
} from "./inbox-tabs-server.js";

export function inMemoryTabWindows(
  rows: InboxThreadRow[],
  params: {
    tabs: readonly ResolvedInboxTab[];
    pageTabId: string;
    pageOffset: number;
    pageLimit: number;
    pageAccepts?: ((flags: InboxFilterFlags) => boolean) | undefined;
    previewLimit: number;
  },
  toItem: (row: InboxThreadRow) => InboxThreadItem,
): InboxTabWindows {
  const rowByItem = new Map<InboxThreadItem, InboxThreadRow>();
  const items = rows.map((row) => {
    const item = toItem(row);
    rowByItem.set(item, row);
    return item;
  });
  const byTab = partitionInboxItems(items, [...params.tabs]);
  const rowsOf = (tabId: string) =>
    (byTab.get(tabId) ?? []).map((item) => rowByItem.get(item)!);
  const unreadOf = (members: InboxThreadRow[]) =>
    members.filter((row) => (row.unreadCount ?? 0) > 0);

  const active = rowsOf(params.pageTabId);
  const pageAccepts = params.pageAccepts;
  const pool = pageAccepts
    ? active.filter((row) =>
        pageAccepts({
          unread: (row.unreadCount ?? 0) > 0,
          starred: row.isStarred,
        }),
      )
    : active;
  return {
    hasUnclassified: items.some((item) => item.isAutomated === null),
    hasLegacyClassification: items.some(
      (item) => item.classificationNeedsRefresh === true,
    ),
    counts: new Map(
      params.tabs.map((tab) => {
        const members = rowsOf(tab.id);
        return [
          tab.id,
          { total: members.length, unread: unreadOf(members).length },
        ];
      }),
    ),
    previews:
      params.previewLimit > 0
        ? new Map(
            params.tabs.map((tab) => [
              tab.id,
              rowsOf(tab.id).slice(0, params.previewLimit),
            ]),
          )
        : new Map(),
    page: pool.slice(params.pageOffset, params.pageOffset + params.pageLimit),
    pageTotal: pool.length,
  };
}
