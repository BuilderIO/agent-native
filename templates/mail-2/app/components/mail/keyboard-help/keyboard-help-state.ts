import { matchScore } from "../command-palette/command-registry";
import {
  KEYBOARD_HELP_GROUPS,
  type KeyboardHelpGroupId,
  type KeyboardHelpRow,
} from "./keyboard-help-data";

export type KeyboardHelpDisplayRow = KeyboardHelpRow & {
  label: string;
  highlighted: boolean;
};

export type KeyboardHelpDisplayGroup = {
  id: KeyboardHelpGroupId;
  label: string;
  rows: KeyboardHelpDisplayRow[];
};

export type KeyboardHelpCopy = {
  groupLabels: Record<KeyboardHelpGroupId, string>;
  rowLabels: Record<KeyboardHelpGroupId, string>;
  unsubscribeLabel?: string;
};

export type KeyboardHelpPlatform = "mac" | "chromeos" | "other";

export function keyboardHelpPlatform(): KeyboardHelpPlatform {
  if (typeof navigator === "undefined") return "other";
  if (navigator.platform.includes("Mac")) return "mac";
  return navigator.userAgent.toLowerCase().includes("cros")
    ? "chromeos"
    : "other";
}

// What the signed-in account can actually do. A flag left unset keeps the row
// as written, so callers with no account data still see the whole table.
export type KeyboardHelpAvailability = {
  sendAndDone?: boolean;
  aiFeatures?: boolean;
  comments?: boolean;
  sharing?: boolean;
  gmail?: boolean;
  demoAccount?: boolean;
};

function rowIsAvailable(
  rowId: string,
  availability: KeyboardHelpAvailability,
): boolean {
  if (rowId === "navigation-12") return availability.demoAccount !== true;
  if (rowId === "conversations-17") return availability.gmail !== true;
  if (rowId === "compose-14") return availability.sendAndDone !== true;
  if (rowId === "conversations-06") return availability.aiFeatures !== false;
  if (rowId === "calendar-07") return availability.aiFeatures !== false;
  if (rowId === "conversations-16") return availability.sharing !== false;
  if (
    rowId === "conversations-18" ||
    rowId === "conversations-19" ||
    rowId === "conversations-20"
  )
    return availability.comments === true;
  return true;
}

function resolveRowKeys(
  rowId: string,
  keys: readonly string[],
  availability: KeyboardHelpAvailability,
  platform: KeyboardHelpPlatform,
): readonly string[] {
  if (rowId === "actions-01") return ["⌘", "K"];
  if (
    ["conversations-14", "conversations-15", "conversations-16"].includes(rowId)
  )
    return [platform === "mac" ? "⌘" : "Ctrl", ...keys.slice(1)];
  if (rowId === "conversations-20")
    return platform === "mac" ? ["⌘", "delete"] : ["Ctrl", "backspace"];
  if (rowId === "windows-09")
    return platform === "mac" ? ["control", "/"] : ["alt", "/"];
  if (rowId === "navigation-12") {
    if (platform === "mac") return ["control", "1-9"];
    if (platform === "chromeos") return ["ctrl", "1-9"];
    return ["alt", "1-9"];
  }
  // Send + Mark Done takes over the plain send chord once the account sends
  // and marks done together.
  if (rowId === "compose-16" && availability.sendAndDone === true) {
    return ["⌘", "enter"];
  }
  return keys;
}

export function createKeyboardHelpDisplayGroups(
  copy: KeyboardHelpCopy,
  availability: KeyboardHelpAvailability = {},
  platform: KeyboardHelpPlatform = "other",
): KeyboardHelpDisplayGroup[] {
  const groups = KEYBOARD_HELP_GROUPS.map((group) => {
    const labels = copy.rowLabels[group.id].split("\n");
    if (labels.length !== group.rows.length) {
      throw new Error(
        `Keyboard help group ${group.id} has ${group.rows.length} rows but ${labels.length} labels.`,
      );
    }

    return {
      ...group,
      label: copy.groupLabels[group.id],
      rows: group.rows
        .map((row, index) => {
          const label = labels[index];
          if (label === undefined || label.length === 0) {
            throw new Error(
              `Keyboard help group ${group.id} has an empty label at row ${index + 1}.`,
            );
          }
          return {
            ...row,
            keys: resolveRowKeys(row.id, row.keys, availability, platform),
            label,
            highlighted: false,
          };
        })
        .filter((row) => rowIsAvailable(row.id, availability)),
    };
  });
  if (copy.unsubscribeLabel) {
    const conversations = groups.find((group) => group.id === "conversations");
    if (conversations) {
      const printIndex = conversations.rows.findIndex(
        (row) => row.id === "conversations-11",
      );
      conversations.rows.splice(
        printIndex >= 0 ? printIndex : conversations.rows.length,
        0,
        {
          id: "conversations-10",
          keys: ["⌘", "U"],
          label: copy.unsubscribeLabel,
          highlighted: false,
        },
      );
    }
  }
  return groups;
}

// A group stays while its title or any row name fuzzy-matches; it then lists
// every row, with the matching rows marked so the rest can recede.
export function filterKeyboardHelpGroups(
  groups: readonly KeyboardHelpDisplayGroup[],
  query: string,
): KeyboardHelpDisplayGroup[] {
  const needle = query.trim().toLocaleLowerCase();
  if (needle === "") return [...groups];

  return groups.flatMap((group) => {
    const rows = group.rows.map((row) => ({
      ...row,
      highlighted: matchScore(row.label, needle) > 0,
    }));
    const keep =
      rows.some((row) => row.highlighted) ||
      matchScore(group.label, needle) > 0;
    return keep ? [{ ...group, rows }] : [];
  });
}
