export type ComposeFieldTarget = "to" | "cc" | "bcc" | "from" | "subject";

const FIELD_KEYS: Record<ComposeFieldTarget, string> = {
  to: "o",
  cc: "c",
  bcc: "b",
  from: "f",
  subject: "s",
};

/**
 * Runs the composer's own Cmd+Shift+<key> field shortcut, so the palette rows
 * expand and focus the field exactly as the keyboard does.
 */
export function focusComposeField(field: ComposeFieldTarget) {
  // The palette hands focus back to the field it opened over when it closes;
  // run after that so the chosen field keeps the focus.
  window.requestAnimationFrame(() =>
    window.setTimeout(
      () =>
        document.body.dispatchEvent(
          new KeyboardEvent("keydown", {
            bubbles: true,
            cancelable: true,
            key: FIELD_KEYS[field],
            metaKey: true,
            shiftKey: true,
          }),
        ),
      0,
    ),
  );
}

export type ComposeDraftCommand =
  | "send"
  | "send-later"
  | "remind-me"
  | "attach"
  | "insert-image"
  | "send-and-mark-done";

let draftCommandHandler: ((command: ComposeDraftCommand) => void) | null = null;

/** The open composer registers how it runs the palette's send and image rows. */
export function registerComposeDraftCommandHandler(
  next: (command: ComposeDraftCommand) => void,
) {
  draftCommandHandler = next;
  return () => {
    if (draftCommandHandler === next) draftCommandHandler = null;
  };
}

export function runComposeDraftCommand(command: ComposeDraftCommand) {
  draftCommandHandler?.(command);
}

/**
 * Cmd+/ in the composer and the palette's Pop Out Draft & Search row both ask
 * the workspace to move the draft to its own window and open search; the
 * workspace owns the thread and search state the composer cannot see.
 */
export const POP_OUT_DRAFT_AND_SEARCH_EVENT = "mail:pop-out-draft-and-search";

export function requestPopOutDraftAndSearch() {
  window.dispatchEvent(new CustomEvent(POP_OUT_DRAFT_AND_SEARCH_EVENT));
}
