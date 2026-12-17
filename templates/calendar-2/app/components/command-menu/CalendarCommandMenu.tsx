import {
  CommandMenu,
  useCommandMenuNestedDialog,
} from "@agent-native/toolkit/app/shared";
import { Kbd } from "@/components/ui/base-ui/kbd";
import type { CalendarDayCount } from "@shared/types";
import { useCallback, useRef, useState, type ReactNode } from "react";

import { useIsHouseSkin } from "@/components/house/kit";
import { calendarShortcutOptionKeyLabel } from "@/lib/calendar-keyboard-shortcuts";

import {
  isExactSearchMatch,
  matchesEntry,
  normalizeSearchText,
} from "./calendar-command-menu-search";
import { CalendarHouseCommandMenu } from "./CalendarHouseCommandMenu";
import { stopSelectionWrap } from "./stop-selection-wrap";

export type CalendarSchedulingLinkKind = "recurring" | "one-off";

export interface CalendarCommandMenuLabels {
  title: string;
  placeholder: string;
  empty: string;
  calendarGroup: string;
  navigationGroup: string;
  searchGroup: string;
  createEvent: string;
  meetWith: string;
  showTeammateCalendar: string;
  createRecurringLink: string;
  createOneOffLink: string;
  addDatabase: string;
  goToDate: string;
  goToToday: string;
  alignToday: string;
  goToNextPeriod: string;
  goToPreviousPeriod: string;
  dayCountCommand?: string;
  formatDayCountCommand?: (count: CalendarDayCount) => string;
  searchEvents: string;
  searchEventsForQuery: (query: string) => string;
  footerNavigate: string;
  footerSelect: string;
  footerClose: string;
}

export interface CalendarCommandMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  labels: CalendarCommandMenuLabels;
  additionalGroups?: CalendarCommandMenuGroup[];
  todayShortcut?: string[];
  alignTodayShortcut?: string[];
  onCreateEvent: () => void;
  onMeetWith: () => void;
  onShowTeammateCalendar?: () => void;
  onCreateSchedulingLink: (kind: CalendarSchedulingLinkKind) => void;
  onAddDatabase?: () => void;
  onGoToDate: () => void;
  onGoToToday: () => void;
  onAlignToday?: () => void;
  onGoToNextPeriod: () => void;
  onGoToPreviousPeriod: () => void;
  onChooseDayCount?: (count: CalendarDayCount) => void;
  onSearchEvents: (query: string) => void;
}

export interface CalendarCommandMenuEntry {
  label: string;
  searchTerms?: string[];
  shortcut?: string[];
  closeMenuOnSelect?: boolean;
  onSelect?: () => void;
}

export interface CalendarCommandMenuGroup {
  heading: string;
  entries: CalendarCommandMenuEntry[];
}

const DAY_COUNTS = Array.from(
  { length: 31 },
  (_, index) => (index + 1) as CalendarDayCount,
);

function getDayCountFromSearch(search: string): CalendarDayCount | null {
  const query = search.trim();
  if (!/^\d{1,2}$/.test(query)) return null;

  const count = Number(query);
  return DAY_COUNTS.includes(count as CalendarDayCount)
    ? (count as CalendarDayCount)
    : null;
}

function CommandShortcutHint({ keys }: { keys: string[] }) {
  const house = useIsHouseSkin();
  const Key = house ? Kbd : "kbd";
  return (
    <CommandMenu.Shortcut>
      {keys.map((key, index) => (
        <Key
          className={house ? undefined : "calendar-command-menu-key"}
          key={`${key}-${index}`}
        >
          {key}
        </Key>
      ))}
    </CommandMenu.Shortcut>
  );
}

function DayCountEscapeHandler({ onBack }: { onBack: () => void }) {
  useCommandMenuNestedDialog(onBack);
  return null;
}

export function CalendarCommandMenu({
  open,
  onOpenChange,
  labels,
  additionalGroups = [],
  todayShortcut = ["T"],
  alignTodayShortcut = [calendarShortcutOptionKeyLabel(), "T"],
  onCreateEvent,
  onMeetWith,
  onShowTeammateCalendar,
  onCreateSchedulingLink,
  onAddDatabase,
  onGoToDate,
  onGoToToday,
  onAlignToday,
  onGoToNextPeriod,
  onGoToPreviousPeriod,
  onChooseDayCount,
  onSearchEvents,
}: CalendarCommandMenuProps) {
  const [dayCountChoicesOpen, setDayCountChoicesOpen] = useState(false);
  const keepMenuOpenRef = useRef(false);
  const createEventLabel = `${labels.createEvent}…`;
  const goToDateLabel = `${labels.goToDate}…`;
  const hasDayCountPicker =
    onChooseDayCount !== undefined &&
    labels.dayCountCommand !== undefined &&
    labels.formatDayCountCommand !== undefined;

  const calendarEntries: CalendarCommandMenuEntry[] = [
    {
      label: createEventLabel,
      searchTerms: [labels.createEvent, "creation", "compose", "new"],
      shortcut: ["C"],
      onSelect: onCreateEvent,
    },
    {
      label: labels.meetWith,
      searchTerms: [
        "available",
        "availability",
        "teammate",
        "team mate",
        "quick",
        "meeting",
        "colleagues",
        "friends",
        "booking",
        "schedule",
        "scheduling",
        "overlay",
        "view",
      ],
      shortcut: ["F"],
      closeMenuOnSelect: false,
      onSelect: onMeetWith,
    },
    {
      label: labels.showTeammateCalendar,
      searchTerms: [
        "hide",
        "view",
        "check",
        "overlay",
        "add",
        "teammates",
        "team mates",
        "team mate",
        "colleagues",
        "person",
        "people",
        "friends",
        "schedule",
        "scheduling",
        "available",
        "availability",
        "booking",
      ],
      shortcut: ["P"],
      closeMenuOnSelect: false,
      ...(onShowTeammateCalendar ? { onSelect: onShowTeammateCalendar } : {}),
    },
    {
      label: labels.createRecurringLink,
      searchTerms: [
        "selecting",
        "selection",
        "suggesting",
        "suggestion",
        "holds",
        "booking",
        "slots",
        "marking",
        "schedule",
        "scheduling",
        "propose",
      ],
      onSelect: () => onCreateSchedulingLink("recurring"),
    },
    {
      label: labels.createOneOffLink,
      searchTerms: [
        "selecting",
        "selection",
        "suggesting",
        "suggestion",
        "holds",
        "booking",
        "slots",
        "marking",
        "schedule",
        "scheduling",
        "propose",
      ],
      shortcut: ["S"],
      onSelect: () => onCreateSchedulingLink("one-off"),
    },
    {
      label: labels.addDatabase,
      searchTerms: [
        "view",
        "check",
        "overlay",
        "add",
        "databases",
        "db",
        "calendars",
      ],
      shortcut: ["O"],
      closeMenuOnSelect: false,
      ...(onAddDatabase ? { onSelect: onAddDatabase } : {}),
    },
  ];

  const navigationEntries: CalendarCommandMenuEntry[] = [
    {
      label: goToDateLabel,
      searchTerms: ["date", "view", "jump", "show", "navigate", "navigation"],
      shortcut: ["."],
      onSelect: onGoToDate,
    },
    {
      label: labels.goToToday,
      searchTerms: [
        "goto",
        "reset",
        "back",
        "home",
        "navigate",
        "navigation",
        "now",
        "current",
        "jump",
      ],
      shortcut: todayShortcut,
      onSelect: onGoToToday,
    },
    {
      label: labels.alignToday,
      searchTerms: [
        "Left-align today in view",
        "reset",
        "back",
        "home",
        "navigate",
        "navigation",
        "now",
        "current",
        "adjusted",
        "jump",
      ],
      shortcut: alignTodayShortcut,
      ...(onAlignToday ? { onSelect: onAlignToday } : {}),
    },
    {
      label: labels.goToNextPeriod,
      searchTerms: ["goto", "view", "jump", "show", "navigate", "navigation"],
      shortcut: ["J"],
      onSelect: onGoToNextPeriod,
    },
    {
      label: labels.goToPreviousPeriod,
      searchTerms: ["goto", "view", "jump", "show", "navigate", "navigation"],
      shortcut: ["K"],
      onSelect: onGoToPreviousPeriod,
    },
    {
      label: labels.searchEvents,
      searchTerms: ["find"],
      shortcut: ["/"],
      onSelect: () => onSearchEvents(""),
    },
  ];

  const dayCountCommand: CalendarCommandMenuEntry[] = hasDayCountPicker
    ? [
        {
          label: labels.dayCountCommand as string,
          closeMenuOnSelect: false,
          onSelect: () => {
            keepMenuOpenRef.current = true;
            setDayCountChoicesOpen(true);
          },
        },
      ]
    : [];

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen && keepMenuOpenRef.current) {
        keepMenuOpenRef.current = false;
        return;
      }
      if (!nextOpen) setDayCountChoicesOpen(false);
      onOpenChange(nextOpen);
    },
    [onOpenChange],
  );

  const renderEntry = (
    entry: CalendarCommandMenuEntry,
    groupHeading: string,
  ) => {
    const unavailable = entry.onSelect === undefined;
    const keepOpen = unavailable || entry.closeMenuOnSelect === false;
    return (
      <CommandMenu.Item
        key={`${groupHeading}:${entry.label}`}
        value={`${groupHeading}:${entry.label}`}
        {...(entry.searchTerms ? { keywords: entry.searchTerms } : {})}
        disabled={unavailable}
        {...(keepOpen ? { deferSelect: false } : {})}
        onSelect={() => {
          if (keepOpen) keepMenuOpenRef.current = true;
          entry.onSelect?.();
        }}
      >
        <span>{entry.label}</span>
        {entry.shortcut ? <CommandShortcutHint keys={entry.shortcut} /> : null}
      </CommandMenu.Item>
    );
  };

  const searchItems = (search: string) => {
    const query = search.trim();
    const wrapNestedResults = (results: ReactNode) =>
      dayCountChoicesOpen ? (
        <>
          <DayCountEscapeHandler onBack={() => setDayCountChoicesOpen(false)} />
          {results}
        </>
      ) : (
        results
      );

    const directDayCount = getDayCountFromSearch(query);
    if (hasDayCountPicker && directDayCount !== null) {
      const count = directDayCount;
      return wrapNestedResults(
        <CommandMenu.Group heading={labels.navigationGroup}>
          <CommandMenu.Item
            onSelect={() => onChooseDayCount?.(count)}
            value={`display-days:${count}`}
          >
            {labels.formatDayCountCommand?.(count)}
          </CommandMenu.Item>
        </CommandMenu.Group>,
      );
    }

    const matches = (entries: CalendarCommandMenuEntry[]) =>
      entries.filter(
        (entry) => !query || matchesEntry(normalizeSearchText(query), entry),
      );

    const groups = dayCountChoicesOpen
      ? [
          {
            heading: labels.navigationGroup,
            entries: DAY_COUNTS.filter(
              (count) => !query || String(count).includes(query),
            ).map((count) => ({
              label: String(count),
              onSelect: () => onChooseDayCount?.(count),
            })),
          },
        ]
      : [
          {
            heading: labels.calendarGroup,
            entries: matches(calendarEntries),
          },
          {
            heading: labels.navigationGroup,
            entries: matches([...navigationEntries, ...dayCountCommand]),
          },
          ...additionalGroups.map((group) => ({
            heading: group.heading,
            entries: matches(group.entries),
          })),
        ];

    const normalizedQuery = normalizeSearchText(query);
    const isExactMatch = (entry: CalendarCommandMenuEntry) =>
      isExactSearchMatch(normalizedQuery, entry);
    const prioritizedGroups = query
      ? groups
          .map((group) => ({
            ...group,
            entries: [...group.entries].sort(
              (left, right) =>
                Number(isExactMatch(right)) - Number(isExactMatch(left)),
            ),
          }))
          .sort(
            (left, right) =>
              Number(right.entries.some(isExactMatch)) -
              Number(left.entries.some(isExactMatch)),
          )
      : groups;

    const renderedGroups = prioritizedGroups
      .filter((group) => group.entries.length > 0)
      .map((group) => (
        <CommandMenu.Group key={group.heading} heading={group.heading}>
          {group.entries.map((entry) => renderEntry(entry, group.heading))}
        </CommandMenu.Group>
      ));

    if (dayCountChoicesOpen || !query || renderedGroups.length > 0) {
      return wrapNestedResults(renderedGroups);
    }

    return wrapNestedResults(
      <CommandMenu.Group heading={labels.searchGroup}>
        <CommandMenu.Item
          onSelect={() => onSearchEvents(query)}
          value={`search:${query}`}
        >
          {labels.searchEventsForQuery(query)}
        </CommandMenu.Item>
      </CommandMenu.Group>,
    );
  };

  return (
    <CalendarHouseCommandMenu
      key={dayCountChoicesOpen ? "day-count-options" : "calendar-commands"}
      open={open}
      onOpenChange={handleOpenChange}
      onInputKeyDown={stopSelectionWrap}
      placeholder={labels.placeholder}
      inputLabel={labels.placeholder}
      emptyText={labels.empty}
      showAgentFallback={false}
      showAbout={false}
      renderResults={searchItems}
      renderResultsHasItems={(search) => {
        if (!dayCountChoicesOpen) return true;
        const query = search.trim();
        return (
          (hasDayCountPicker && getDayCountFromSearch(query) !== null) ||
          DAY_COUNTS.some((count) => !query || String(count).includes(query))
        );
      }}
    >
      {null}
    </CalendarHouseCommandMenu>
  );
}
