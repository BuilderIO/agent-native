import { useMemo, useRef } from "react";

import type { InboxThreadsResult } from "../../shared/inbox-threads";

export function useRetainedInboxPreviews(
  data: InboxThreadsResult | undefined,
  viewerScope: string,
): InboxThreadsResult | undefined {
  const retained = useRef({ viewerScope, snippets: new Map<string, string>() });
  if (retained.current.viewerScope !== viewerScope)
    retained.current = { viewerScope, snippets: new Map() };
  const { snippets } = retained.current;
  const rows = data?.items;
  const previews = useMemo(() => {
    if (!rows) return rows;
    let restored: typeof rows | undefined;
    for (const [index, item] of rows.entries()) {
      const key = `${item.threadId}:${item.date}`;
      if (item.snippet) {
        snippets.set(key, item.snippet);
        continue;
      }
      const snippet = snippets.get(key);
      if (!snippet) continue;
      restored ??= rows.slice();
      restored[index] = { ...item, snippet };
    }
    return restored ?? rows;
  }, [rows, snippets]);
  return useMemo(
    () =>
      data && previews && rows !== previews
        ? { ...data, items: previews }
        : data,
    [data, rows, previews],
  );
}
