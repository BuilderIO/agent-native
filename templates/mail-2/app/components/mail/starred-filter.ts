export function canToggleStarredFilter(options: {
  threadPane: boolean;
  snippets: boolean;
  knowledgeBase: boolean;
  matcher: "starred" | "other" | null;
  starredFilter: boolean;
}): boolean {
  return (
    !options.threadPane &&
    !options.snippets &&
    !options.knowledgeBase &&
    options.matcher !== null &&
    (options.matcher !== "starred" || options.starredFilter)
  );
}

export function toggleStarredSearch(query: string): string {
  const token = /(^|\s)is:starred(?=\s|$)/gi;
  const present = new RegExp(token.source, "i").test(query);
  return present
    ? query.replace(token, " ").replace(/\s+/g, " ").trim()
    : [query.trim(), "is:starred"].filter(Boolean).join(" ");
}

export function toggleStarredListFilter(filters: readonly string[]): string[] {
  return filters.includes("STARRED") ? [] : ["STARRED"];
}

export function isStarredFilterShortcut(
  event: Pick<
    KeyboardEvent,
    "key" | "shiftKey" | "altKey" | "metaKey" | "ctrlKey"
  >,
  editable: boolean,
  eligible: boolean,
): boolean {
  return (
    eligible &&
    !editable &&
    event.shiftKey &&
    !event.altKey &&
    !event.metaKey &&
    !event.ctrlKey &&
    event.key.toLowerCase() === "s"
  );
}
