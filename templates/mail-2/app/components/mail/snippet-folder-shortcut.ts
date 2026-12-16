import { isMailEditableTarget } from "./mail-workflow-keyboard";

/** Plain C in the snippets folder creates a snippet rather than composing mail. */
export function isSnippetCreateShortcut(
  event: KeyboardEvent,
  folderId: string | null | undefined,
) {
  if (
    folderId !== "snippets" ||
    event.defaultPrevented ||
    event.repeat ||
    event.isComposing ||
    event.shiftKey ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    event.key.toLowerCase() !== "c" ||
    isMailEditableTarget(event.target)
  )
    return false;
  const target = event.target instanceof Element ? event.target : null;
  return !target?.closest('[role="dialog"], [role="menu"]');
}
