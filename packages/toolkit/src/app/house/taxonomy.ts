export const HOUSE_PARTS = [
  "shell.root",
  "shell.rail",
  "shell.sidebar",
  "shell.sidebar-header",
  "shell.sidebar-section",
  "shell.sidebar-item",
  "shell.sidebar-footer",
  "shell.canvas",
  "shell.pane",
  "shell.topbar",
  "shell.toolbar",
  "shell.inspector",
  "shell.inspector-section",
  "shell.inspector-row",
  "shell.dock",
  "nav.tabs",
  "nav.tab",
  "nav.segmented",
  "nav.segmented-item",
  "nav.breadcrumb",
  "filter.bar",
  "filter.chip",
  "search.bar",
  "search.input",
  "list.surface",
  "list.group",
  "list.group-header",
  "list.row",
  "list.row-meta",
  "board.canvas",
  "board.column",
  "board.column-header",
  "board.card",
  "board.card-meta",
  "table.surface",
  "table.header",
  "table.row",
  "doc.stage",
  "doc.sheet",
  "doc.header",
  "notebook.canvas",
  "notebook.cell",
  "notebook.cell-header",
  "notebook.output",
  "control.primary",
  "control.secondary",
  "control.input",
  "control.select",
  "control.badge",
  "control.chip",
  "control.pill",
  "dialog.surface",
  "popover.surface",
  "menu.surface",
  "empty.state",
  "onboarding.card",
  "selection.bar",
] as const;

export type SharedHousePart = (typeof HOUSE_PARTS)[number];

export type AppHousePart = `${"mail" | "calendar" | "deck"}.${string}`;

export type HousePart = SharedHousePart | AppHousePart;

export type HouseSurfaceKind =
  | "dialog"
  | "alert"
  | "menu"
  | "popover"
  | "tooltip"
  | "select"
  | "sheet"
  | "command";

export type HouseEmphasis = "primary" | "secondary" | "subtle";
