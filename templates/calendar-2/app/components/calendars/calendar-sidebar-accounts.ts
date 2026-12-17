import { isQaFixtureCalendarName } from "@shared/qa-fixture-calendar";
import type { CalendarSource } from "@shared/types";

import type { CalendarSidebarGroup } from "@/components/calendars/CalendarSidebarList";

type GoogleConnection = {
  id: string;
  status: string;
  grantedToApp: boolean;
  canReadOrganizationEvents?: boolean;
};

export function deriveCalendarSidebarAccounts({
  calendars,
  googleConnections,
  localCollapsedAccountIds,
  collapsedCalendarAccountIds,
  calendarOrderByAccount = {},
  settingsCalendarAccountId,
  calendarAccountNames = {},
  primaryAccountEmail,
}: {
  calendars: CalendarSource[];
  googleConnections: GoogleConnection[] | undefined;
  localCollapsedAccountIds: Set<string>;
  collapsedCalendarAccountIds: string[];
  calendarOrderByAccount?: Record<string, string[]>;
  settingsCalendarAccountId: string | null;
  calendarAccountNames?: Record<string, string>;
  /** Email of the signed-in account, used for the primary-account hint. */
  primaryAccountEmail?: string | null | undefined;
}) {
  // A provider names the primary calendar after the account, so the seeded QA
  // fixture filter must never drop the signed-in account's own primary calendar.
  const displayedCalendars = calendars.filter(
    (calendar) =>
      calendar.referenceFixture === true ||
      calendar.primary === true ||
      !isQaFixtureCalendarName(calendar.name),
  );
  const visibleCalendars = displayedCalendars.filter(
    (calendar) => calendar.visible,
  ).length;
  const calendarGroups = groupCalendarsByAccount(displayedCalendars).map(
    (group) => {
      const customLabel = calendarAccountNames[group.key];
      const localGroupLabel: CalendarSidebarGroup["localGroupLabel"] =
        group.key === "local" && group.accountLabel === null
          ? customLabel == null
            ? "default"
            : "renamed"
          : undefined;
      return {
        ...group,
        localGroupLabel,
        defaultLabel: group.label,
        label: customLabel ?? group.label,
      };
    },
  );
  const persistableCalendarAccountIds = new Set(
    calendarGroups
      .filter((group) =>
        group.calendars.some(
          (calendar) =>
            calendar.provider === "google_calendar" &&
            calendar.connectionStatus === "connected" &&
            googleConnections?.some(
              (connection) =>
                connection.id === calendar.connectionId &&
                connection.status === "connected" &&
                connection.grantedToApp,
            ),
        ),
      )
      .map((group) => group.key),
  );
  const collapsedSidebarGroupIds = new Set([
    ...[...localCollapsedAccountIds].filter(
      (id) => !persistableCalendarAccountIds.has(id),
    ),
    ...collapsedCalendarAccountIds.filter((id) =>
      persistableCalendarAccountIds.has(id),
    ),
  ]);
  const sidebarCalendarGroups: CalendarSidebarGroup[] = calendarGroups.map(
    (group) => ({
      id: group.key,
      label: group.label,
      defaultLabel: group.defaultLabel,
      ...(group.localGroupLabel
        ? { localGroupLabel: group.localGroupLabel }
        : {}),
      canShowTeammateCalendar: group.calendars.some(
        (calendar) =>
          calendar.provider === "google_calendar" &&
          googleConnections?.some(
            (connection) =>
              connection.id === calendar.connectionId &&
              connection.canReadOrganizationEvents === true,
          ),
      ),
      needsAttention: group.calendars.some(
        (calendar) =>
          calendar.connectionStatus === "needs_reauth" ||
          calendar.connectionStatus === "needs_grant",
      ),
      calendars: orderSidebarCalendars(
        group.calendars
          .filter(
            (calendar) =>
              calendar.hidden !== true && calendar.removedFromList !== true,
          )
          .map((calendar) => ({
            ...calendar,
            canChangeColor: true,
            writeCapable: calendarCanWrite(calendar),
          })),
        calendarOrderByAccount[group.key] ?? [],
        group.provider === "google_calendar",
      ),
    }),
  );
  const primaryEmail = primaryAccountEmail?.toLowerCase() ?? null;
  const settingsCalendarAccounts = calendarGroups.map(
    ({
      key,
      label,
      accountLabel,
      localGroupLabel,
      calendars: groupCalendars,
    }) => {
      const connectionIds = new Set(
        groupCalendars
          .map((calendar) => calendar.connectionId)
          .filter((id): id is string => Boolean(id)),
      );
      const groupConnections = (googleConnections ?? []).filter((connection) =>
        connectionIds.has(connection.id),
      );
      const needsReconnect =
        groupCalendars.some(
          (calendar) =>
            calendar.connectionStatus === "needs_reauth" ||
            calendar.connectionStatus === "error",
        ) ||
        groupConnections.some(
          (connection) =>
            connection.status === "needs_reauth" ||
            connection.status === "error",
        );
      const needsGrant =
        !needsReconnect &&
        (groupCalendars.some(
          (calendar) => calendar.connectionStatus === "needs_grant",
        ) ||
          groupConnections.some(
            (connection) =>
              connection.status === "connected" && !connection.grantedToApp,
          ));
      const accessRecovery: "reconnect" | "grant" | undefined = needsReconnect
        ? "reconnect"
        : needsGrant
          ? "grant"
          : undefined;
      return {
        id: key,
        label,
        ...(localGroupLabel === "default"
          ? { hasDefaultLocalLabel: true }
          : {}),
        primary: Boolean(
          primaryEmail &&
          accountLabel &&
          accountLabel.toLowerCase() === primaryEmail,
        ),
        ...(accessRecovery ? { accessRecovery } : {}),
      };
    },
  );
  const settingsCalendarGroup = calendarGroups.find(
    ({ key }) => key === settingsCalendarAccountId,
  );
  const settingsCalendarAccount = settingsCalendarGroup
    ? {
        id: settingsCalendarGroup.key,
        label: settingsCalendarGroup.label,
        providerLabel: settingsCalendarGroup.label,
        providerType: settingsCalendarGroup.provider,
        providerEmail: settingsCalendarGroup.accountLabel,
        calendars: settingsCalendarGroup.calendars.map((calendar) => ({
          id: calendar.id,
          name: calendar.name,
          visible: calendar.visible,
          writeCapable:
            calendar.visibilityGroup !== "participant" &&
            calendarCanWrite(calendar),
          color: `var(--calendar-${calendar.color})`,
          // The settings page lists a removed calendar so it can come back, and
          // needs to know its switch reads as off rather than shown.
          ...(calendar.removedFromList ? { removedFromList: true } : {}),
        })),
      }
    : null;
  return {
    visibleCalendars,
    persistableCalendarAccountIds,
    collapsedSidebarGroupIds,
    sidebarCalendarGroups,
    settingsCalendarAccounts,
    settingsCalendarAccount,
  };
}

function calendarCanWrite(calendar: CalendarSource): boolean {
  return calendar.provider === "google_calendar"
    ? (calendar.accessRole === "owner" || calendar.accessRole === "writer") &&
        calendar.readOnly !== true
    : calendar.readOnly !== true;
}

function orderSidebarCalendars<
  T extends CalendarSource & { writeCapable: boolean },
>(calendars: T[], orderedIds: string[], isProviderAccount: boolean): T[] {
  if (orderedIds.length === 0 && isProviderAccount) {
    return calendars.sort(
      (left, right) =>
        Number(right.writeCapable) - Number(left.writeCapable) ||
        Number(right.primary === true) - Number(left.primary === true) ||
        left.name.localeCompare(right.name),
    );
  }

  const order = new Map(orderedIds.map((id, index) => [id, index]));
  return calendars.sort(
    (left, right) =>
      (order.get(left.id) ?? Number.MAX_SAFE_INTEGER) -
      (order.get(right.id) ?? Number.MAX_SAFE_INTEGER),
  );
}

function groupCalendarsByAccount(calendars: CalendarSource[]) {
  const groups = new Map<
    string,
    { label: string; calendars: CalendarSource[] }
  >();
  for (const calendar of calendars) {
    const source = calendar as CalendarSource & {
      provider?: string;
      accountLabel?: string | null;
      connectionId?: string;
    };
    const label =
      source.provider === "google_calendar"
        ? (source.accountLabel ?? "Google Calendar")
        : (source.accountLabel ?? "My calendars");
    const key =
      source.provider === "google_calendar"
        ? `provider:${source.connectionId ?? label}`
        : "local";
    const group = groups.get(key) ?? { label, calendars: [] };
    group.calendars.push(calendar);
    groups.set(key, group);
  }
  return Array.from(groups, ([key, group]) => ({
    key,
    label: group.label,
    provider: group.calendars[0]?.provider ?? "local",
    accountLabel: group.calendars[0]?.accountLabel ?? null,
    calendars: group.calendars,
  }));
}
