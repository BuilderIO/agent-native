import { isSettingsPathname } from "@agent-native/toolkit/app/settings/shell";
import {
  calendarWeekendSettingsPatch,
  type CalendarViewSettings,
} from "@shared/calendar-view-settings";
import type { CalendarEvent, CalendarSource } from "@shared/types";
import { useEffect, useLayoutEffect, useRef } from "react";
import type { DependencyList, Dispatch, SetStateAction } from "react";

import type { FocusEditorTarget } from "@/components/calendar-event-helpers";
import type { EventDeletionNotice } from "@/components/calendars/calendar-event-deletion-controller";
import {
  canWriteCalendarEvent,
  isEventCalendarWritable,
} from "@/components/calendars/calendar-event-permissions";
import { shortcutMeetingUrl } from "@/components/calendars/shortcut-meeting";
import type { EditTarget } from "@/components/CalendarStudio";
import {
  calendarTodayNavigation,
  calendarDayCountFromViewMode,
  calendarDayCountViewMode,
  type CalendarViewMode,
} from "@/lib/calendar-dates";
import { HOLD_DURATION_INPUT_CLASS } from "@/lib/calendar-hold-events";
import {
  calendarHourDensityShortcutAction,
  currentCalendarHourDensityBounds,
  nextCalendarHourDensityLevel,
} from "@/lib/calendar-hour-density";
import { resolveInitialCalendarDate } from "@/lib/calendar-initial-date";
import { getCalendarKeyboardCommand } from "@/lib/calendar-keyboard-shortcuts";

import {
  canCopyCalendarEvent,
  createCalendarClipboardController,
} from "./calendar-event-clipboard";
import {
  canEmailSelectedEvent,
  emailSelectedEvent,
} from "./calendar-event-email";

interface CalendarKeyboardController {
  activeTab: "current" | "agent";
  editTarget: EditTarget;
  eventPopover: { eventId: string; anchor: HTMLElement } | null;
  mode: CalendarViewMode;
  selectedDate: Date;
  selectedEventId: string | undefined;
  popoverEvent: CalendarEvent | undefined;
  calendars: CalendarSource[];
  commandOpen: boolean;
  shortcutsOpen: boolean;
  addCalendarAccountOpen: boolean;
  addWorkspaceOpen?: boolean;
  datePickerOpen: boolean;
  saveGuestsOpen: boolean;
  timeZoneChangePrompt: {
    previousTimeZoneId: string;
    currentTimeZoneId: string;
  } | null;
  toggleTheme: () => void;
  openSearch: () => void;
  /** Set while the search route is open; Escape with the field blurred clears the query, then leaves. */
  escapeSearch?: (() => void) | undefined;
  closeMobilePanel?: (() => void) | undefined;
  showTeammateCalendar: () => void;
  openAgent: (() => void) | undefined;
  openMeetWith: () => void;
  navigateEvent?: (direction: 1 | -1) => void;
  deleteSelectedEvents?: (
    events: CalendarEvent[],
    sendUpdates?: EventDeletionNotice,
  ) => void;
  /** Deletes selected availability hold chips, which are not provider events. */
  deleteSelectedHolds?: (holds: CalendarEvent[]) => void;
  rememberCopiedEvents?: (events: CalendarEvent[], text: string) => void;
  copySelectedEvents?: (events: CalendarEvent[], cut: boolean) => void;
  onClipboardError?: (error: unknown) => void;
  /** Explains a delete the selection cannot satisfy, instead of a silent no-op. */
  onDeleteRefused?: (eventCount: number) => void;
  /** Explains a response-status change the selection cannot satisfy. */
  onResponseStatusChangeRefused?: (eventCount: number) => void;
  duplicateEvents?: (events: CalendarEvent[]) => void;
  detailsRailVisible: boolean;
  toggleDetailsRail: () => void;
  navigateToSettings: () => void;
  closeSettingsRoute: () => void;
  openFeedback?: (() => void) | undefined;
  selectedEvent: CalendarEvent | undefined;
  selectedEvents: (CalendarEvent | undefined)[];
  upcomingEvent: CalendarEvent | undefined;
  calendarViewSettings: CalendarViewSettings;
  schedulingPanelVisible: boolean;
  closeSchedulingPanel: () => void;
  updateCalendarViewSettings: (patch: Partial<CalendarViewSettings>) => void;
  openShortcutHelp: () => void;
  closeEventPopoverRef: {
    current: (preserveSelection?: boolean) => Promise<boolean>;
  };
  openEventEditorRef: {
    current: (event: CalendarEvent, focus?: FocusEditorTarget) => Promise<void>;
  };
  openGridTimeZonePicker: (intent: "replace" | "travel" | "add") => void;
  returnFromTemporaryTimeZone?: (() => void) | undefined;
  hideTeammateCalendars?: (() => void) | undefined;
  onToggleParticipantOverlays?: ((event: CalendarEvent) => void) | undefined;
  navigateDate: (date: Date, alignToStart?: boolean) => Promise<void>;
  onViewChange?: (view: CalendarViewMode) => void;
  primaryTimeZoneId?: string;
  goPrevious: () => void;
  goNext: () => void;
  setAllDaySectionVisible: Dispatch<SetStateAction<boolean>>;
  editorBeforeCloseRef: {
    current: (reason?: "outside" | "switch" | "escape") => Promise<boolean>;
  };
  eventSelectionIntentRef?: { current: number };
  setEditTarget: Dispatch<SetStateAction<EditTarget>>;
  updateUrl: (patch: {
    view?: CalendarViewMode;
    eventId?: string | null;
  }) => void;
  setDatePickerOpen: Dispatch<SetStateAction<boolean>>;
  openDefaultCreateRef: { current: () => void };
  openSchedulingPanelRef: {
    current: (createLink?: boolean | "one_off" | "recurring") => Promise<void>;
  };
  goNextWeek: () => void;
  goPreviousWeek: () => void;
  respondToEvent: (
    event: CalendarEvent,
    status: "accepted" | "declined" | "tentative",
  ) => void;
  canRespondToCalendarEvent: (
    event: CalendarEvent,
    calendars: CalendarSource[],
  ) => boolean;
  canEditCalendarEvent: (
    event: CalendarEvent,
    calendars: CalendarSource[],
  ) => boolean;
  undoLastChange?: (() => boolean) | undefined;
  undoCommittedTitleEdit?: (() => boolean) | undefined;
}

export function useCalendarKeyboardController(
  getController: () => CalendarKeyboardController,
  dependencies: DependencyList,
) {
  const periodThrottle = useRef(
    new Map<
      string,
      { last: number; timer?: ReturnType<typeof setTimeout> | undefined }
    >(),
  );
  const keyDownRef = useRef<((event: KeyboardEvent) => void) | null>(null);
  const clipboardSequenceRef = useRef(0);
  const clipboardActiveRef = useRef(true);
  // The G prefix must survive ordinary effect reinstallation, so its timestamp
  // lives in a stable ref instead of the effect closure.
  const navigationSequenceStartedAtRef = useRef<number | null>(null);
  const reminderSequenceStartedAtRef = useRef<number | null>(null);
  const editorSequenceStartedAtRef = useRef<number | null>(null);
  useEffect(() => {
    clipboardActiveRef.current = true;
    return () => {
      clipboardActiveRef.current = false;
      clipboardSequenceRef.current += 1;
    };
  }, []);
  const controllerRef = useRef(getController);
  controllerRef.current = getController;
  useEffect(
    () => () => {
      for (const state of periodThrottle.current.values())
        if (state.timer) clearTimeout(state.timer);
    },
    [],
  );
  useEffect(() => {
    const onBackquote = (event: KeyboardEvent) => {
      const current = controllerRef.current();
      if (
        event.isComposing ||
        event.metaKey ||
        event.altKey ||
        event.ctrlKey ||
        event.shiftKey ||
        !(
          document.activeElement === document.body ||
          document.activeElement?.matches(
            ".calendar-grid-surface, .calendar-month-scroll",
          )
        ) ||
        event.code !== "Backquote" ||
        current.commandOpen ||
        current.shortcutsOpen ||
        current.addCalendarAccountOpen ||
        current.addWorkspaceOpen ||
        current.datePickerOpen ||
        current.saveGuestsOpen ||
        current.timeZoneChangePrompt !== null ||
        document.querySelector(
          '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]',
        )
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      current.updateCalendarViewSettings({
        sidebarVisible: !current.calendarViewSettings.sidebarVisible,
      });
    };
    document.addEventListener("keydown", onBackquote, true);
    return () => document.removeEventListener("keydown", onBackquote, true);
  }, []);
  useLayoutEffect(() => {
    const {
      activeTab,
      editTarget,
      eventPopover,
      mode,
      selectedDate,
      selectedEventId,
      popoverEvent,
      calendars,
      commandOpen,
      shortcutsOpen,
      addCalendarAccountOpen,
      addWorkspaceOpen,
      datePickerOpen,
      saveGuestsOpen,
      timeZoneChangePrompt,
      toggleTheme,
      openSearch,
      escapeSearch,
      closeMobilePanel,
      showTeammateCalendar,
      openMeetWith,
      openAgent,
      navigateEvent,
      deleteSelectedEvents,
      deleteSelectedHolds,
      rememberCopiedEvents,
      copySelectedEvents,
      onClipboardError,
      onDeleteRefused,
      onResponseStatusChangeRefused,
      duplicateEvents,
      detailsRailVisible,
      toggleDetailsRail,
      navigateToSettings,
      closeSettingsRoute,
      openFeedback,
      selectedEvent,
      selectedEvents,
      upcomingEvent,
      calendarViewSettings,
      schedulingPanelVisible,
      closeSchedulingPanel,
      updateCalendarViewSettings,
      openShortcutHelp,
      closeEventPopoverRef,
      openEventEditorRef,
      openGridTimeZonePicker,
      returnFromTemporaryTimeZone,
      hideTeammateCalendars,
      onToggleParticipantOverlays,
      navigateDate,
      onViewChange,
      primaryTimeZoneId,
      goPrevious,
      goNext,
      setAllDaySectionVisible,
      editorBeforeCloseRef,
      eventSelectionIntentRef,
      setEditTarget,
      updateUrl,
      setDatePickerOpen,
      openDefaultCreateRef,
      openSchedulingPanelRef,
      goNextWeek,
      goPreviousWeek,
      canEditCalendarEvent,
      canRespondToCalendarEvent,
      respondToEvent,
      undoLastChange,
      undoCommittedTitleEdit,
    } = getController();
    const changeView =
      onViewChange ?? ((view: CalendarViewMode) => updateUrl({ view }));
    const writeSelection = (copied: CalendarEvent[], cut: boolean) => {
      if (copySelectedEvents) {
        copySelectedEvents(copied, cut);
        return;
      }
      const writer = createCalendarClipboardController({
        sequence: clipboardSequenceRef,
        writeText: (text) => navigator.clipboard.writeText(text),
        remember: (items, text) => rememberCopiedEvents?.(items, text),
        stageCut: (items) => deleteSelectedEvents?.(items),
        reportError: (error) => onClipboardError?.(error),
        captureCurrent: () => () => {
          if (!clipboardActiveRef.current) return false;
          const current = controllerRef.current();
          return (
            current.rememberCopiedEvents === rememberCopiedEvents &&
            current.deleteSelectedEvents === deleteSelectedEvents &&
            current.editTarget === editTarget &&
            current.selectedEventId === selectedEventId &&
            current.selectedDate === selectedDate &&
            current.activeTab === activeTab &&
            current.selectedEvents === selectedEvents
          );
        },
        canCopy: canCopyCalendarEvent,
        canCut: (item) => canEditCalendarEvent(item, calendars),
      });
      void (cut ? writer.cut(copied) : writer.copy(copied));
    };
    const navigatePeriod = (key: string, action: () => void) => {
      const state = periodThrottle.current.get(key);
      const now = Date.now();
      if (!state || now - state.last >= 150) {
        if (state?.timer) clearTimeout(state.timer);
        periodThrottle.current.set(key, { last: now });
        action();
      } else if (!state.timer) {
        state.timer = setTimeout(
          () => {
            state.last = Date.now();
            state.timer = undefined;
            const current = controllerRef.current();
            if (current.addWorkspaceOpen) return;
            if (key === "n" || key === "b") {
              current.navigateEvent?.(key === "n" ? 1 : -1);
              return;
            }
            if (key.startsWith("Arrow")) {
              if (
                document.activeElement !== document.body ||
                ((key === "ArrowUp" || key === "ArrowDown") &&
                  current.mode !== "month") ||
                current.commandOpen ||
                current.shortcutsOpen ||
                current.addCalendarAccountOpen ||
                current.addWorkspaceOpen ||
                current.datePickerOpen ||
                current.saveGuestsOpen ||
                current.timeZoneChangePrompt ||
                document.querySelector(
                  '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]',
                )
              )
                return;
              (key === "ArrowRight" || key === "ArrowDown"
                ? current.goNext
                : current.goPrevious)();
              return;
            }
            const currentPeriod =
              current.mode === "day" ||
              current.mode === "month" ||
              calendarDayCountFromViewMode(current.mode) === 1;
            (key === "j"
              ? currentPeriod
                ? current.goNext
                : current.goNextWeek
              : currentPeriod
                ? current.goPrevious
                : current.goPreviousWeek)();
          },
          150 - (now - state.last),
        );
      }
    };
    let cancelDeferredFieldFocus: (() => void) | null = null;
    const clearDeferredFieldFocus = () => {
      cancelDeferredFieldFocus?.();
      cancelDeferredFieldFocus = null;
    };
    const focusDeferredField = (root: HTMLElement, selector: string) => {
      clearDeferredFieldFocus();
      const attempt = () => {
        const next = root.querySelector<HTMLElement>(selector);
        if (!next || !next.isConnected) return false;
        next.focus();
        return document.activeElement === next;
      };
      if (attempt()) return;
      if (typeof MutationObserver === "undefined") return;
      const observer = new MutationObserver(() => {
        if (attempt()) clearDeferredFieldFocus();
      });
      observer.observe(root, { childList: true, subtree: true });
      const timeout = window.setTimeout(clearDeferredFieldFocus, 5000);
      const onPointerDown = () => clearDeferredFieldFocus();
      window.addEventListener("pointerdown", onPointerDown, true);
      cancelDeferredFieldFocus = () => {
        observer.disconnect();
        window.clearTimeout(timeout);
        window.removeEventListener("pointerdown", onPointerDown, true);
      };
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      const undoChord =
        hasPlatformModifier(event) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === "z";
      const committedTitleUndoTarget =
        undoChord &&
        event.target instanceof HTMLInputElement &&
        event.target.classList.contains("calendar-event-editor-title") &&
        event.target.closest(
          "[data-calendar-event-editor], #calendar-event-popover",
        ) !== null;
      if (committedTitleUndoTarget && undoCommittedTitleEdit?.()) {
        event.preventDefault();
        return;
      }
      clearDeferredFieldFocus();
      if (
        !event.repeat &&
        event.shiftKey &&
        !event.altKey &&
        event.metaKey !== event.ctrlKey &&
        event.key.toLowerCase() === "l" &&
        !isEditableTarget(event.target)
      ) {
        event.preventDefault();
        toggleTheme();
        return;
      }
      if (isSettingsPathname(window.location.pathname)) {
        const openLayer = document.querySelector(
          '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"][data-state="open"], [role="listbox"][data-state="open"]',
        );
        if (event.key === "Escape" && !openLayer) {
          event.preventDefault();
          closeSettingsRoute();
        }
        return;
      }
      if (
        commandOpen ||
        shortcutsOpen ||
        addCalendarAccountOpen ||
        addWorkspaceOpen ||
        datePickerOpen ||
        saveGuestsOpen ||
        timeZoneChangePrompt !== null ||
        // The settings dialog stays mounted for a moment after the URL has left Settings, and
        // it still reads as open; a key pressed in that gap belongs to the grid.
        [
          ...document.querySelectorAll(
            undoChord
              ? '[role="dialog"][data-state="open"]:not(#calendar-event-popover), [role="alertdialog"][data-state="open"]'
              : '[role="dialog"][data-state="open"]:not(#calendar-event-popover[data-event-editor-open="true"]), [role="alertdialog"][data-state="open"]',
          ),
        ].some(
          (dialog) =>
            !dialog.matches(".calendar-settings-dialog") ||
            isSettingsPathname(window.location.pathname),
        )
      ) {
        reminderSequenceStartedAtRef.current = null;
        editorSequenceStartedAtRef.current = null;
        navigationSequenceStartedAtRef.current = null;
        return;
      }
      const target = event.target instanceof Element ? event.target : null;
      if (
        target?.closest("[data-radix-popper-content-wrapper]") &&
        !target.closest("#calendar-event-popover")
      ) {
        return;
      }
      const editor = document.querySelector<HTMLElement>(
        "[data-calendar-event-editor]",
      );
      const editorRail = editor?.closest<HTMLElement>(".calendar-right-rail");
      const editorIsActive =
        activeTab === "current" ||
        Boolean(editor?.closest("#calendar-event-popover"));
      if (
        editTarget &&
        editor &&
        editorIsActive &&
        !isEditableTarget(event.target) &&
        (!editorRail || getComputedStyle(editorRail).display !== "none")
      ) {
        const plain =
          !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey;
        let handedOnToReminderLayer = false;
        if (editorSequenceStartedAtRef.current !== null) {
          const fresh =
            event.timeStamp - editorSequenceStartedAtRef.current <= 1000;
          const armedAt = editorSequenceStartedAtRef.current;
          editorSequenceStartedAtRef.current = null;
          const selectors: Record<string, string> = {
            d: ".calendar-event-editor-date-trigger",
            s: ".calendar-event-editor-time-field--start input",
            q: ".calendar-event-editor-time-field--end input",
          };
          const key = event.key.toLowerCase();
          if (fresh && plain && !event.repeat && key === "p") {
            const guest = editor.querySelector<HTMLElement>(
              ".calendar-event-editor-guest-add input",
            );
            if (guest) {
              event.preventDefault();
              guest.focus();
            }
            return;
          }
          if (fresh && plain && !event.repeat && key === "a") {
            event.preventDefault();
            editor
              .querySelector<HTMLElement>("#calendar-event-all-day")
              ?.click();
            return;
          }
          if (fresh && plain && !event.repeat && key === "z") {
            if (editTarget.mode === "edit" && "holdGroup" in editTarget.event)
              return;
            event.preventDefault();
            const collapsed = editor.querySelector<HTMLButtonElement>(
              ".calendar-event-editor-timezone",
            );
            if (collapsed && !collapsed.disabled) collapsed.click();
            requestAnimationFrame(() => {
              const selector =
                editor.dataset.zoneShortcutTarget === "switch"
                  ? ".calendar-event-editor-timezone-expanded button"
                  : ".calendar-event-editor-timezone-input";
              editor.querySelector<HTMLElement>(selector)?.focus();
            });
            return;
          }
          if (fresh && plain && !event.repeat && key === "r") {
            event.preventDefault();
            editor
              .querySelector<HTMLElement>(
                ".calendar-event-editor-recurrence-row button, .calendar-event-editor-schedule-compact .calendar-event-editor-property-button",
              )
              ?.focus();
            return;
          }
          const fieldSelectors: Record<string, string> = {
            t: ".calendar-event-editor-title:not(:disabled)",
            j: ".calendar-event-editor-add-meeting:not(:disabled)",
            l: ".calendar-event-editor-location input:not(:disabled), .calendar-event-editor-location-display[tabindex]",
            w: '.calendar-event-editor-description [contenteditable="true"]',
            h: ".calendar-event-editor-reminders-input:not(:disabled)",
            k: ".calendar-event-editor-attachments-input input:not(:disabled)",
            c: ".calendar-event-editor-calendar button:not(:disabled)",
          };
          const fieldSelector = fieldSelectors[key];
          if (fresh && plain && !event.repeat && fieldSelector) {
            const field = editor.querySelector<HTMLElement>(fieldSelector);
            if (field) {
              event.preventDefault();
              if (key === "l" && !(field instanceof HTMLInputElement))
                field.dataset.selectOnEdit = "true";
              field.focus();
              if (
                (key === "t" || key === "l") &&
                field instanceof HTMLInputElement
              ) {
                field.select();
              }
            } else if (
              key === "w" &&
              editor.querySelector(".calendar-event-editor-description")
            ) {
              event.preventDefault();
              editor
                .querySelector<HTMLElement>(
                  '.calendar-description-preview[role="textbox"]',
                )
                ?.click();
              focusDeferredField(editor, fieldSelector);
            }
            return;
          }
          const selector = selectors[key];
          if (fresh && plain && !event.repeat && selector) {
            event.preventDefault();
            editor.querySelector<HTMLElement>(selector)?.focus();
            return;
          }
          if (fresh && plain && !event.repeat && "ynmef".includes(key)) {
            reminderSequenceStartedAtRef.current = armedAt;
            handedOnToReminderLayer = true;
          }
        }
        if (
          plain &&
          !event.repeat &&
          event.key === "Tab" &&
          (target === document.body ||
            target?.closest(".calendar-grid-surface"))
        ) {
          const title = editor.querySelector<HTMLElement>(
            ".calendar-event-editor-title:not(:disabled)",
          );
          if (title) {
            event.preventDefault();
            title.focus();
            return;
          }
        }
        if (
          plain &&
          !event.repeat &&
          !handedOnToReminderLayer &&
          event.key.toLowerCase() === "e"
        ) {
          editorSequenceStartedAtRef.current = event.timeStamp;
          event.preventDefault();
          return;
        }
      } else {
        editorSequenceStartedAtRef.current = null;
      }
      // The next/previous-event keys and the response chords share one hotkey layer, which holds
      // the next key once a sequence prefix (`e`) is armed. So `e n` answers (or explains) the
      // selection instead of moving it.
      const reminderChordArmed =
        reminderSequenceStartedAtRef.current !== null &&
        event.timeStamp - reminderSequenceStartedAtRef.current <= 1000;
      if (
        !reminderChordArmed &&
        navigateEvent &&
        !isEditableTarget(event.target) &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        (event.key.toLowerCase() === "n" ||
          (!event.shiftKey && event.key.toLowerCase() === "b"))
      ) {
        const forward = event.key.toLowerCase() === "n" && !event.shiftKey;
        navigatePeriod(forward ? "n" : "b", () =>
          controllerRef.current().navigateEvent?.(forward ? 1 : -1),
        );
        return;
      }
      if (
        !event.repeat &&
        !isEditableTarget(event.target) &&
        (/Mac|iPod|iPhone|iPad/.test(navigator.platform)
          ? event.metaKey && !event.ctrlKey
          : event.ctrlKey && !event.metaKey) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key === "\\"
      ) {
        updateCalendarViewSettings({
          sidebarVisible: !calendarViewSettings.sidebarVisible,
        });
        return;
      }
      if (
        !event.repeat &&
        !isEditableTarget(event.target) &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.shiftKey &&
        event.key === "\\"
      ) {
        event.preventDefault();
        toggleDetailsRail();
        return;
      }
      if (
        !event.repeat &&
        !isEditableTarget(event.target) &&
        hasPlatformModifier(event) &&
        !event.altKey &&
        event.shiftKey &&
        event.code === "Backslash"
      ) {
        event.preventDefault();
        const anyVisible =
          calendarViewSettings.sidebarVisible || detailsRailVisible;
        updateCalendarViewSettings({ sidebarVisible: !anyVisible });
        if (detailsRailVisible === anyVisible) toggleDetailsRail();
        return;
      }
      if (
        event.key !== "Escape" &&
        !undoChord &&
        (target?.closest("[data-calendar-event-editor]") ||
          target
            ?.closest(".calendar-right-rail")
            ?.querySelector("[data-calendar-event-editor]"))
      ) {
        reminderSequenceStartedAtRef.current = null;
        return;
      }
      if (event.key !== "Escape" && isEditableTarget(event.target)) {
        navigationSequenceStartedAtRef.current = null;
        reminderSequenceStartedAtRef.current = null;
        return;
      }
      if (
        target?.closest(
          '.calendar-right-rail[data-event-editor-open="true"]',
        ) &&
        (event.key === "Delete" || event.key === "Backspace")
      ) {
        event.preventDefault();
        return;
      }
      if (
        !event.repeat &&
        event.metaKey !== event.ctrlKey &&
        !event.altKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === "c" &&
        !schedulingPanelVisible &&
        selectedEvents &&
        selectedEvents.length > 0 &&
        selectedEvents.every(
          (selected) => selected && canCopyCalendarEvent(selected),
        )
      ) {
        event.preventDefault();
        writeSelection(selectedEvents as CalendarEvent[], false);
        return;
      }
      const shortcutEvent = popoverEvent ?? selectedEvent;
      const isPlainKey =
        !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey;
      const notifiesGuests =
        hasPlatformModifier(event) && !event.altKey
          ? event.shiftKey
            ? "externalOnly"
            : "all"
          : undefined;
      if (
        !event.repeat &&
        isPlainKey &&
        (event.key === "Delete" || event.key === "Backspace") &&
        deleteSelectedHolds &&
        selectedEvents.length > 0 &&
        selectedEvents.every((selected) => selected?.holdGroupId)
      ) {
        event.preventDefault();
        deleteSelectedHolds(selectedEvents as CalendarEvent[]);
        return;
      }
      if (
        !event.repeat &&
        (isPlainKey || notifiesGuests) &&
        (event.key === "Delete" || event.key === "Backspace") &&
        editTarget?.mode !== "create" &&
        deleteSelectedEvents &&
        selectedEvents.length > 0
      ) {
        const complete = (
          selectedEvents as (CalendarEvent | undefined)[]
        ).every(Boolean);
        const editable = (
          selectedEvents as (CalendarEvent | undefined)[]
        ).filter(
          (selected): selected is CalendarEvent =>
            Boolean(selected) &&
            (canEditCalendarEvent(selected as CalendarEvent, calendars) ||
              // An invited guest cannot edit the meeting but can remove it from their calendar.
              (canWriteCalendarEvent(selected as CalendarEvent, calendars) &&
                (selected as CalendarEvent).organizerSelf === false &&
                Boolean(
                  (selected as CalendarEvent).attendees?.some(
                    (attendee) => attendee.self,
                  ),
                ))),
        );
        if (complete && editable.length === selectedEvents.length) {
          event.preventDefault();
          deleteSelectedEvents(editable, notifiesGuests);
          return;
        }
        if (complete && onDeleteRefused) {
          event.preventDefault();
          onDeleteRefused(selectedEvents.length);
          return;
        }
      }
      const selectionShortcutReady =
        !event.repeat &&
        !schedulingPanelVisible &&
        hasPlatformModifier(event) &&
        !event.altKey &&
        !event.shiftKey &&
        selectedEvents?.length > 0;
      const editableSelection =
        selectionShortcutReady &&
        selectedEvents.every(
          (selected) => selected && canEditCalendarEvent(selected, calendars),
        );
      const duplicableSelection =
        selectionShortcutReady &&
        selectedEvents.every(
          (selected) =>
            selected &&
            !selected.holdGroupId &&
            canCopyCalendarEvent(selected) &&
            (calendars.length > 0
              ? isEventCalendarWritable(selected, calendars)
              : canEditCalendarEvent(selected, calendars)),
        );
      if (
        duplicableSelection &&
        event.key.toLowerCase() === "d" &&
        duplicateEvents
      ) {
        event.preventDefault();
        duplicateEvents(selectedEvents as CalendarEvent[]);
        return;
      }
      if (
        selectionShortcutReady &&
        event.key.toLowerCase() === "x" &&
        !eventPopover &&
        editTarget?.mode !== "create" &&
        (copySelectedEvents || (rememberCopiedEvents && deleteSelectedEvents))
      ) {
        if (editableSelection) {
          event.preventDefault();
          writeSelection(selectedEvents as CalendarEvent[], true);
          return;
        }
        if (
          (selectedEvents as (CalendarEvent | undefined)[]).every(Boolean) &&
          onDeleteRefused
        ) {
          event.preventDefault();
          onDeleteRefused(selectedEvents.length);
          return;
        }
      }
      if (reminderSequenceStartedAtRef.current !== null) {
        const sequenceIsFresh =
          event.timeStamp - reminderSequenceStartedAtRef.current <= 1000;
        reminderSequenceStartedAtRef.current = null;
        // With the event popover open the grid selection is empty; the popover's event is the target.
        const responseTargets: (CalendarEvent | undefined)[] =
          selectedEvents.length > 0
            ? (selectedEvents as (CalendarEvent | undefined)[])
            : shortcutEvent
              ? [shortcutEvent]
              : editTarget?.mode === "edit"
                ? [editTarget.event]
                : [];
        const chordTarget = responseTargets[0];
        const response = { y: "accepted", n: "declined", m: "tentative" }[
          event.key.toLowerCase()
        ] as "accepted" | "declined" | "tentative" | undefined;
        if (
          sequenceIsFresh &&
          isPlainKey &&
          response &&
          responseTargets.length > 0 &&
          responseTargets.every(
            (selected) =>
              selected && canRespondToCalendarEvent(selected, calendars),
          )
        ) {
          event.preventDefault();
          if (
            responseTargets.some(
              (selected) => selected?.responseStatus !== response,
            )
          ) {
            for (const selected of responseTargets) {
              if (selected) respondToEvent(selected, response);
            }
          }
          return;
        }
        const answerable = (
          responseTargets as (CalendarEvent | undefined)[]
        ).filter((selected): selected is CalendarEvent => Boolean(selected));
        if (
          sequenceIsFresh &&
          isPlainKey &&
          response &&
          answerable.length > 0 &&
          onResponseStatusChangeRefused
        ) {
          // The selection cannot take the answer: report why instead of ignoring the chord.
          event.preventDefault();
          onResponseStatusChangeRefused(answerable.length);
          return;
        }
        if (
          sequenceIsFresh &&
          isPlainKey &&
          event.key.toLowerCase() === "e" &&
          chordTarget &&
          canEmailSelectedEvent(responseTargets)
        ) {
          event.preventDefault();
          emailSelectedEvent(chordTarget);
          return;
        }
        if (
          sequenceIsFresh &&
          isPlainKey &&
          event.key.toLowerCase() === "f" &&
          onToggleParticipantOverlays &&
          chordTarget &&
          canEmailSelectedEvent(responseTargets)
        ) {
          // Catalog: "e f" overlays the selected event's participants' calendars, or removes them when all are shown.
          event.preventDefault();
          onToggleParticipantOverlays(chordTarget);
          return;
        }
        if (
          sequenceIsFresh &&
          isPlainKey &&
          event.key.toLowerCase() === "t" &&
          shortcutEvent &&
          canEditCalendarEvent(shortcutEvent, calendars)
        ) {
          // Catalog: "e t" focuses the title field in the event editor.
          event.preventDefault();
          void openEventEditorRef.current(shortcutEvent, "title");
          return;
        }
        if (
          sequenceIsFresh &&
          isPlainKey &&
          event.key.toLowerCase() === "k" &&
          shortcutEvent &&
          canEditCalendarEvent(shortcutEvent, calendars)
        ) {
          event.preventDefault();
          void openEventEditorRef.current(shortcutEvent, "links");
          return;
        }
        if (
          sequenceIsFresh &&
          isPlainKey &&
          event.key.toLowerCase() === "j" &&
          shortcutEvent &&
          canEditCalendarEvent(shortcutEvent, calendars)
        ) {
          // Catalog: "e j" focuses the conferencing field in the event editor.
          // The row was bound in the catalog but had no handler, so the chord
          // fell through to the swallow branch and did nothing (KEYS-16).
          event.preventDefault();
          void openEventEditorRef.current(shortcutEvent, "conferencing");
          return;
        }
        if (
          sequenceIsFresh &&
          isPlainKey &&
          event.key.toLowerCase() === "h" &&
          shortcutEvent &&
          shortcutEvent.provider === "google_calendar" &&
          canEditCalendarEvent(shortcutEvent, calendars)
        ) {
          event.preventDefault();
          void openEventEditorRef.current(shortcutEvent, "reminders");
          return;
        }
        const fallbackEditorTargets: Record<string, FocusEditorTarget> = {
          d: "date",
          s: "start",
          q: "end",
          a: "allDay",
          z: "timeZone",
          r: "recurrence",
          p: "attendee",
          l: "location",
          w: "description",
          c: "calendar",
        };
        const fallbackKey = event.key.toLowerCase();
        const fallbackTarget = fallbackEditorTargets[fallbackKey];
        if (
          sequenceIsFresh &&
          isPlainKey &&
          fallbackTarget &&
          shortcutEvent &&
          canEditCalendarEvent(shortcutEvent, calendars) &&
          !(fallbackKey === "z" && "holdGroup" in shortcutEvent)
        ) {
          event.preventDefault();
          void openEventEditorRef.current(shortcutEvent, fallbackTarget);
          return;
        }
        if (
          sequenceIsFresh &&
          isPlainKey &&
          event.key.toLowerCase() === "u" &&
          shortcutEvent?.holdGroupId
        ) {
          // Catalog: "e u" focuses the selected hold's meeting duration field in the rail.
          const field = document.querySelector<HTMLElement>(
            `.${HOLD_DURATION_INPUT_CLASS}`,
          );
          if (field) {
            event.preventDefault();
            field.focus();
            if (field instanceof HTMLInputElement) field.select();
            return;
          }
        }
        if (sequenceIsFresh && isPlainKey && event.key !== "Escape") {
          event.preventDefault();
          return;
        }
      }
      if (
        isPlainKey &&
        !event.repeat &&
        event.key.toLowerCase() === "e" &&
        (selectedEvents.length > 0 || Boolean(shortcutEvent))
      ) {
        reminderSequenceStartedAtRef.current = event.timeStamp;
        event.preventDefault();
        return;
      }
      if (
        isPlainKey &&
        !eventPopover &&
        (event.key.toLowerCase() === "j" || event.key.toLowerCase() === "k")
      ) {
        const key = event.key.toLowerCase();
        event.preventDefault();
        const currentPeriod =
          mode === "day" ||
          mode === "month" ||
          calendarDayCountFromViewMode(mode) === 1;
        navigatePeriod(
          key,
          key === "j"
            ? currentPeriod
              ? goNext
              : goNextWeek
            : currentPeriod
              ? goPrevious
              : goPreviousWeek,
        );
        return;
      }
      const keyboardCommand = getCalendarKeyboardCommand(
        {
          key: event.key,
          code: event.code,
          shiftKey: event.shiftKey,
          metaKey: event.metaKey,
          ctrlKey: event.ctrlKey,
          altKey: event.altKey,
          target: document.activeElement,
        },
        mode,
      );
      if (
        (keyboardCommand === "help" || keyboardCommand === "search") &&
        event.repeat
      )
        return;
      if (keyboardCommand === "help" || keyboardCommand === "search") {
        event.preventDefault();
        void closeEventPopoverRef.current().then((canClose) => {
          if (!canClose) return;
          if (keyboardCommand === "help") openShortcutHelp();
          else openSearch();
        });
        return;
      }
      if (
        !event.repeat &&
        (/Mac|iPod|iPhone|iPad/.test(navigator.platform)
          ? event.metaKey && !event.ctrlKey
          : event.ctrlKey && !event.metaKey) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === "j"
      ) {
        const meetingUrl = shortcutMeetingUrl(selectedEvent, upcomingEvent);
        if (meetingUrl) {
          event.preventDefault();
          window.open(meetingUrl, "_blank", "noopener,noreferrer");
        }
        return;
      }
      const editingChordPending =
        event.key.toLowerCase() === "e" ||
        navigationSequenceStartedAtRef.current !== null;
      const deletionShortcut =
        event.key === "Delete" || event.key === "Backspace";
      if (
        eventPopover &&
        event.key !== "Escape" &&
        !(deletionShortcut && !isEditableTarget(event.target)) &&
        !(undoChord && !isEditableTarget(event.target)) &&
        !(editingChordPending && !isEditableTarget(event.target))
      )
        return;
      if (isPlainKey && event.key.toLowerCase() === "z") {
        if (event.repeat) return;
        event.preventDefault();
        openGridTimeZonePicker("travel");
        return;
      }
      if (navigationSequenceStartedAtRef.current !== null) {
        const isShiftedTilde =
          event.key === "~" &&
          event.shiftKey &&
          !event.metaKey &&
          !event.ctrlKey &&
          !event.altKey;
        const isSequenceKey = isPlainKey || isShiftedTilde;
        const sequenceIsFresh =
          event.timeStamp - navigationSequenceStartedAtRef.current <= 1000;
        const schedulingSequenceIsFresh =
          event.timeStamp - navigationSequenceStartedAtRef.current <= 2000;
        navigationSequenceStartedAtRef.current = null;
        if (
          sequenceIsFresh &&
          isSequenceKey &&
          (event.key.toLowerCase() === "f" ||
            event.key === "~" ||
            event.key === "`")
        ) {
          // Without a host-provided destination the sequence stays inert, so
          // hosts that do not mount the feedback surface keep the old
          // behavior (and its regression guard).
          if (!openFeedback || event.repeat) return;
          event.preventDefault();
          openFeedback();
          return;
        }
        if (
          schedulingSequenceIsFresh &&
          isPlainKey &&
          !event.repeat &&
          event.key.toLowerCase() === "l"
        ) {
          if (!schedulingPanelVisible) void openSchedulingPanelRef.current();
          return;
        }
        if (sequenceIsFresh && isPlainKey && event.key.toLowerCase() === "s") {
          event.preventDefault();
          navigateToSettings();
          return;
        }
      }
      if (isPlainKey && !event.repeat && event.key.toLowerCase() === "g") {
        navigationSequenceStartedAtRef.current = event.timeStamp;
        return;
      }
      if (
        keyboardCommand === "today" ||
        keyboardCommand === "previous-period" ||
        keyboardCommand === "next-period"
      ) {
        event.preventDefault();
        if (keyboardCommand === "today") {
          if (event.repeat) return;
          const today = primaryTimeZoneId
            ? resolveInitialCalendarDate(undefined, primaryTimeZoneId)
            : new Date();
          const target = calendarTodayNavigation(
            calendarViewSettings.todayAction,
            today,
            event.altKey,
          );
          void navigateDate(target.date, target.alignDateToStart);
        } else {
          navigatePeriod(
            event.key,
            keyboardCommand === "previous-period" ? goPrevious : goNext,
          );
        }
        return;
      }
      const preferenceModifier = /Mac|iPod|iPhone|iPad/.test(navigator.platform)
        ? event.metaKey && !event.ctrlKey
        : event.ctrlKey && !event.metaKey;
      const densityAction = preferenceModifier
        ? calendarHourDensityShortcutAction(event)
        : null;
      if (
        densityAction &&
        mode !== "month" &&
        !isEditableTarget(event.target)
      ) {
        event.preventDefault();
        if (event.repeat && densityAction === "reset") return;
        const bounds = currentCalendarHourDensityBounds();
        if (!bounds) return;
        const level =
          controllerRef.current().calendarViewSettings.densityZoomLevel;
        const next = nextCalendarHourDensityLevel(level, densityAction, bounds);
        if (next !== level)
          updateCalendarViewSettings({ densityZoomLevel: next });
        return;
      }
      if (
        !event.repeat &&
        event.shiftKey &&
        preferenceModifier &&
        !event.altKey &&
        event.key.toLowerCase() === "e" &&
        !isEditableTarget(event.target)
      ) {
        event.preventDefault();
        updateCalendarViewSettings(
          calendarWeekendSettingsPatch(
            calendarViewSettings,
            !calendarViewSettings.showWeekends,
          ),
        );
        return;
      }
      if (
        !event.repeat &&
        event.shiftKey &&
        preferenceModifier &&
        !event.altKey &&
        event.key.toLowerCase() === "d" &&
        !isEditableTarget(event.target)
      ) {
        event.preventDefault();
        updateCalendarViewSettings({
          showDeclinedEvents: !calendarViewSettings.showDeclinedEvents,
        });
        return;
      }
      if (
        !event.repeat &&
        event.shiftKey &&
        preferenceModifier &&
        !event.altKey &&
        event.key.toLowerCase() === "a" &&
        !isEditableTarget(event.target)
      ) {
        event.preventDefault();
        setAllDaySectionVisible((visible) => !visible);
        return;
      }
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key === ","
      ) {
        event.preventDefault();
        navigateToSettings();
        return;
      }
      if (undoChord && !event.repeat) {
        if (!isEditableTarget(event.target) && undoLastChange?.()) {
          event.preventDefault();
          return;
        }
      }
      if (
        !event.repeat &&
        hasPlatformModifier(event) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === "n" &&
        !editTarget &&
        !schedulingPanelVisible &&
        !isEditableTarget(event.target)
      ) {
        event.preventDefault();
        openDefaultCreateRef.current();
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
        return;
      if (event.key === "Escape") {
        // A field that consumed the key already returned above (defaultPrevented). Leaving a field blurs it
        // without consuming, so that Escape closes the editor too; only a field with its own list open keeps it.
        if (
          (editTarget || eventPopover) &&
          target?.closest(
            "[data-calendar-event-editor], #calendar-event-popover",
          ) &&
          isEditableTarget(event.target) &&
          target.matches('[aria-expanded="true"]')
        ) {
          return;
        }
        if (eventPopover) {
          event.preventDefault();
          void closeEventPopoverRef.current();
        } else if (editTarget) {
          event.preventDefault();
          const intent = eventSelectionIntentRef
            ? ++eventSelectionIntentRef.current
            : 0;
          void editorBeforeCloseRef.current("escape").then((canClose) => {
            const superseded =
              eventSelectionIntentRef !== undefined &&
              eventSelectionIntentRef.current !== intent;
            if (canClose && !superseded) {
              setEditTarget(null);
              updateUrl({ eventId: null });
              closeMobilePanel?.();
            }
          });
        } else if (selectedEventId) {
          event.preventDefault();
          updateUrl({ eventId: null });
          closeMobilePanel?.();
        } else if (
          schedulingPanelVisible &&
          !document.querySelector('[role="menu"][data-state="open"]')
        ) {
          event.preventDefault();
          closeSchedulingPanel();
        } else if (
          escapeSearch &&
          (!isEditableTarget(event.target) ||
            (event.target instanceof Element &&
              event.target.matches('[role="searchbox"]'))) &&
          !document.querySelector(
            '[role="menu"][data-state="open"], [role="dialog"][data-state="open"]',
          )
        ) {
          event.preventDefault();
          escapeSearch();
        } else if (
          hideTeammateCalendars &&
          !isEditableTarget(event.target) &&
          !document.querySelector('[role="menu"][data-state="open"]')
        ) {
          event.preventDefault();
          hideTeammateCalendars();
        } else if (
          returnFromTemporaryTimeZone &&
          !isEditableTarget(event.target) &&
          !document.querySelector('[role="menu"][data-state="open"]')
        ) {
          event.preventDefault();
          returnFromTemporaryTimeZone();
        }
        return;
      }
      if (event.repeat) return;
      const dayCount = calendarDayCountFromViewMode(`days-${event.key}`);
      if (
        dayCount !== null &&
        ["2", "3", "4", "5", "6", "7", "8", "9"].includes(event.key)
      ) {
        event.preventDefault();
        changeView(calendarDayCountViewMode(dayCount));
        return;
      }
      if (event.key === "/") {
        event.preventDefault();
        openSearch();
      } else if (event.key.toLowerCase() === "p") {
        event.preventDefault();
        showTeammateCalendar();
      } else if (event.key.toLowerCase() === "f") {
        event.preventDefault();
        openMeetWith();
      } else if (
        event.key === " " &&
        openAgent &&
        activeTab !== "agent" &&
        !isActivationTarget(event.target)
      ) {
        event.preventDefault();
        openAgent();
      } else if (event.key === ".") {
        event.preventDefault();
        setDatePickerOpen(true);
      } else if (event.key.toLowerCase() === "c") {
        event.preventDefault();
        openDefaultCreateRef.current();
      } else if (event.key.toLowerCase() === "d" || event.key === "1") {
        event.preventDefault();
        changeView("day");
      } else if (event.key.toLowerCase() === "w" || event.key === "0") {
        event.preventDefault();
        changeView("week");
      } else if (event.key.toLowerCase() === "m") {
        event.preventDefault();
        changeView("month");
      } else if (event.key.toLowerCase() === "s") {
        event.preventDefault();
        void openSchedulingPanelRef.current(true);
      }
    };
    keyDownRef.current = onKeyDown;
    return clearDeferredFieldFocus;
  }, dependencies);
  // The grid can receive keys as soon as it paints, including the first key of a chord.
  useLayoutEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => keyDownRef.current?.(event);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}

function hasPlatformModifier(event: KeyboardEvent): boolean {
  return /Mac|iPod|iPhone|iPad/.test(navigator.platform)
    ? event.metaKey && !event.ctrlKey
    : event.ctrlKey && !event.metaKey;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLInputElement && target.type === "checkbox")
    return target.closest('[role="dialog"]') !== null;
  return (
    target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
  );
}

function isActivationTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(
    target.closest(
      'button, a[href], summary, input[type="checkbox"], [role="button"], [role="menuitem"], [role="checkbox"], [role="switch"]',
    ),
  );
}
