export type TimeZoneMenuActionId =
  | "change"
  | "rename"
  | "make-primary"
  | "make-secondary"
  | "add-primary"
  | "add-secondary"
  | "remove"
  | "return-home";

export type TimeZoneMenuLabel =
  | "changeTimeZone"
  | "rename"
  | "makePrimary"
  | "makeSecondary"
  | "addAsPrimary"
  | "addAsSecondary"
  | "removeTimeZone"
  | "returnHome";

export interface TimeZoneMenuState {
  zoneId: string;
  kind: "saved" | "temporary";
  role?: "primary" | "secondary";
  visibleZoneCount: number;
  canRemoveLastZone?: boolean;
  canAddZone?: boolean;
  isDefaultZone?: boolean;
  openedFromOverflow?: boolean;
  manipulationOnly?: boolean;
  isPlaceholder?: boolean;
}

export interface TimeZoneMenuHandlers {
  openPicker: () => void;
  rename: (zoneId: string) => void;
  makePrimary: (zoneId: string) => void;
  makeSecondary: (zoneId: string) => void;
  add: (zoneId: string, options: { primary: boolean }) => void;
  remove: (zoneId: string) => void;
  returnHome: (zoneId: string) => void;
}

export interface TimeZoneMenuAction {
  id: TimeZoneMenuActionId;
  label: TimeZoneMenuLabel;
  disabled: boolean;
  destructive: boolean;
  shortcut?: "Esc";
  onSelect: () => void;
}

export function getTimeZoneMenuEscapeAction(
  state: TimeZoneMenuState,
  onReturnHome: (zoneId: string) => void,
): (() => void) | undefined {
  if (state.kind !== "temporary") return undefined;

  return () => onReturnHome(state.zoneId);
}

export function getTimeZoneMenuActions(
  state: TimeZoneMenuState,
  handlers: TimeZoneMenuHandlers,
): TimeZoneMenuAction[] {
  const actions: TimeZoneMenuAction[] = [];
  const canRemoveZone =
    state.kind === "temporary" || state.visibleZoneCount > 1;

  if (state.kind === "saved") {
    if (!state.openedFromOverflow) {
      actions.push({
        id: "change",
        label: "changeTimeZone",
        disabled: state.manipulationOnly ?? false,
        destructive: false,
        onSelect: handlers.openPicker,
      });
      actions.push({
        id: "rename",
        label: "rename",
        disabled:
          (state.manipulationOnly ?? false) || (state.isPlaceholder ?? false),
        destructive: false,
        onSelect: () => handlers.rename(state.zoneId),
      });
    }

    if (!state.openedFromOverflow) {
      if (state.role === "primary" && canRemoveZone) {
        actions.push({
          id: "make-secondary",
          label: "makeSecondary",
          disabled: false,
          destructive: false,
          onSelect: () => handlers.makeSecondary(state.zoneId),
        });
      } else if (state.role === "secondary") {
        actions.push({
          id: "make-primary",
          label: "makePrimary",
          disabled: state.isDefaultZone ?? false,
          destructive: false,
          onSelect: () => handlers.makePrimary(state.zoneId),
        });
      }
    }
  } else {
    actions.push({
      id: "add-primary",
      label: "addAsPrimary",
      disabled: state.canAddZone === false,
      destructive: false,
      onSelect: () => handlers.add(state.zoneId, { primary: true }),
    });
    actions.push({
      id: "add-secondary",
      label: "addAsSecondary",
      disabled: state.canAddZone === false,
      destructive: false,
      onSelect: () => handlers.add(state.zoneId, { primary: false }),
    });
  }

  actions.push({
    id: state.kind === "temporary" ? "return-home" : "remove",
    label: state.kind === "temporary" ? "returnHome" : "removeTimeZone",
    disabled: !(canRemoveZone || state.canRemoveLastZone),
    destructive: true,
    ...(state.kind === "temporary" ? { shortcut: "Esc" as const } : {}),
    onSelect: () =>
      state.kind === "temporary"
        ? handlers.returnHome(state.zoneId)
        : handlers.remove(state.zoneId),
  });

  return actions;
}
