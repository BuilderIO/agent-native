import { useMemo } from "react";

import type { InboxThreadItem } from "../mail/types";
import {
  collectSearchContacts,
  type SearchContact,
} from "./search-suggestions";

type ContactSource = readonly Pick<
  InboxThreadItem,
  "from" | "fromEmail" | "toEmails"
>[];

/**
 * Contacts seen in any list the workspace has shown. Accumulated because the
 * visible list is replaced by search results while the user is still typing.
 */
export function useSearchContacts(
  inboxItems: ContactSource,
  visibleItems: ContactSource,
  accountKey = "",
): SearchContact[] {
  const index = useMemo(
    () => ({
      accountKey,
      contacts: new Array<SearchContact>(),
      positions: new Map<string, number>(),
      scanned: new WeakSet<ContactSource[number]>(),
    }),
    [accountKey],
  );
  return useMemo(() => {
    // Inbox and visible lists can share rows. Process each snapshot once.
    const fresh: ContactSource[number][] = [];
    const scan = (rows: ContactSource) => {
      for (const row of rows) {
        if (index.scanned.has(row)) continue;
        index.scanned.add(row);
        fresh.push(row);
      }
    };
    scan(inboxItems);
    if (visibleItems !== inboxItems) scan(visibleItems);
    return collectSearchContacts(fresh, index);
  }, [inboxItems, visibleItems, index]);
}
