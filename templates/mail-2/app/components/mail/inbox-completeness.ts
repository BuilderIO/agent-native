/**
 * The inbox list is complete only when the server page may not have more rows,
 * its sync coverage is complete, and neither the local store nor the provider
 * query is still loading or errored.
 *
 * `⌘A` / `⌘⇧A` already refuse to select from a partial list (see
 * `workspace-selection-shortcut.ts`). The command palette must consult this
 * exact predicate so its Select All / Select All From Here rows carry the same
 * boundary instead of silently selecting only the loaded suffix.
 */
export type InboxCompletenessInput = {
  /** `data.page.hasMore` - `false` is the only value that proves no next page. */
  pageHasMore: boolean | null | undefined;
  /** `data.sync` - absent means the list is not paginated; otherwise coverage must be complete. */
  sync: { coverage: "recent" | "complete" | null } | null | undefined;
  usingLocalInbox: boolean;
  localLoadingMore: boolean;
  localLoading: boolean;
  localError: boolean;
  providerHasMore: boolean;
  providerLoadingMore: boolean;
  providerFetching: boolean;
  providerError: boolean;
};

export function computeInboxComplete(input: InboxCompletenessInput): boolean {
  if (input.pageHasMore !== false) return false;
  if (input.sync && input.sync.coverage !== "complete") return false;
  return input.usingLocalInbox
    ? !input.localLoadingMore && !input.localLoading && !input.localError
    : !input.providerHasMore &&
        !input.providerLoadingMore &&
        !input.providerFetching &&
        !input.providerError;
}
