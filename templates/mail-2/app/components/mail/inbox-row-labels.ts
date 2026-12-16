import type { LabelCatalogEntry } from "../../../shared/label-chips";
import type { InboxThreadItem } from "./types";

// Provider labels carry optional keys with explicit `undefined`; the chip
// catalog only has optional keys, so drop the absent ones instead of passing
// `undefined` through.
export function toLabelCatalogEntry(label: {
  id: string;
  name: string;
  type?: "system" | "user" | undefined;
  identity?: string | undefined;
  color?:
    | {
        backgroundColor?: string | undefined;
        textColor?: string | undefined;
      }
    | undefined;
}): LabelCatalogEntry {
  const backgroundColor = label.color?.backgroundColor;
  const textColor = label.color?.textColor;
  const metadata = {
    ...(label.type ? { type: label.type } : {}),
    ...(label.identity ? { identity: label.identity } : {}),
  };
  if (backgroundColor === undefined && textColor === undefined)
    return { id: label.id, name: label.name, ...metadata };
  return {
    id: label.id,
    name: label.name,
    ...metadata,
    color: {
      ...(backgroundColor !== undefined ? { backgroundColor } : {}),
      ...(textColor !== undefined ? { textColor } : {}),
    },
  };
}

export type RowChipLabels = {
  muted: string;
  spam: string;
  trash: string;
};

type AccountLabel = {
  id: string;
  name: string;
  type?: "system" | "user" | undefined;
  identity?: string | undefined;
};

// Gmail's convention for labels another app manages: "[App]/Group/Name".
const APP_MANAGED_LABEL = /^\[[^\]]+\]\//;

// Action labels arrive as "[<count>. <Action>]"; the row shows only the action text, so "[1.
// Respond]" displays as "Respond".
const ACTION_LABEL = /^\[\d+\.\s*(.+?)\]$/;

// The list renders one chip per row: Muted first, then Spam or Trash where
// that state is worth flagging, then the first user label that isn't the one
// the list is already filtered to. App-managed labels stay off the row.
export function rowLabelChip(
  item: Pick<
    InboxThreadItem,
    "labels" | "displayLabel" | "messageLabelIdsByMessage"
  >,
  accountLabels: readonly AccountLabel[] | undefined,
  view: {
    folderId: string | null;
    activeLabelId: string | null;
    searching: boolean;
  },
  names: RowChipLabels,
): string | undefined {
  if (item.displayLabel) return item.displayLabel;
  const has = (id: string) => item.labels.includes(id);
  if (has("MUTE") && view.folderId !== "muted") return names.muted;
  const everyMessageSpam = item.messageLabelIdsByMessage?.length
    ? item.messageLabelIdsByMessage.every((labels) => labels?.includes("SPAM"))
    : has("SPAM");
  if (everyMessageSpam && view.folderId !== "spam") return names.spam;
  if (has("TRASH") && view.searching) return names.trash;
  const name = accountLabels?.find(
    (label) =>
      label.type === "user" &&
      !label.identity &&
      !APP_MANAGED_LABEL.test(label.name) &&
      label.id !== view.activeLabelId &&
      has(label.id),
  )?.name;
  return name === undefined
    ? undefined
    : (ACTION_LABEL.exec(name)?.[1] ?? name);
}

export function withRowLabelChips(
  items: InboxThreadItem[],
  accountLabels: readonly AccountLabel[] | undefined,
  view: Parameters<typeof rowLabelChip>[2],
  names: RowChipLabels,
): InboxThreadItem[] {
  let changed = false;
  const next = items.map((item) => {
    const displayLabel = rowLabelChip(item, accountLabels, view, names);
    if (displayLabel === item.displayLabel) return item;
    changed = true;
    const updated = { ...item };
    delete updated.displayLabel;
    if (displayLabel !== undefined) updated.displayLabel = displayLabel;
    return updated;
  });
  return changed ? next : items;
}
