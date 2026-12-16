import { canToggleNoReplyFilter } from "./no-reply-filter";
import { canToggleStarredFilter } from "./starred-filter";

export type WorkspaceFilterEligibility = {
  unread: boolean;
  important: boolean;
  starred: boolean;
  noReply: boolean;
};

// One place decides whether a list-filter command can act in the current view,
// so the command palette, its registry rows and the keyboard shortcut all
// agree. `splitId` is the active inbox split (Important/Other); those splits
// already separate by importance, so the Important list filter is a no-op
// there outside search, matching the keyboard shortcut.
export function resolveWorkspaceFilterEligibility(input: {
  destination: "mail" | "calendar";
  composeOpen: boolean;
  draftsFolderOpen: boolean;
  threadId: string | null;
  folderId: string | null;
  splitId: string;
  searchOpen: boolean;
  starredFilter: boolean;
}): WorkspaceFilterEligibility {
  const listRegion =
    input.destination === "mail" &&
    !input.composeOpen &&
    !input.draftsFolderOpen &&
    !input.threadId &&
    input.folderId !== "snippets" &&
    input.folderId !== "knowledge-base";
  const starred = canToggleStarredFilter({
    threadPane: Boolean(input.threadId),
    snippets: input.folderId === "snippets",
    knowledgeBase: input.folderId === "knowledge-base",
    matcher:
      input.destination === "mail" &&
      !input.composeOpen &&
      !input.draftsFolderOpen
        ? input.folderId === "starred" && !input.searchOpen
          ? "starred"
          : "other"
        : null,
    starredFilter: input.starredFilter,
  });
  return {
    unread: listRegion,
    // No reply is a plain list scope: the reading pane, snippet lists and the
    // knowledge base refuse every list filter, and no split already answers it.
    noReply: canToggleNoReplyFilter({
      threadPane: Boolean(input.threadId),
      snippets: input.folderId === "snippets",
      knowledgeBase: input.folderId === "knowledge-base",
      hasMatcher:
        input.destination === "mail" &&
        !input.composeOpen &&
        !input.draftsFolderOpen,
    }),
    important:
      listRegion &&
      !(
        !input.searchOpen &&
        !input.folderId &&
        (input.splitId === "important" || input.splitId === "other")
      ),
    starred,
  };
}
