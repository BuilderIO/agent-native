import { useCallback, useEffect } from "react";

import {
  isInsideKeyOverlay,
  registerKeyHandler,
  type KeyDispatchInfo,
} from "../../lib/key-dispatcher";
import {
  createCalendarWeekRepeater,
  getCalendarWeekNudgeBase,
  matchCalendarWeekNudge,
  releaseCalendarWeekRepeaters,
  type CalendarWeekRepeater,
} from "./calendar-week-navigation";
import { focusMailSettingsPanel } from "./mail-settings-focus";
import {
  FOCUS_MEET_WITH_EVENT,
  isMailEditableTarget,
} from "./mail-workflow-keyboard";
import { localDateKey } from "./mail-workspace-utils";
import type { MailPanel } from "./types";

export function isCalendarCycleShortcut(
  event: KeyboardEvent,
  platform = typeof navigator === "undefined" ? "" : navigator.platform,
  regionalEnabled = true,
) {
  if (
    event.defaultPrevented ||
    event.repeat ||
    isMailEditableTarget(event.target)
  )
    return false;
  const target =
    typeof Element !== "undefined" && event.target instanceof Element
      ? event.target
      : null;
  if (target?.closest('[role="dialog"], [role="menu"]')) return false;
  if (event.key !== "0" && event.code !== "Digit0") return false;

  const hasNoModifiers =
    !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey;
  if (hasNoModifiers) return regionalEnabled;
  const mac = /Mac|iPhone|iPad/.test(platform);
  return mac
    ? event.metaKey && event.shiftKey && !event.ctrlKey && !event.altKey
    : event.altKey && !event.metaKey && !event.ctrlKey && !event.shiftKey;
}

export function isCalendarWeekShortcut(
  event: KeyboardEvent,
  regionalEnabled: boolean,
) {
  if (
    event.defaultPrevented ||
    event.repeat ||
    isMailEditableTarget(event.target) ||
    !regionalEnabled
  )
    return false;
  const target =
    typeof Element !== "undefined" && event.target instanceof Element
      ? event.target
      : null;
  if (target?.closest('[role="dialog"], [role="menu"]')) return false;
  return (
    (event.key === "2" || event.code === "Digit2") &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.shiftKey
  );
}

export function getCurrentDayWeekParams(today: string) {
  return {
    destination: "calendar",
    panel: null,
    panelReturn: null,
    date: today,
    view: "week",
  };
}

export function getCloseCalendarParams() {
  return { destination: "mail", panel: null, panelReturn: null };
}

export function getCalendarCycleParams({
  activePanel,
  returnPanel,
  destination,
  calendarDate,
  calendarView,
}: {
  activePanel: MailPanel;
  returnPanel: MailPanel;
  destination: "mail" | "calendar";
  calendarDate: string;
  calendarView: "day" | "week";
}) {
  const basePanel = activePanel === "settings" ? returnPanel : activePanel;
  if (destination === "calendar" && calendarView === "week") {
    return { destination: "mail", panel: null, panelReturn: null };
  }
  if (basePanel === "calendar") {
    return {
      destination: "calendar",
      panel: "calendar",
      view: "week",
      panelReturn: null,
    };
  }
  return {
    destination: "mail",
    panel: "calendar",
    date: calendarDate,
    view: "day",
    panelReturn: null,
  };
}

let pendingCalendarCycle: KeyboardEvent | null = null;
let earlyCalendarCaptureInstalled = false;

function earlyCalendarCycleHandler(event: KeyboardEvent) {
  if (pendingCalendarCycle || isInsideKeyOverlay(event.target)) return;
  if (
    isCalendarWeekShortcut(event, true) ||
    isCalendarCycleShortcut(event, undefined, true)
  ) {
    pendingCalendarCycle = event;
  }
}

export function installEarlyCalendarCycleCapture(): void {
  if (earlyCalendarCaptureInstalled || typeof document === "undefined") return;
  earlyCalendarCaptureInstalled = true;
  document.addEventListener("keydown", earlyCalendarCycleHandler, true);
}

function stopEarlyCalendarCycleCapture(): void {
  if (!earlyCalendarCaptureInstalled || typeof document === "undefined") return;
  earlyCalendarCaptureInstalled = false;
  document.removeEventListener("keydown", earlyCalendarCycleHandler, true);
}

function consumePendingCalendarCycle(): KeyboardEvent | null {
  const event = pendingCalendarCycle;
  pendingCalendarCycle = null;
  return event;
}

function isWeekNavigationScope(event: KeyboardEvent) {
  if (
    event.defaultPrevented ||
    event.isComposing ||
    event.keyCode === 229 ||
    isMailEditableTarget(event.target)
  )
    return false;
  const target = event.target instanceof Element ? event.target : null;
  return Boolean(
    target &&
    !target.closest(
      '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]',
    ) &&
    !document.querySelector(
      '[role="dialog"][data-state="open"]:not([hidden]), [role="alertdialog"][data-state="open"]:not([hidden]), [role="menu"][data-state="open"]:not([hidden]), [role="listbox"][data-state="open"]:not([hidden]), [aria-modal="true"]:not([data-state="closed"]):not([hidden])',
    ) &&
    (target === document.body ||
      target.closest('[data-calendar-navigation-scope="week"]')),
  );
}

export function useWorkspacePanelNavigation({
  activePanel,
  returnPanel,
  destination,
  calendarDate,
  calendarView,
  updateParams,
  blocked = false,
}: {
  activePanel: MailPanel;
  returnPanel: MailPanel;
  destination: "mail" | "calendar";
  calendarDate: string;
  calendarView: "day" | "week";
  blocked?: boolean;
  updateParams: (
    updates: Record<string, string | null>,
    replace?: boolean,
    searchQuery?: string,
    flushSync?: boolean,
  ) => void;
}) {
  const setPanel = useCallback(
    (panel: MailPanel) => {
      updateParams({ panel, panelReturn: null });
      if (panel === "settings") focusMailSettingsPanel();
    },
    [updateParams],
  );

  const toggleSettingsPanel = useCallback(() => {
    if (activePanel === "settings") {
      updateParams({ panel: returnPanel, panelReturn: null });
      return;
    }

    // A pushed entry, so system Back closes the panel instead of leaving Mail.
    updateParams(
      { panel: "settings", panelReturn: activePanel },
      false,
      undefined,
      true,
    );
    focusMailSettingsPanel();
  }, [activePanel, returnPanel, updateParams]);

  const setDestination = useCallback(
    (next: "mail" | "calendar") =>
      updateParams(
        next === "calendar"
          ? {
              destination: "calendar",
              date: localDateKey(new Date()),
              view: "week",
            }
          : { destination: next },
        false,
      ),
    [updateParams],
  );

  const navigateFromRail = useCallback(
    (next: "mail" | "calendar") => {
      // Switching destination from the rail leaves the settings panel.
      const closeSettings =
        activePanel === "settings"
          ? { panel: returnPanel, panelReturn: null }
          : {};
      if (next === "calendar") {
        if (activePanel === "settings") {
          updateParams(
            {
              ...closeSettings,
              destination: "calendar",
              date: localDateKey(new Date()),
              view: "week",
            },
            false,
          );
          return;
        }
        if (destination !== "calendar" || calendarView !== "week") {
          updateParams(
            {
              destination: "calendar",
              date: localDateKey(new Date()),
              view: "week",
            },
            false,
          );
        }
        return;
      }

      if (activePanel === "settings") {
        updateParams({ ...closeSettings, destination: "mail" }, false);
        return;
      }
      setDestination(next);
    },
    [
      activePanel,
      calendarView,
      destination,
      returnPanel,
      setDestination,
      updateParams,
    ],
  );

  const cycleFooterCalendar = useCallback(() => {
    updateParams(
      getCalendarCycleParams({
        activePanel,
        returnPanel,
        destination,
        calendarDate,
        calendarView,
      }),
    );
  }, [
    activePanel,
    calendarDate,
    calendarView,
    destination,
    returnPanel,
    updateParams,
  ]);

  const openCurrentDayWeek = useCallback(
    () => updateParams(getCurrentDayWeekParams(localDateKey(new Date()))),
    [updateParams],
  );

  useEffect(() => {
    if (blocked) return;
    const repeaters = new Map<string, CalendarWeekRepeater>();
    const regionalEnabled =
      destination === "mail" && activePanel !== "settings";
    stopEarlyCalendarCycleCapture();
    const bootCycle = consumePendingCalendarCycle();
    if (bootCycle) {
      if (isCalendarWeekShortcut(bootCycle, regionalEnabled)) {
        openCurrentDayWeek();
      } else if (
        isCalendarCycleShortcut(bootCycle, undefined, regionalEnabled)
      ) {
        cycleFooterCalendar();
      }
    }
    const handleKeyDown = (event: KeyboardEvent, info: KeyDispatchInfo) => {
      if (info.overlayOpen) return;
      const inWeekView = destination === "calendar" && calendarView === "week";
      if (
        inWeekView &&
        event.key === "Tab" &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        isWeekNavigationScope(event)
      ) {
        const target = event.target as Element;
        if (event.repeat) {
          event.preventDefault();
        } else if (!target.closest("[data-calendar-week-heading]")) {
          event.preventDefault();
        }
        return;
      }
      const nudge = inWeekView ? matchCalendarWeekNudge(event) : null;
      if (nudge && isWeekNavigationScope(event)) {
        const current = new Date(`${calendarDate}T12:00:00`);
        if (!Number.isNaN(current.getTime())) {
          let repeater = repeaters.get(nudge.binding);
          if (!repeater) {
            repeater = createCalendarWeekRepeater(() => {
              const next = new Date(`${calendarDate}T12:00:00`);
              next.setDate(next.getDate() + nudge.offset);
              updateParams({ date: localDateKey(next), view: "week" });
            });
            repeaters.set(nudge.binding, repeater);
          }
          event.preventDefault();
          repeater.press();
          return;
        }
      }
      if (
        inWeekView &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.shiftKey
      ) {
        const toMail =
          event.key === "0" || event.key === "1" || event.key === "Escape";
        const toToday = event.key === " " || event.key.toLowerCase() === "t";
        const toMeetWith = event.key.toLowerCase() === "m";
        const toCreateEvent = event.key.toLowerCase() === "b";
        if (
          (toMail || toToday || toMeetWith || toCreateEvent) &&
          isWeekNavigationScope(event)
        ) {
          if (event.repeat) {
            event.preventDefault();
            return;
          }
          if (toMail) {
            event.preventDefault();
            updateParams({
              destination: "mail",
              panel: null,
              panelReturn: null,
            });
          } else if (toMeetWith) {
            event.preventDefault();
            window.dispatchEvent(new Event(FOCUS_MEET_WITH_EVENT));
          } else if (toCreateEvent) {
            event.preventDefault();
            updateParams({ createEvent: "1" });
          } else {
            updateParams({ date: localDateKey(new Date()), view: "week" });
          }
          return;
        }
      }
      if (isCalendarWeekShortcut(event, regionalEnabled)) {
        event.preventDefault();
        openCurrentDayWeek();
        return;
      }
      if (
        destination === "mail" &&
        !event.defaultPrevented &&
        !event.isComposing &&
        event.keyCode !== 229 &&
        !isMailEditableTarget(event.target)
      ) {
        const target = event.target instanceof Element ? event.target : null;
        const primary = /Mac|iPod|iPhone|iPad/.test(navigator.platform)
          ? event.metaKey && event.shiftKey && !event.ctrlKey && !event.altKey
          : event.altKey && !event.metaKey && !event.ctrlKey && !event.shiftKey;
        const offset =
          event.key === "-" || event.key === "_" || event.code === "Minus"
            ? -1
            : event.key === "=" || event.key === "+" || event.code === "Equal"
              ? 1
              : 0;
        if (
          primary &&
          offset &&
          !target?.closest('[role="dialog"], [role="menu"]')
        ) {
          if (event.repeat) {
            event.preventDefault();
            return;
          }
          const day = new Date(`${calendarDate}T12:00:00`);
          if (Number.isNaN(day.getTime())) return;
          day.setDate(day.getDate() + offset);
          event.preventDefault();
          updateParams({
            destination: "mail",
            panel: "calendar",
            panelReturn: null,
            date: localDateKey(day),
            view: "day",
          });
          return;
        }
      }
      if (!isCalendarCycleShortcut(event, undefined, regionalEnabled)) return;
      event.preventDefault();
      cycleFooterCalendar();
    };
    const handleKeyUp = (event: KeyboardEvent) => {
      const base = getCalendarWeekNudgeBase(event);
      if (base) releaseCalendarWeekRepeaters(repeaters, base);
    };
    const unregisterKeyDown = registerKeyHandler(handleKeyDown, {
      editable: true,
    });
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      unregisterKeyDown();
      window.removeEventListener("keyup", handleKeyUp);
      repeaters.forEach((repeater) => repeater.dispose());
    };
  }, [
    activePanel,
    blocked,
    calendarDate,
    calendarView,
    cycleFooterCalendar,
    destination,
    openCurrentDayWeek,
    updateParams,
  ]);

  return {
    setPanel,
    toggleSettingsPanel,
    setDestination,
    navigateFromRail,
    cycleFooterCalendar,
  };
}
