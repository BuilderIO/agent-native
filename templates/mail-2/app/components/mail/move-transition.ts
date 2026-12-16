/** Pure transitions for moving the open conversation to an existing label. */

export type MailLabelDialogMode = "label" | "move";

export const MOVE_COMMAND_ID = "mail.move";

export type MoveCurrentRole =
  | "user"
  | "inbox"
  | "done"
  | "spam"
  | "trash"
  | "unknown";

export interface MoveCurrentLabel {
  role: MoveCurrentRole;
  labelId: string | null;
}

export type MoveDestination =
  | { role: "user"; labelId: string; name: string }
  | { role: "done"; labelId: null; name: string }
  | { role: "spam"; labelId: "SPAM"; name: string }
  | { role: "trash"; labelId: "TRASH"; name: string };

export interface MoveDestinationRow {
  labelId: string;
  name: string;
  inUse: boolean;
}

/**
 * A picker row. System rows (Done/Spam/Trash) carry a display-only key badge and never show the
 * current in-use check; user rows keep the existing actionable checkmark. Kept separate from
 * MoveDestinationRow so the existing user-only helper and its tests stay unchanged.
 */
export interface MovePickerRow {
  role: "user" | "done" | "spam" | "trash";
  labelId: string | null;
  name: string;
  inUse: boolean;
  keyHint: string | null;
  destination: MoveDestination;
}

export interface MoveLabelDelta {
  addLabelIds: string[];
  removeLabelIds: string[];
}

// Provider label ids that the final filter always drops from both sides. Only documented provider
// roles are listed here.
const ALWAYS_FILTERED_LABEL_IDS = new Set(["SENT", "DRAFT", "STARRED"]);

export function isMoveCommand(commandId: string): boolean {
  return commandId === MOVE_COMMAND_ID;
}

/**
 * The single-key V entry. Matches the V key's keyCode and refuses any modifier so it does not
 * shadow compose/navigation shortcuts.
 */
export function isMoveShortcut(event: {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}): boolean {
  return (
    event.key.toLowerCase() === "v" &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.shiftKey
  );
}

/**
 * Resolves the current matcher label from the existing route folder binding
 * (`folderId`/`folderLabelId`), the same source the list "remove label"
 * shortcut uses. Anything that is a virtual or aggregate view without a single
 * provider-backed label is UNKNOWN rather than a guessed provider id.
 */
export function resolveMoveCurrentLabel({
  folderId,
  folderLabelId,
  splitId,
  searchOpen,
}: {
  folderId: string | null;
  folderLabelId: string | null;
  splitId?: string;
  searchOpen?: boolean;
}): MoveCurrentLabel {
  if (folderLabelId) return { role: "user", labelId: folderLabelId };
  if (!folderId && splitId && !searchOpen)
    return { role: "inbox", labelId: null };
  switch (folderId) {
    case "spam":
      return { role: "spam", labelId: "SPAM" };
    case "trash":
      return { role: "trash", labelId: "TRASH" };
    case "done":
      return { role: "done", labelId: null };
    case "inbox":
      return { role: "inbox", labelId: "INBOX" };
    default:
      // Splits, All, Starred, Muted, Sent, Drafts, Scheduled, Reminders,
      // Snippets, Knowledge Base and the unfiltered inbox list are virtual or
      // aggregate destinations we cannot bind to one provider label.
      return { role: "unknown", labelId: null };
  }
}

function filterAndDedupe(ids: Array<string | null | undefined>): string[] {
  const out: string[] = [];
  for (const id of ids) {
    if (!id || ALWAYS_FILTERED_LABEL_IDS.has(id) || out.includes(id)) continue;
    out.push(id);
  }
  return out;
}

/**
 * Source transition for an existing user-label destination: add the
 * destination, remove the system folders and the current label. The
 * destination may also appear in the removals (label -> itself); that overlap
 * is intentional and is resolved destination-add-wins by the ordered executor.
 */
export function computeMoveLabelDelta(
  current: MoveCurrentLabel,
  destination: MoveDestination,
): MoveLabelDelta {
  switch (destination.role) {
    case "done":
      return {
        addLabelIds: [],
        removeLabelIds: filterAndDedupe([
          "INBOX",
          "SPAM",
          "TRASH",
          current.labelId,
        ]),
      };
    case "spam":
      return {
        addLabelIds: filterAndDedupe([destination.labelId]),
        removeLabelIds: filterAndDedupe(["INBOX", "TRASH", current.labelId]),
      };
    case "trash":
      return {
        addLabelIds: filterAndDedupe([destination.labelId]),
        removeLabelIds: filterAndDedupe(["INBOX", "SPAM", current.labelId]),
      };
    default:
      return {
        addLabelIds: filterAndDedupe([destination.labelId]),
        removeLabelIds: filterAndDedupe([
          "INBOX",
          "SPAM",
          "TRASH",
          current.labelId,
        ]),
      };
  }
}

/**
 * The inverse relative to the thread's current label union, so Undo restores
 * membership instead of replaying the forward request.
 */
export function invertMoveLabelDelta(
  delta: MoveLabelDelta,
  threadLabels: readonly string[],
): MoveLabelDelta {
  const labels = new Set(threadLabels);
  return {
    addLabelIds: delta.removeLabelIds.filter((id) => labels.has(id)),
    removeLabelIds: delta.addLabelIds.filter((id) => !labels.has(id)),
  };
}

export function buildMoveRequest({
  thread,
  current,
  destination,
}: {
  thread: { labels: readonly string[] };
  current: MoveCurrentLabel;
  destination: MoveDestination;
}): { forward: MoveLabelDelta; inverse: MoveLabelDelta } {
  const forward = computeMoveLabelDelta(current, destination);
  return { forward, inverse: invertMoveLabelDelta(forward, thread.labels) };
}

export function sampleMoveTriagePatch(destination: MoveDestination):
  | {
      isArchived: true;
      isSpam: false;
      isTrashed: false;
      labelIds?: ["sample-projects"];
    }
  | { isSpam: true }
  | { isTrashed: true }
  | null {
  const archived = {
    isArchived: true,
    isSpam: false,
    isTrashed: false,
  } as const;
  switch (destination.role) {
    case "user":
      return destination.labelId === "sample-projects"
        ? { ...archived, labelIds: ["sample-projects"] }
        : null;
    case "done":
      return archived;
    case "spam":
      return { isSpam: true };
    case "trash":
      return { isTrashed: true };
  }
}

export function moveMessageKeys(
  current: MoveCurrentLabel,
  destination: MoveDestination,
) {
  const messageValues = { name: destination.name };
  if (destination.role === "spam") {
    return {
      message: "mail.thread.markingAsSpam",
      completedMessage: "mail.thread.markedAsSpam",
      messageValues,
    };
  }
  if (destination.role === "done") {
    const markingDone = current.role !== "done" && current.role !== "unknown";
    return {
      message: markingDone
        ? "mail.thread.movingAndMarkingDone"
        : "mail.thread.movingTo",
      completedMessage: markingDone
        ? "mail.thread.movedAndMarkedDone"
        : "mail.thread.movedTo",
      messageValues,
    };
  }
  const markingDone = current.role === "inbox";
  return {
    message: markingDone
      ? "mail.thread.movingAndMarkingDone"
      : "mail.thread.movingTo",
    completedMessage: markingDone
      ? "mail.thread.movedAndMarkedDone"
      : "mail.thread.movedTo",
    messageValues,
  };
}

function numericLabelValue(name: string): number | null {
  const value = Number(name);
  return !Number.isNaN(value) && name.trim() === value.toString()
    ? value
    : null;
}

/**
 * Source `compareLabelsNumerically`: numeric-looking names sort numerically,
 * numeric sorts before non-numeric, otherwise locale compare.
 */
export function compareMoveDestinationNames(a: string, b: string): number {
  const numericA = numericLabelValue(a);
  const numericB = numericLabelValue(b);
  if (numericA !== null && numericB !== null) return numericA - numericB;
  if (numericA !== null) return -1;
  if (numericB !== null) return 1;
  return a.localeCompare(b);
}

/**
 * Existing user-label destinations only, in empty-query order. The current label is marked inUse
 * but remains actionable: the row action is defined unconditionally and only paints a tick.
 */
export function moveDestinations(
  labels: ReadonlyArray<{ id: string; name: string; type?: string }>,
  current: MoveCurrentLabel,
): MoveDestinationRow[] {
  return labels
    .filter((label) => label.type === "user")
    .map((label) => ({
      labelId: label.id,
      name: label.name,
      inUse: current.labelId === label.id,
    }))
    .sort((a, b) => compareMoveDestinationNames(a.name, b.name));
}

/**
 * System-capable picker rows in empty-query order: Spam, Trash, Done, then the existing
 * numeric-sorted user labels. Spam and Trash appear only for the exact canonical provider ids in
 * the supplied catalog; Done is a neutral virtual role with no provider id. System rows carry a
 * display-only key badge and never the current in-use check.
 */
export function movePickerDestinations(
  labels: ReadonlyArray<{ id: string; name: string; type?: string }>,
  current: MoveCurrentLabel,
): MovePickerRow[] {
  const rows: MovePickerRow[] = [];
  const byId = new Map(labels.map((label) => [label.id, label]));
  const spam = byId.get("SPAM");
  if (spam) {
    rows.push({
      role: "spam",
      labelId: "SPAM",
      name: "Spam",
      inUse: false,
      keyHint: "!",
      destination: { role: "spam", labelId: "SPAM", name: "Spam" },
    });
  }
  const trash = byId.get("TRASH");
  if (trash) {
    rows.push({
      role: "trash",
      labelId: "TRASH",
      name: "Trash",
      inUse: false,
      keyHint: "#",
      destination: { role: "trash", labelId: "TRASH", name: "Trash" },
    });
  }
  rows.push({
    role: "done",
    labelId: null,
    name: "Done",
    inUse: false,
    keyHint: "E",
    destination: { role: "done", labelId: null, name: "Done" },
  });
  for (const row of moveDestinations(labels, current)) {
    rows.push({
      role: "user",
      labelId: row.labelId,
      name: row.name,
      inUse: row.inUse,
      keyHint: null,
      destination: {
        role: "user",
        labelId: row.labelId,
        name: row.name,
      },
    });
  }
  return rows;
}
