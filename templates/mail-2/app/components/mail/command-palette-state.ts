import type { InboxThreadItem } from "../../../shared/inbox-threads";
import type { MailOutboxEntry } from "../../hooks/use-mail-outbox";
import {
  localModifiersFromOutbox,
  overlayModifiersOnItems,
} from "../../lib/mail-local-modifiers";

export function findPaletteCommandByShortcut<
  T extends { dataset: { mailCommandShortcut?: string } },
>(items: readonly T[], query: string): T | null {
  const shortcut = query.trim().toLocaleLowerCase();
  if (shortcut.length !== 1) return null;
  return (
    items.find(
      (item) =>
        item.dataset.mailCommandShortcut?.toLocaleLowerCase() === shortcut,
    ) ?? null
  );
}

/**
 * The conversation Cmd+K acts on: the open one, or the highlighted row when no
 * conversation is open. A different open conversation never lends its row.
 */
/**
 * A search row is fetched once and can predate a change made a moment before
 * (a just-set reminder), and only the local store lays queued changes over
 * rows. The palette acts on this row, so the queued changes go over it here
 * whether or not the store exists; otherwise Remove Reminder is left out.
 */
export function withQueuedOutbox(
  item: InboxThreadItem | null,
  entries: readonly MailOutboxEntry[],
): InboxThreadItem | null {
  if (!item || entries.length === 0) return item;
  const modifiers = localModifiersFromOutbox(entries).filter(
    (modifier) => modifier.threadId === item.threadId,
  );
  return modifiers.length
    ? overlayModifiersOnItems([item], modifiers)[0]!
    : item;
}

export function resolvePaletteCommandThread<T extends { threadId: string }>(
  selectedItem: T | null | undefined,
  openThreadId: string | null | undefined,
): T | null {
  if (!selectedItem) return null;
  return !openThreadId || selectedItem.threadId === openThreadId
    ? selectedItem
    : null;
}

/**
 * `commandThread` is captured when the palette opens. A conversation opened a
 * moment earlier can still be loading its metadata then, and a reminder queued
 * a moment earlier can still be unmerged into the row, so the snapshot would
 * leave the conversation rows (Remove Reminder, Reply All) out for as long as
 * the palette stays open. The live row replaces the snapshot of the same
 * conversation, and fills in a snapshot that found none for the open one.
 */
export function resolveLivePaletteThread<
  T extends { threadId: string },
>(input: {
  atOpen: T | null;
  selectedItem: T | null | undefined;
  openThreadId: string | null | undefined;
  composeOpen: boolean;
}): T | null {
  const { atOpen, selectedItem, openThreadId, composeOpen } = input;
  if (atOpen) {
    return selectedItem?.threadId === atOpen.threadId ? selectedItem : atOpen;
  }
  if (composeOpen || !openThreadId) return null;
  return resolvePaletteCommandThread(selectedItem, openThreadId);
}

export type PaletteSnippet = {
  id: string;
  name: string;
  body: string;
};

export type SampleMailSnippetLabels = {
  body: string;
  name: string;
};

export function getSampleMailSnippets(labels: SampleMailSnippetLabels) {
  return [
    {
      id: "sample-reply",
      name: labels.name,
      body: labels.body,
    },
  ] as const satisfies readonly PaletteSnippet[];
}

export type PaletteReminderCommand = {
  id: string;
  icon: "arrow-right" | "clock" | "settings";
  label: string;
  shortcuts?: readonly string[];
  searchAliases?: readonly string[];
};

export type PaletteReminderLabels = {
  goToReminders: string;
  remindMe: string;
  settings: string;
};

export function getSamplePaletteReminderCommands(
  labels: PaletteReminderLabels,
) {
  return [
    {
      id: "reminder:remind-me",
      icon: "clock",
      label: labels.remindMe,
      shortcuts: ["H"],
    },
    {
      id: "reminder:go-to",
      icon: "arrow-right",
      label: labels.goToReminders,
      shortcuts: ["G", "H"],
    },
    {
      id: "reminder:settings",
      icon: "settings",
      label: labels.settings,
      searchAliases: [`${labels.remindMe} Settings`],
    },
  ] as const satisfies readonly PaletteReminderCommand[];
}

export type PaletteSplitInboxCommand = {
  id: string;
  icon: "arrow-right" | "branch" | "settings";
  label: string;
};

export type PaletteSplitInboxLabels = {
  add: string;
  library: string;
  new: string;
  next: string;
  settings: string;
};

export function getSamplePaletteSplitInboxCommands(
  labels: PaletteSplitInboxLabels,
) {
  return [
    { id: "split-inbox:add", icon: "branch", label: labels.add },
    { id: "split-inbox:new", icon: "branch", label: labels.new },
    { id: "split-inbox:next", icon: "arrow-right", label: labels.next },
    {
      id: "split-inbox:library",
      icon: "settings",
      label: labels.library,
    },
    {
      id: "split-inbox:settings",
      icon: "settings",
      label: labels.settings,
    },
  ] as const satisfies readonly PaletteSplitInboxCommand[];
}

export function getVisiblePaletteReminderCommands(
  commands: readonly PaletteReminderCommand[],
  query: string,
) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) return [];

  return commands.filter((command) =>
    [command.label, ...(command.searchAliases ?? [])].some((searchTerm) =>
      searchTerm.toLocaleLowerCase().includes(normalizedQuery),
    ),
  );
}

export function getVisiblePaletteSplitInboxCommands(
  commands: readonly PaletteSplitInboxCommand[],
  query: string,
) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) return [];

  return commands.filter((command) =>
    command.label.toLocaleLowerCase().includes(normalizedQuery),
  );
}

export function getPaletteSplitInboxCommandEnabled(
  command: PaletteSplitInboxCommand,
  hasMultipleSplits: boolean,
) {
  // Only the split-cycling row is wired to a sample action; the add, create,
  // library and settings rows stay unavailable so choosing one cannot silently
  // do nothing.
  return command.id === "split-inbox:next" && hasMultipleSplits;
}

const SNIPPET_COMMAND_QUERIES: ReadonlySet<string> = new Set([
  "use snippet",
  "insert snippet",
  "use template",
  "insert template",
  "insert canned response",
]);

/** The registry's own labels for the snippet command ("Use Snippet", its aliases). */
export function isPaletteSnippetListQuery(query: string, actionLabel: string) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  return (
    Boolean(normalizedQuery) &&
    (actionLabel.trim().toLocaleLowerCase() === normalizedQuery ||
      SNIPPET_COMMAND_QUERIES.has(normalizedQuery))
  );
}

export function getVisiblePaletteSnippets(
  snippets: readonly PaletteSnippet[],
  query: string,
  actionLabel: string,
) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) return [];

  // Those labels list every saved snippet, the way the picker does.
  const listsAll = isPaletteSnippetListQuery(query, actionLabel);

  return snippets.filter(
    (snippet) =>
      listsAll || snippet.name.toLocaleLowerCase().includes(normalizedQuery),
  );
}

export function isCommandPaletteShortcut(
  key: string,
  metaKey: boolean,
  ctrlKey: boolean,
  _shiftKey = false,
  altKey = false,
) {
  return (metaKey || ctrlKey) && !altKey && key.toLowerCase() === "k";
}

export type CommandPaletteShortcutAction = "open" | "close" | "ignore";

// The command shortcut toggles its own palette and leaves a different open
// command alone, so a second press never re-opens over something else.
export function getCommandPaletteShortcutAction(
  paletteOpen: boolean,
  otherCommandOpen: boolean,
): CommandPaletteShortcutAction {
  if (paletteOpen) return "close";
  return otherCommandOpen ? "ignore" : "open";
}

export function getCommandEscapeAction(queryLength: number) {
  return queryLength > 0 ? "clear-query" : "close";
}

export function getNextCommandHighlightIndex(
  currentIndex: number,
  itemCount: number,
  direction: "down" | "up",
  startsUnhighlighted: boolean,
) {
  if (itemCount === 0) return null;
  if (startsUnhighlighted && direction === "up" && currentIndex <= 0) {
    return null;
  }
  return direction === "down"
    ? (currentIndex + 1) % itemCount
    : currentIndex <= 0
      ? itemCount - 1
      : currentIndex - 1;
}

// Primary-modifier arrows jump to the ends of the list; the plain arrows step.
export function getCommandJumpIndex(
  itemCount: number,
  direction: "down" | "up",
) {
  if (itemCount === 0) return null;
  return direction === "down" ? itemCount - 1 : 0;
}

export function getCommandNavigationKey(event: {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  isComposing?: boolean;
}): { direction: "down" | "up"; jump: boolean } | null {
  if (event.isComposing) return null;
  const primary = event.metaKey || event.ctrlKey;
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    return {
      direction: event.key === "ArrowDown" ? "down" : "up",
      jump: primary,
    };
  }
  if (
    primary &&
    !event.altKey &&
    !event.shiftKey &&
    event.key.toLowerCase() === "j"
  ) {
    return { direction: "down", jump: false };
  }
  return null;
}
