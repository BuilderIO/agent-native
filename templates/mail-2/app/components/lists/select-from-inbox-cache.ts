import type { MailListDestination } from "./MailListView";

export interface InboxListMetadata {
  isStarred: boolean;
  /** Exact stable provider label IDs; excludes display names and search syntax. */
  labelIds: readonly string[];
  /** Present only when the inbox cache includes folder membership metadata. */
  folderIds?: readonly string[];
}

export type InboxCacheSelection<Item> =
  | {
      kind: "partial-cache";
      items: Item[];
      coverage: "loaded-inbox-metadata";
      destination: "starred" | { kind: "label" | "folder"; id: string };
    }
  | {
      kind: "needs-source";
      destination:
        | "completed-mail"
        | "sent"
        | "drafts"
        | { kind: "folder"; id: string };
    };

/**
 * Filters loaded inbox metadata by exact stable IDs; it never implies
 * full-mailbox coverage. Callers must not pass display labels or query strings.
 */
export function selectFromInboxCache<Item extends InboxListMetadata>(
  items: readonly Item[],
  destination: MailListDestination,
): InboxCacheSelection<Item> {
  if (destination === "starred") {
    return {
      kind: "partial-cache",
      items: items.filter((item) => item.isStarred),
      coverage: "loaded-inbox-metadata",
      destination,
    };
  }

  if (typeof destination !== "string" && destination.kind === "label") {
    return {
      kind: "partial-cache",
      items: items.filter((item) => item.labelIds.includes(destination.id)),
      coverage: "loaded-inbox-metadata",
      destination,
    };
  }

  if (typeof destination !== "string") {
    if (
      items.length === 0 ||
      items.some((item) => item.folderIds === undefined)
    ) {
      return { kind: "needs-source", destination };
    }

    return {
      kind: "partial-cache",
      items: items.filter((item) => item.folderIds?.includes(destination.id)),
      coverage: "loaded-inbox-metadata",
      destination,
    };
  }

  return {
    kind: "needs-source",
    destination:
      destination === "done" || destination === "archive"
        ? "completed-mail"
        : destination,
  };
}
