import { useEffect, useState } from "react";

import type { InboxThreadItem } from "./types";

export function useStableOpenThreadItem(
  item: InboxThreadItem | null,
  scopeKey: string | null,
): InboxThreadItem | null {
  const [previous, setPrevious] = useState<{
    scopeKey: string | null;
    item: InboxThreadItem | null;
  }>({ scopeKey, item });

  useEffect(() => {
    setPrevious((current) => {
      const unchanged =
        current.scopeKey === scopeKey &&
        (!scopeKey ||
          !item ||
          JSON.stringify(current.item) === JSON.stringify(item));
      return unchanged ? current : { scopeKey, item: scopeKey ? item : null };
    });
  }, [item, scopeKey]);

  return (
    item ?? (scopeKey && previous.scopeKey === scopeKey ? previous.item : null)
  );
}
