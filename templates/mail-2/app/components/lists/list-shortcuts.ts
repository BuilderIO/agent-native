export type MailListShortcutDestination =
  | "all-mail"
  | "done"
  | "drafts"
  | "inbox"
  | "important"
  | "muted"
  | "other-split"
  | "reminders"
  | "sent"
  | "snippets"
  | "spam"
  | "starred"
  | "trash";

export type MailListShortcutAction =
  | { type: "prefix" }
  | { type: "jump-to-start" }
  | { type: "navigate"; destination: MailListShortcutDestination }
  | { type: "open-label-picker" }
  | { type: "open-move-picker" }
  | { type: "open-go-to" }
  | null;

export interface MailListShortcutContext {
  inboxDestination: "inbox" | "important";
  isMicrosoft: boolean;
}

const destinations: Readonly<Record<string, MailListShortcutDestination>> = {
  a: "all-mail",
  d: "drafts",
  e: "done",
  h: "reminders",
  m: "muted",
  o: "other-split",
  s: "starred",
  t: "sent",
  "!": "spam",
  "#": "trash",
  ";": "snippets",
};

export function getMailListShortcutAction(
  key: string,
  prefixPending: boolean,
  context: MailListShortcutContext,
): MailListShortcutAction {
  const normalizedKey = key.toLowerCase();
  if (!prefixPending) return normalizedKey === "g" ? { type: "prefix" } : null;

  if (normalizedKey === "g") return { type: "jump-to-start" };
  if (normalizedKey === "l" || normalizedKey === "f") {
    return { type: "open-go-to" };
  }
  if (normalizedKey === "i") {
    return { type: "navigate", destination: context.inboxDestination };
  }
  if (context.isMicrosoft && (normalizedKey === "m" || normalizedKey === "s")) {
    return null;
  }
  const destination = destinations[normalizedKey];
  return destination ? { type: "navigate", destination } : null;
}
