export type MailComposerShortcut =
  | "compose"
  | "reply"
  | "reply-all"
  | "change-subject"
  | "discard-compose";
export type MailThreadShortcut = "forward";
export type MailListReplyShortcut = "reply" | "reply-all" | "forward";
export type ConversationTriageShortcut =
  | "mark-done"
  | "mark-not-done"
  | "toggle-star"
  | "toggle-unread"
  | "trash"
  | "mark-spam"
  | "mute"
  | "remove-label"
  | "remove-label-next"
  | "remove-label-previous"
  | "remove-all-labels";

export type ThreadExpansionShortcut = "cycle-current" | "toggle-all";

/** Window event the command palette sends to run O / Shift+O in the reader. */
export const THREAD_EXPANSION_EVENT = "mail:thread-expansion";
/** Window event the command palette sends to run Shift+H on a message id. */
export const MESSAGE_HEADER_TOGGLE_EVENT = "mail:toggle-message-header";
/** Window event that opens the workspace's single feedback dialog. */
export const OPEN_FEEDBACK_EVENT = "mail:open-feedback";
export const OPEN_CONTACT_US_EVENT = "mail:open-contact-us";
export const OPEN_TUTORIAL_EVENT = "mail:open-tutorial";
/** Window event that focuses the calendar sidebar's Meet With input. */
export const FOCUS_MEET_WITH_EVENT = "mail:focus-meet-with";
export const OPEN_BOOKING_PAGE_EDITOR_EVENT = "mail:open-booking-page-editor";
export type ThreadMessageNavigationShortcut =
  | "previous"
  | "next"
  | "first"
  | "last"
  | "line-up"
  | "line-down"
  | "page-up"
  | "page-down"
  | "scroll-left"
  | "scroll-right";

type KeyboardInput = {
  key: string;
  code?: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  repeat?: boolean;
};

export function isMailEditableTarget(target: EventTarget | null) {
  return (
    typeof HTMLElement !== "undefined" &&
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      Boolean(
        target.closest(
          "input, textarea, select, [contenteditable='true'], [role='combobox']",
        ),
      ))
  );
}

export function resolveMailComposerShortcut(
  event: KeyboardInput,
  context: {
    editable: boolean;
    commandOpen: boolean;
    composeOpen: boolean;
    threadOpen: boolean;
  },
): MailComposerShortcut | null {
  if (context.commandOpen) return null;

  const command = event.metaKey || event.ctrlKey;
  if (context.composeOpen) {
    const comma =
      event.code === "Comma" || event.key === "," || event.key === "<";
    const period =
      event.code === "Period" || event.key === "." || event.key === ">";
    return command &&
      !event.altKey &&
      !(event.metaKey && event.ctrlKey) &&
      event.shiftKey &&
      (comma || period)
      ? "discard-compose"
      : null;
  }

  if (
    !context.editable &&
    !event.altKey &&
    command &&
    event.shiftKey &&
    event.key.toLowerCase() === "s" &&
    context.threadOpen
  )
    return "change-subject";

  if (context.editable || event.altKey || command || event.shiftKey)
    return null;

  const key = event.key.toLowerCase();
  if (key === "c") return "compose";
  if (context.threadOpen && (key === "enter" || key === "a"))
    return "reply-all";
  if (context.threadOpen && key === "r") return "reply";
  return null;
}

/** R, A and F reply to or forward the highlighted list row without opening it first. */
export function resolveMailListReplyShortcut(
  event: KeyboardInput,
  context: {
    editable: boolean;
    commandOpen: boolean;
    composeOpen: boolean;
    threadOpen: boolean;
    rowHighlighted: boolean;
    multiSelect: boolean;
  },
): MailListReplyShortcut | null {
  if (
    context.editable ||
    context.commandOpen ||
    context.composeOpen ||
    context.threadOpen ||
    !context.rowHighlighted ||
    context.multiSelect ||
    event.altKey ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey
  ) {
    return null;
  }
  const key = event.key.toLowerCase();
  if (key === "r") return "reply";
  if (key === "a") return "reply-all";
  return key === "f" ? "forward" : null;
}

export function resolveMailThreadShortcut(
  event: KeyboardInput,
  context: {
    editable: boolean;
    commandOpen: boolean;
    composeOpen: boolean;
    threadOpen: boolean;
    hasMessages: boolean;
  },
): MailThreadShortcut | null {
  if (
    context.editable ||
    context.commandOpen ||
    context.composeOpen ||
    !context.threadOpen ||
    !context.hasMessages ||
    event.altKey ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey
  ) {
    return null;
  }

  return event.key.toLowerCase() === "f" ? "forward" : null;
}

// Trash is bound by the character, with the physical Digit3 key as a fallback for
// events that report the unshifted digit, plus the UK keys for "#".
function isTrashKey(event: KeyboardInput): boolean {
  if (event.key === "#") return true;
  if (event.key === "Delete") return !event.shiftKey && !event.altKey;
  if (event.key === "\\" && !event.shiftKey) return true;
  return event.code === "Digit3" && (event.shiftKey || event.altKey);
}

export function resolveConversationTriageShortcut(
  event: KeyboardInput,
  context: {
    editable: boolean;
    commandOpen: boolean;
    composeOpen: boolean;
  },
): ConversationTriageShortcut | null {
  if (
    event.repeat ||
    context.editable ||
    context.commandOpen ||
    context.composeOpen
  )
    return null;
  if (!event.metaKey && !event.ctrlKey && isTrashKey(event)) return "trash";
  if (event.altKey || event.metaKey || event.ctrlKey) return null;
  const key = event.key.toLowerCase();
  if (key === "e") return event.shiftKey ? "mark-not-done" : "mark-done";
  if (event.key === "!" || (event.code === "Digit1" && event.shiftKey))
    return "mark-spam";
  if (key === "m" && event.shiftKey) return "mute";
  if (key === "y" && event.shiftKey) return "remove-all-labels";
  if (event.key === "[") return "remove-label-next";
  if (event.key === "]") return "remove-label-previous";
  if (event.shiftKey) return null;
  if (key === "y") return "remove-label";
  if (key === "s") return "toggle-star";
  if (key === "u") return "toggle-unread";
  return null;
}

export function isUnsubscribeShortcut(
  event: KeyboardInput,
  editable: boolean,
): boolean {
  if (editable) return false;
  if (!event.metaKey && !event.ctrlKey) return false;
  if (event.altKey || event.shiftKey) return false;
  return event.key.toLowerCase() === "u";
}

export function resolveMultiSelectBulkTriageAction(
  shortcut: ConversationTriageShortcut,
): { key: "e" | "s" | "u"; shiftKey: boolean } | null {
  switch (shortcut) {
    case "mark-done":
      return { key: "e", shiftKey: false };
    case "mark-not-done":
      return { key: "e", shiftKey: true };
    case "toggle-star":
      return { key: "s", shiftKey: false };
    case "toggle-unread":
      return { key: "u", shiftKey: false };
    default:
      return null;
  }
}

export function resolveThreadExpansionShortcut(
  event: KeyboardInput,
  editable: boolean,
  shortcutsBlocked = false,
): ThreadExpansionShortcut | null {
  if (
    shortcutsBlocked ||
    editable ||
    event.altKey ||
    event.metaKey ||
    event.ctrlKey
  ) {
    return null;
  }
  if (event.key.toLowerCase() !== "o") return null;
  return event.shiftKey ? "toggle-all" : "cycle-current";
}

export function resolveThreadMessageNavigationShortcut(
  event: KeyboardInput,
  editable: boolean,
  shortcutsBlocked = false,
): ThreadMessageNavigationShortcut | null {
  if (shortcutsBlocked || editable) return null;
  const key = event.key.toLowerCase();
  const mod = event.metaKey || event.ctrlKey;
  if (event.altKey) {
    if (!event.ctrlKey || event.metaKey || event.shiftKey) return null;
    // Option rewrites event.key on macOS, so the physical key identifies it.
    const physical = event.code ?? "";
    if (key === "j" || physical === "KeyJ") return "line-down";
    if (key === "k" || physical === "KeyK") return "line-up";
    if (key === "n" || physical === "KeyN") return "next";
    if (key === "p" || physical === "KeyP") return "previous";
    return null;
  }
  if (!event.shiftKey && !mod && key === "home") return "first";
  if (!event.shiftKey && !mod && key === "end") return "last";
  if (!event.shiftKey && mod && key === "arrowup") return "first";
  if (!event.shiftKey && mod && key === "arrowdown") return "last";
  if (!mod && event.shiftKey && key === "p") return "first";
  if (!mod && !event.shiftKey && key === "pageup") return "page-up";
  if (!mod && !event.shiftKey && key === "pagedown") return "page-down";
  if (!mod && key === " ") return event.shiftKey ? "page-up" : "page-down";
  if (mod || event.shiftKey) return null;
  if (key === "arrowup") return "line-up";
  if (key === "arrowdown") return "line-down";
  if (key === "arrowleft") return "scroll-left";
  if (key === "arrowright") return "scroll-right";
  if (key === "p") return "previous";
  if (key === "n") return "next";
  return null;
}

export function adjacentThreadMessageIndex(
  currentIndex: number,
  messageCount: number,
  direction: "previous" | "next" | "first" | "last",
  skip: (index: number) => boolean = () => false,
) {
  if (messageCount === 0) return null;
  if (direction === "first") return 0;
  if (direction === "last") return messageCount - 1;
  const step = direction === "previous" ? -1 : 1;
  for (
    let index = currentIndex + step;
    index >= 0 && index < messageCount;
    index += step
  ) {
    if (!skip(index)) return index;
  }
  return null;
}
