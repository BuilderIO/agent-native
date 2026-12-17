import { useT } from "@agent-native/core/client/i18n";
import { sonnerToast } from "@/components/ui/sonner";
import type { CalendarViewSettings } from "@shared/calendar-view-settings";
import type {
  CalendarColor,
  CalendarEvent,
  CalendarSource,
} from "@shared/types";
import type { ComponentProps, Dispatch, SetStateAction } from "react";

import { dateKeyAtTimeZone } from "@/components/calendar-grid-time-zone";
import { shiftMonth } from "@/components/CalendarMiniMonth";
import type { CalendarSidebarGroup } from "@/components/calendars/CalendarSidebarList";
import { CalendarStudioSidebar } from "@/components/calendars/CalendarStudioSidebar";
import { CalendarWorldClock } from "@/components/calendars/CalendarWorldClock";
import { CALENDAR_PEOPLE_SEARCH_EVENT } from "@/components/shortcuts/Calendar2CommandMenuProvider";
import {
  CalendarAgendaView,
  type CalendarAgendaViewProps,
} from "@/components/views/CalendarAgendaView";
import { parseDateKey, type CalendarViewMode } from "@/lib/calendar-dates";
import { isCalendarEventDeclinedByCurrentUser } from "@/lib/calendar-view-settings";

import { calendarColorLabel } from "./calendar-color-label";
import { calendarRowBlocking } from "./CalendarSidebarRowMenu";
import type { CalendarBlockRulesState } from "./use-calendar-block-rules";
import type { CalendarRowVisibility } from "./use-calendar-row-visibility";

type SidebarProps = ComponentProps<typeof CalendarStudioSidebar>;
type SidebarChrome = Omit<
  SidebarProps,
  | "miniMonthProps"
  | "worldClock"
  | "calendarListProps"
  | "showAvailabilities"
  | "onShowAvailabilitiesChange"
>;
interface CalendarStudioSidebarContainerProps extends SidebarChrome {
  blockRules: CalendarBlockRulesState;
  miniMonthDate: Date;
  selectedDate: Date;
  visibleDates: Date[];
  mode: CalendarViewMode;
  calendarViewSettings: CalendarViewSettings;
  navigateDate: (date: Date, alignToStart?: boolean) => Promise<void>;
  setMiniMonthDate: Dispatch<SetStateAction<Date>>;
  activeCalendarId: string;
  collapsedSidebarGroupIds: ReadonlySet<string>;
  expandedAgendaCalendarId: string | null;
  onCreateEventInCalendar: (calendarId: string) => void;
  sidebarCalendarGroups: CalendarSidebarGroup[];
  rowVisibility?: CalendarRowVisibility | undefined;
  persistableCalendarAccountIds: ReadonlySet<string>;
  setLocalCollapsedAccountIds: Dispatch<SetStateAction<Set<string>>>;
  updateCalendarViewSettings: (
    patch: Partial<CalendarViewSettings>,
    afterSave?: () => void,
  ) => void;
  changeCalendarColor: (
    calendar: CalendarSource,
    color: CalendarColor,
  ) => Promise<void>;
  toggleCalendar: SidebarProps["calendarListProps"]["onCalendarVisibilityChange"];
  removeCalendarFromList: NonNullable<
    SidebarProps["calendarListProps"]["onRemoveCalendarFromList"]
  >;
  setExpandedAgendaCalendarId: Dispatch<SetStateAction<string | null>>;
  upcomingMeetingEvents: CalendarAgendaViewProps["events"];
  upcomingLoading: boolean;
  upcomingError: boolean;
  primaryTimeZoneId: string;
  format24HourTime: boolean;
  selectedEventId?: string;
  eventPopoverId?: string;
  openEventPopover: (
    event: CalendarEvent,
    anchor: HTMLElement,
  ) => Promise<void>;
  openEventPopoverEditor: (
    event: CalendarEvent,
    anchor: HTMLElement,
  ) => Promise<void>;
  onManageCalendarAccount: (accountId: string) => void;
  teammates: NonNullable<SidebarProps["calendarListProps"]["teammates"]>;
  onHideTeammates: () => void;
  onTeammateVisibilityChange: SidebarProps["calendarListProps"]["onTeammateVisibilityChange"];
  onTeammateColorChange?: SidebarProps["calendarListProps"]["onTeammateColorChange"];
  onPinTeammateCalendar?: SidebarProps["calendarListProps"]["onPinTeammateCalendar"];
  onMeetWithTeammate?: SidebarProps["calendarListProps"]["onMeetWithTeammate"];
  onRemoveTeammate?: SidebarProps["calendarListProps"]["onRemoveTeammate"];
}

export function CalendarStudioSidebarContainer({
  miniMonthDate,
  selectedDate,
  visibleDates,
  mode,
  calendarViewSettings,
  navigateDate,
  setMiniMonthDate,
  activeCalendarId,
  collapsedSidebarGroupIds,
  expandedAgendaCalendarId,
  onCreateEventInCalendar,
  sidebarCalendarGroups,
  rowVisibility,
  persistableCalendarAccountIds,
  setLocalCollapsedAccountIds,
  updateCalendarViewSettings,
  changeCalendarColor,
  toggleCalendar,
  removeCalendarFromList,
  setExpandedAgendaCalendarId,
  upcomingMeetingEvents,
  upcomingLoading,
  upcomingError,
  primaryTimeZoneId,
  format24HourTime,
  selectedEventId,
  eventPopoverId,
  openEventPopover,
  openEventPopoverEditor,
  onManageCalendarAccount,
  teammates,
  onHideTeammates,
  onTeammateVisibilityChange,
  onTeammateColorChange,
  onPinTeammateCalendar,
  onMeetWithTeammate,
  onRemoveTeammate,
  blockRules,
  ...chrome
}: CalendarStudioSidebarContainerProps) {
  const t = useT();
  const blockingDestinationCalendars = sidebarCalendarGroups
    .flatMap((group) => group.calendars)
    .filter(
      (calendar) =>
        calendar.writeCapable &&
        calendar.visibilityGroup !== "participant" &&
        !calendar.temporary &&
        !calendar.pinned &&
        calendar.markerKind !== "feed",
    );
  return (
    <CalendarStudioSidebar
      {...chrome}
      worldClock={
        calendarViewSettings.showWorldClock &&
        calendarViewSettings.worldClockTimeZones.length ? (
          <CalendarWorldClock
            zones={calendarViewSettings.worldClockTimeZones}
            format24HourTime={format24HourTime}
          />
        ) : undefined
      }
      showAvailabilities={calendarViewSettings.showAvailabilities}
      onShowAvailabilitiesChange={(showAvailabilities) =>
        updateCalendarViewSettings({ showAvailabilities })
      }
      miniMonthProps={{
        date: miniMonthDate,
        selectedDate,
        visibleDates,
        todayDateKey: dateKeyAtTimeZone(new Date(), primaryTimeZoneId),
        mode,
        weekStartsOn: calendarViewSettings.weekStartsOn,
        showWeekNumbers: calendarViewSettings.showWeekNumbers,
        onSelectDate: navigateDate,
        onToday: () =>
          setMiniMonthDate(
            parseDateKey(dateKeyAtTimeZone(new Date(), primaryTimeZoneId)) ??
              new Date(),
          ),
        onPrevious: () => setMiniMonthDate((date) => shiftMonth(date, -1)),
        onNext: () => setMiniMonthDate((date) => shiftMonth(date, 1)),
      }}
      calendarListProps={{
        activeCalendarId,
        collapsedGroupIds: collapsedSidebarGroupIds,
        expandedCalendarId: expandedAgendaCalendarId,
        onCreateEventInCalendar: (calendar) =>
          onCreateEventInCalendar(calendar.id),
        groups: sidebarCalendarGroups,
        rowVisibility,
        showGroupLabels: true,
        labels: {
          calendarOptions: (name) =>
            t("calendarStudio.calendarOptions", { calendar: name }),
          calendarVisibility: (name, willBeVisible) =>
            `${t(willBeVisible ? "calendarStudio.show" : "calendarStudio.hide")} ${name}`,
          color: t("calendarStudio.color"),
          colorFor: (color) => calendarColorLabel(t, color),
          showOnlyCalendar: t("calendarStudio.showOnlyThisCalendar"),
          showEveryCalendar: t("calendarStudio.showEveryCalendar"),
          restoreVisibility: t("calendarStudio.restoreCalendarVisibility"),
          defaultCalendar: t("calendarStudio.defaultCalendar"),
          defaultCalendarDescription: t(
            "calendarStudio.defaultCalendarDescription",
          ),
          makeDefaultCalendar: t("calendarStudio.makeDefaultCalendar"),
          googleCalendarSettings: t("calendarStudio.googleCalendarSettings"),
          eventBlocking: t("calendarStudio.eventBlockingOnCalendar"),
          removeCalendarFromList: t("calendarStudio.removeCalendarFromList"),
          accountOptions: (name) =>
            t("calendarStudio.accountOptions", { account: name }),
          renameAccount: t("calendarStudio.renameAccount"),
          manageAccount: t("calendarStudio.manageAccount"),
          showTeammateCalendar: t(
            "calendarStudio.zeroStateShowTeammateCalendar",
          ),
          teammates: t("calendarStudio.teammatesHeading"),
          hideTeammates: t("calendarStudio.commandHideTeammateCalendars"),
          pinCalendar: t("calendarStudio.pinCalendar"),
          teammateVisibility: (name, willBeVisible) =>
            `${t(willBeVisible ? "calendarStudio.show" : "calendarStudio.hide")} ${name}`,
          accountNeedsAttention: t("calendarStudio.accountNeedsAttention"),
        },
        onGroupCollapseChange: (groupId, collapsed) => {
          if (!persistableCalendarAccountIds.has(groupId)) {
            setLocalCollapsedAccountIds((current) => {
              const next = new Set(current);
              if (collapsed) next.add(groupId);
              else next.delete(groupId);
              return next;
            });
            return;
          }
          const collapsedIds = new Set(
            calendarViewSettings.collapsedCalendarAccountIds,
          );
          if (collapsed) collapsedIds.add(groupId);
          else collapsedIds.delete(groupId);
          updateCalendarViewSettings({
            collapsedCalendarAccountIds: [...collapsedIds],
          });
        },
        onRenameGroup: (groupId, name) => {
          const names = { ...calendarViewSettings.calendarAccountNames };
          if (name === null) delete names[groupId];
          else names[groupId] = name;
          updateCalendarViewSettings({ calendarAccountNames: names });
        },
        onManageGroup: onManageCalendarAccount,
        onShowTeammateCalendar: () =>
          window.dispatchEvent(new Event(CALENDAR_PEOPLE_SEARCH_EVENT)),
        getCalendarBlocking: (calendar) =>
          calendarRowBlocking(
            calendar,
            blockingDestinationCalendars,
            blockRules,
          ),
        onMakeCalendarDefault: (calendar) =>
          updateCalendarViewSettings({ defaultCalendarId: calendar.id }, () =>
            sonnerToast(t("calendarStudio.defaultCalendarChanged"), {
              description: t("calendarStudio.defaultCalendarChangedMessage", {
                calendarTitle: calendar.name,
              }),
            }),
          ),
        onCalendarColorChange: (calendar, color) =>
          void changeCalendarColor(calendar, color),
        onCalendarVisibilityChange: (calendar, options) =>
          toggleCalendar(calendar, options),
        onRemoveCalendarFromList: removeCalendarFromList,
        onToggleCalendar: (calendar) =>
          setExpandedAgendaCalendarId((current) =>
            current === calendar.id ? null : calendar.id,
          ),
        renderExpandedContent: (calendar) => (
          <CalendarAgendaView
            events={upcomingMeetingEvents.filter(
              (event) =>
                event.calendarId === calendar.id &&
                (calendarViewSettings.showDeclinedEvents ||
                  !isCalendarEventDeclinedByCurrentUser(event)),
            )}
            loading={upcomingLoading}
            error={upcomingError ? t("calendarStudio.agendaLoadFailed") : null}
            timeZone={primaryTimeZoneId}
            format24HourTime={format24HourTime}
            {...((eventPopoverId ?? selectedEventId) !== undefined
              ? { selectedEventId: eventPopoverId ?? selectedEventId }
              : {})}
            {...(eventPopoverId !== undefined ? { eventPopoverId } : {})}
            onOpenEventPopover={(event, anchor) =>
              void openEventPopover(event, anchor)
            }
            onDoubleClickEvent={(event, anchor) =>
              void openEventPopoverEditor(event, anchor)
            }
          />
        ),
        teammates,
        onHideTeammates,
        onTeammateVisibilityChange,
        ...(onTeammateColorChange ? { onTeammateColorChange } : {}),
        ...(onPinTeammateCalendar ? { onPinTeammateCalendar } : {}),
        ...(onMeetWithTeammate ? { onMeetWithTeammate } : {}),
        ...(onRemoveTeammate ? { onRemoveTeammate } : {}),
      }}
    />
  );
}
