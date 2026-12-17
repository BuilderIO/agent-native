export interface CalendarSidebarMenuAction {
  id:
    | "make-default-calendar"
    | "show-only-calendar"
    | "calendar-settings"
    | "remove-calendar-from-list";
  label:
    | "makeDefaultCalendar"
    | "showOnlyCalendar"
    | "showEveryCalendar"
    | "restoreVisibility"
    | "googleCalendarSettings"
    | "removeCalendarFromList";
  href?: string;
  disabled: boolean;
  /**
 * "Remove calendar from list" is a destructive item in its own trailing section, after the
 * provider settings link.
 */
  destructive?: boolean;
  placement?: "trailing";
  onSelect: () => void;
}

export interface TeammateSidebarMenuAction {
  id:
    | "show-only-calendar"
    | "pin-teammate-calendar"
    | "meet-with-teammate"
    | "remove-teammate-from-list";
  label:
    | "showOnlyCalendar"
    | "pinCalendar"
    | "meetWithTeammate"
    | "removeTeammateFromList";
  href?: string;
  disabled: boolean;
  destructive?: boolean;
  placement?: "trailing";
  onSelect: () => void;
}

export type CalendarRowMenuAction =
  | CalendarSidebarMenuAction
  | TeammateSidebarMenuAction;

export interface CalendarSidebarMenuOptions {
  hasMultipleCalendars: boolean;
  canMakeDefault: boolean;
  isDefault: boolean;
  writeCapable: boolean;
  exclusiveActionLabel?: Extract<
    CalendarSidebarMenuAction["label"],
    "showOnlyCalendar" | "showEveryCalendar" | "restoreVisibility"
  >;
  onMakeDefault: () => void;
  onShowOnlyCalendar: () => void;
  settingsHref?: string;
  onOpenSettings?: (href: string) => void;
  /**
 * Hide this item on providers that cannot leave the list.
 */
  canRemoveFromList?: boolean;
  /**
 * The primary calendar always stays in the list.
 */
  removeFromListBlocked?: boolean;
  onRemoveFromList?: () => void;
}

export function getCalendarSidebarMenuActions({
  hasMultipleCalendars,
  canMakeDefault,
  isDefault,
  writeCapable,
  exclusiveActionLabel = "showOnlyCalendar",
  onMakeDefault,
  onShowOnlyCalendar,
  settingsHref,
  onOpenSettings,
  canRemoveFromList = false,
  removeFromListBlocked = false,
  onRemoveFromList,
}: CalendarSidebarMenuOptions): CalendarSidebarMenuAction[] {
  const actions: CalendarSidebarMenuAction[] = [];
  const removeAction: CalendarSidebarMenuAction[] =
    canRemoveFromList && onRemoveFromList
      ? [
          {
            id: "remove-calendar-from-list",
            label: "removeCalendarFromList",
            destructive: true,
            placement: "trailing",
            // Disable the item for the primary calendar and for the last remaining calendar rather
            // than hiding it.
            disabled: !hasMultipleCalendars || removeFromListBlocked,
            onSelect: onRemoveFromList,
          },
        ]
      : [];
  const settingsAction: CalendarSidebarMenuAction[] =
    settingsHref && onOpenSettings
      ? [
          {
            id: "calendar-settings",
            label: "googleCalendarSettings",
            href: settingsHref,
            disabled: false,
            onSelect: () => onOpenSettings(settingsHref),
          },
        ]
      : [];
  if (!hasMultipleCalendars) return [...settingsAction, ...removeAction];

  if (canMakeDefault) {
    actions.push({
      id: "make-default-calendar",
      label: "makeDefaultCalendar",
      disabled: isDefault || !writeCapable,
      onSelect: onMakeDefault,
    });
  }

  actions.push({
    id: "show-only-calendar",
    label: exclusiveActionLabel,
    disabled: false,
    onSelect: onShowOnlyCalendar,
  });

  return [...actions, ...settingsAction, ...removeAction];
}

export interface TeammateSidebarMenuOptions {
  pinned?: boolean;
  onShowOnlyCalendar: () => void;
  onPinCalendar?: () => void;
  onMeetWithTeammate?: () => void;
  onRemoveTeammate?: () => void;
}

export function getTeammateSidebarMenuActions({
  pinned = false,
  onShowOnlyCalendar,
  onPinCalendar,
  onMeetWithTeammate,
  onRemoveTeammate,
}: TeammateSidebarMenuOptions): TeammateSidebarMenuAction[] {
  const actions: TeammateSidebarMenuAction[] = [
    {
      id: "show-only-calendar",
      label: "showOnlyCalendar",
      disabled: false,
      onSelect: onShowOnlyCalendar,
    },
  ];
  if (!pinned && onPinCalendar) {
    actions.push({
      id: "pin-teammate-calendar",
      label: "pinCalendar",
      disabled: false,
      onSelect: onPinCalendar,
    });
  }
  if (onMeetWithTeammate) {
    actions.push({
      id: "meet-with-teammate",
      label: "meetWithTeammate",
      disabled: false,
      onSelect: onMeetWithTeammate,
    });
  }
  if (onRemoveTeammate) {
    actions.push({
      id: "remove-teammate-from-list",
      label: "removeTeammateFromList",
      destructive: true,
      placement: "trailing",
      disabled: false,
      onSelect: onRemoveTeammate,
    });
  }
  return actions;
}

/** Provider settings page for one connected calendar; undefined when the calendar has no provider id. */
export function googleCalendarSettingsHref(calendar: {
  provider?: string;
  providerCalendarId?: string;
  accountLabel?: string | null;
}): string | undefined {
  if (calendar.provider !== "google_calendar" || !calendar.providerCalendarId)
    return undefined;
  const bytes = new TextEncoder().encode(calendar.providerCalendarId);
  const encoded = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const href = `https://calendar.google.com/calendar/r/settings/calendar/${encoded}`;
  const account = calendar.accountLabel?.trim();
  return account?.includes("@")
    ? `${href}?authuser=${encodeURIComponent(account)}`
    : href;
}
