export type KeyboardHelpGroupId =
  | "actions"
  | "navigation"
  | "conversations"
  | "labels"
  | "messages"
  | "compose"
  | "pop-out-compose"
  | "format"
  | "folders"
  | "windows"
  | "calendar"
  | "filters";

export type KeyboardHelpRow = {
  id: string;
  keys: readonly string[];
  productName?: boolean;
};

export type KeyboardHelpGroup = {
  id: KeyboardHelpGroupId;
  rows: readonly KeyboardHelpRow[];
};

export const KEYBOARD_HELP_GROUPS = [
  {
    id: "actions",
    rows: [
      { id: "actions-01", keys: ["⌘", "K"], productName: true },
      { id: "actions-02", keys: ["/"] },
      { id: "actions-03", keys: ["Z"] },
      { id: "actions-04", keys: ["?"] },
    ],
  },
  {
    id: "navigation",
    rows: [
      { id: "navigation-01", keys: ["J", "K"] },
      { id: "navigation-02", keys: ["N", "P"] },
      { id: "navigation-03", keys: ["enter"] },
      { id: "navigation-04", keys: ["esc"] },
      { id: "navigation-05", keys: ["tab"] },
      { id: "navigation-06", keys: ["shift", "tab"] },
      { id: "navigation-07", keys: ["←"] },
      { id: "navigation-08", keys: ["space"] },
      { id: "navigation-09", keys: ["shift", "space"] },
      { id: "navigation-10", keys: ["⌘", "↑"] },
      { id: "navigation-11", keys: ["⌘", "↓"] },
      { id: "navigation-12", keys: ["control", "1-9"] },
      { id: "navigation-13", keys: ["→", "←", "↓", "↑"], productName: true },
    ],
  },
  {
    id: "conversations",
    rows: [
      { id: "conversations-01", keys: ["E"] },
      { id: "conversations-02", keys: ["shift", "E"] },
      { id: "conversations-03", keys: ["H"] },
      { id: "conversations-04", keys: ["S"] },
      { id: "conversations-17", keys: ["V"] },
      { id: "conversations-05", keys: ["U"] },
      { id: "conversations-06", keys: ["i"] },
      { id: "conversations-07", keys: ["shift", "M"] },
      { id: "conversations-08", keys: ["#"] },
      { id: "conversations-09", keys: ["!"] },
      { id: "conversations-11", keys: ["⌘", "P"] },
      { id: "conversations-12", keys: ["X"] },
      { id: "conversations-13", keys: ["esc"] },
      { id: "conversations-14", keys: ["⌘", "A"] },
      { id: "conversations-15", keys: ["⌘", "shift", "A"] },
      { id: "conversations-16", keys: ["⌘", "S"] },
      { id: "conversations-18", keys: ["M"] },
      { id: "conversations-19", keys: [":"] },
      { id: "conversations-20", keys: ["⌘", "delete"] },
    ],
  },
  {
    id: "labels",
    rows: [
      { id: "labels-01", keys: ["V"] },
      { id: "labels-02", keys: ["L"] },
      { id: "labels-03", keys: ["Y"] },
      { id: "labels-04", keys: ["["] },
      { id: "labels-05", keys: ["]"] },
      { id: "labels-06", keys: ["shift", "Y"] },
    ],
  },
  {
    id: "messages",
    rows: [
      { id: "messages-01", keys: ["C"] },
      { id: "messages-02", keys: ["enter"] },
      { id: "messages-03", keys: ["R"] },
      { id: "messages-04", keys: ["F"] },
      { id: "messages-05", keys: ["⌘", "O"] },
      { id: "messages-06", keys: ["tab"] },
      { id: "messages-07", keys: ["O"] },
      { id: "messages-08", keys: ["shift", "H"] },
      { id: "messages-09", keys: ["shift", "O"] },
      { id: "messages-10", keys: ["shift", "N"] },
      { id: "messages-11", keys: ["⌘", ";"] },
    ],
  },
  {
    id: "compose",
    rows: [
      { id: "compose-01", keys: ["⌘", "shift", "O"] },
      { id: "compose-02", keys: ["⌘", "shift", "C"] },
      { id: "compose-03", keys: ["⌘", "shift", "B"] },
      { id: "compose-04", keys: ["⌘", "shift", "F"] },
      { id: "compose-05", keys: ["⌘", "shift", "S"] },
      { id: "compose-06", keys: ["⌘", "J"] },
      { id: "compose-07", keys: ["⌘", "shift", "U"] },
      { id: "compose-08", keys: ["⌘", "shift", ","] },
      { id: "compose-09", keys: ["⌘", "shift", "I"] },
      { id: "compose-10", keys: ["⌘", "shift", "H"] },
      { id: "compose-11", keys: ["⌘", "shift", "L"] },
      { id: "compose-12", keys: [";"] },
      { id: "compose-13", keys: [":"] },
      { id: "compose-14", keys: ["⌘", "enter"] },
      { id: "compose-15", keys: ["⌘", "shift", "Z"] },
      { id: "compose-16", keys: ["⌘", "shift", "enter"] },
    ],
  },
  {
    id: "pop-out-compose",
    rows: [
      { id: "pop-out-compose-01", keys: ["shift", "C"] },
      { id: "pop-out-compose-02", keys: ["shift", "enter"] },
      { id: "pop-out-compose-03", keys: ["shift", "R"] },
      { id: "pop-out-compose-04", keys: ["shift", "F"] },
      { id: "pop-out-compose-05", keys: ["⌘", "shift", "P"] },
      { id: "pop-out-compose-06", keys: ["⌘", "shift", "P"] },
      { id: "pop-out-compose-07", keys: ["⌘", "/"] },
      { id: "pop-out-compose-08", keys: ["⌘", "D"] },
    ],
  },
  {
    id: "format",
    rows: [
      { id: "format-01", keys: ["⌘", "B"] },
      { id: "format-02", keys: ["⌘", "I"] },
      { id: "format-03", keys: ["⌘", "U"] },
      { id: "format-04", keys: ["⌘", "K"] },
      { id: "format-05", keys: ["⌘", "O"] },
      { id: "format-06", keys: ["⌘", "shift", "X"] },
      { id: "format-07", keys: ["⌘", "shift", "7"] },
      { id: "format-08", keys: ["⌘", "shift", "8"] },
      { id: "format-09", keys: ["⌘", "shift", "9"] },
      { id: "format-10", keys: ["tab"] },
      { id: "format-11", keys: ["shift", "tab"] },
      { id: "format-12", keys: ["⌘", "]"] },
      { id: "format-13", keys: ["⌘", "["] },
    ],
  },
  {
    id: "folders",
    rows: [
      { id: "folders-01", keys: ["G", "then", "I"] },
      { id: "folders-02", keys: ["G", "then", "I"] },
      { id: "folders-03", keys: ["G", "then", "O"] },
      { id: "folders-04", keys: ["G", "then", "S"] },
      { id: "folders-05", keys: ["G", "then", "D"] },
      { id: "folders-06", keys: ["G", "then", "T"] },
      { id: "folders-07", keys: ["G", "then", "E"] },
      { id: "folders-08", keys: ["G", "then", "H"] },
      { id: "folders-09", keys: ["G", "then", "M"] },
      { id: "folders-10", keys: ["G", "then", ";"] },
      { id: "folders-11", keys: ["G", "then", "!"] },
      { id: "folders-12", keys: ["G", "then", "#"] },
      { id: "folders-13", keys: ["G", "then", "A"] },
      { id: "folders-14", keys: ["G", "then", "L"] },
    ],
  },
  {
    id: "windows",
    rows: [
      { id: "windows-01", keys: ["⌘", "T"] },
      { id: "windows-02", keys: ["⌘", "shift", "]"] },
      { id: "windows-03", keys: ["⌘", "shift", "["] },
      { id: "windows-04", keys: ["⌘", "W"] },
      { id: "windows-05", keys: ["⌘", "="] },
      { id: "windows-06", keys: ["⌘", "-"] },
      { id: "windows-07", keys: ["⌘", "0"] },
      { id: "windows-08", keys: ["⌘", "F"] },
      { id: "windows-09", keys: ["control", "/"] },
    ],
  },
  {
    id: "calendar",
    rows: [
      { id: "calendar-01", keys: ["0"] },
      { id: "calendar-02", keys: ["2"] },
      { id: "calendar-03", keys: ["–"] },
      { id: "calendar-04", keys: ["="] },
      { id: "calendar-05", keys: ["⌘", "shift", "A"] },
      { id: "calendar-06", keys: ["B"] },
      { id: "calendar-07", keys: ["shift", "B"] },
    ],
  },
  {
    id: "filters",
    rows: [
      { id: "filters-01", keys: ["shift", "U"] },
      { id: "filters-02", keys: ["shift", "S"] },
      { id: "filters-03", keys: ["shift", "I"] },
      { id: "filters-04", keys: ["shift", "R"] },
    ],
  },
] satisfies readonly KeyboardHelpGroup[];
