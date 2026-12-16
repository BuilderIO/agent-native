import { isImportantPartition } from "../../../shared/mail-important-split";
import { toggleInboxSearchFilter } from "./inbox-keyboard";

export function canToggleImportantFilter(options: {
  threadPane: boolean;
  snippets: boolean;
  knowledgeBase: boolean;
  matcher: "important" | "other" | "other-view" | null;
}): boolean {
  return (
    !options.threadPane &&
    !options.snippets &&
    !options.knowledgeBase &&
    options.matcher !== null &&
    options.matcher !== "important" &&
    options.matcher !== "other"
  );
}

export function toggleImportantFilterSearch(query: string): string {
  return toggleInboxSearchFilter(query, "important");
}

export function matchesImportantFilter(options: {
  inboxMatcher: boolean;
  listIds: readonly string[];
  fromMeToMe: boolean;
  googleDocsInvitation: boolean;
}): boolean {
  if (options.inboxMatcher) return options.listIds.includes("important");
  return isImportantPartition(options.listIds, {
    addressedToSelf: options.fromMeToMe,
    invitation: options.googleDocsInvitation,
  });
}
