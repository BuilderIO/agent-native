import type { MailProductivityCommandAction } from "./MailProductivityCommandGroup";

type KeyboardBackedAction =
  | "open-comment"
  | "send-message"
  | "schedule-send"
  | "set-reminder"
  | "write-with-ai"
  | "send-and-mark-done"
  | "move-sender-to-bcc"
  | "toggle-draft-window"
  | "pop-out-draft-and-search"
  | "toggle-draft-sharing";

interface ProductivityShortcut {
  key: string;
  shiftKey: boolean;
}

const shortcuts: Record<KeyboardBackedAction, ProductivityShortcut> = {
  "open-comment": { key: "M", shiftKey: true },
  "send-message": { key: "Enter", shiftKey: false },
  "schedule-send": { key: "L", shiftKey: true },
  "set-reminder": { key: "H", shiftKey: true },
  "write-with-ai": { key: "j", shiftKey: false },
  "send-and-mark-done": { key: "Enter", shiftKey: true },
  "move-sender-to-bcc": { key: "I", shiftKey: true },
  "toggle-draft-window": { key: "P", shiftKey: true },
  "pop-out-draft-and-search": { key: "/", shiftKey: false },
  "toggle-draft-sharing": { key: "s", shiftKey: false },
};

export function dispatchMailProductivityShortcut(
  form: HTMLFormElement,
  action: MailProductivityCommandAction,
): boolean {
  const shortcut = shortcuts[action as KeyboardBackedAction];
  if (!shortcut) return false;

  form.dispatchEvent(
    new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: shortcut.key,
      metaKey: true,
      shiftKey: shortcut.shiftKey,
    }),
  );
  return true;
}
