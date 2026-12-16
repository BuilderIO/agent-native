import { toggleInboxSearchFilter } from "./inbox-keyboard";

export function toggleUnreadSearchFilter(query: string) {
  return toggleInboxSearchFilter(query, "unread");
}

export function filterUnreadRows<T extends { isUnread: boolean }>(
  rows: T[],
  unread: boolean,
) {
  return unread ? rows.filter((row) => row.isUnread) : rows;
}

export function canToggleUnreadFilter(options: {
  threadPane: boolean;
  snippets: boolean;
  knowledgeBase: boolean;
  hasMatcher: boolean;
}) {
  return (
    !options.threadPane &&
    !options.snippets &&
    !options.knowledgeBase &&
    options.hasMatcher
  );
}
