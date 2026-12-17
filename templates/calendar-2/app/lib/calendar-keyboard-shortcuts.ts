import type { CalendarViewMode } from "@shared/types";

import { calendarDayCountFromViewMode } from "./calendar-dates";

export type CalendarKeyboardCommand =
  | "help"
  | "search"
  | "today"
  | "previous-period"
  | "next-period";

export interface CalendarShortcutKeyEvent {
  key: string;
  code?: string;
  shiftKey?: boolean;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  target?: EventTarget | null;
}

/**
 * Shortcut glyphs are resolved per platform: meta is `⌘` on a Mac, `Win` on Windows and `Ctrl`
 * anywhere else, and control is `⌃` / `Ctrl`. The display catalog stores one canonical form (the
 * Mac one, `⌘K`), so the platform glyph is chosen here rather than baked into the catalog.
 */
export function calendarShortcutModifierGlyph(
  platform = typeof navigator === "undefined" ? "" : (navigator.platform ?? ""),
  userAgent = typeof navigator === "undefined"
    ? ""
    : (navigator.userAgent ?? ""),
): string {
  if (/Mac|iPod|iPhone|iPad/.test(platform)) return "⌘";
  return /windows|win32|win64/i.test(userAgent) ? "Win" : "Ctrl";
}

export function calendarShortcutOptionKeyLabel(
  platform = typeof navigator === "undefined" ? "" : navigator.platform,
): string {
  return /Mac|iPod|iPhone|iPad/.test(platform) ? "option" : "Alt";
}

export function calendarShortcutMenuLabel(
  key: string,
  shift = false,
  platform = typeof navigator === "undefined" ? "" : (navigator.platform ?? ""),
  userAgent = typeof navigator === "undefined"
    ? ""
    : (navigator.userAgent ?? ""),
): string {
  const glyph = calendarShortcutModifierGlyph(platform, userAgent);
  const modifier = glyph === "⌘" ? "⌘" : "Ctrl";
  const shiftLabel = glyph === "⌘" ? "shift" : "Shift";
  const modifiers = shift
    ? glyph === "Win"
      ? [modifier, shiftLabel]
      : [shiftLabel, modifier]
    : [modifier];
  return [...modifiers, key].join(" ");
}

export function calendarPlatformShortcutText(
  value: string,
  platform = typeof navigator === "undefined" ? "" : (navigator.platform ?? ""),
  userAgent = typeof navigator === "undefined"
    ? ""
    : (navigator.userAgent ?? ""),
): string {
  if (calendarShortcutModifierGlyph(platform, userAgent) === "⌘") return value;
  if (!/[⇧⌥⌘]/.test(value)) return value;
  return value
    .replace(/⇧/g, "Shift")
    .replace(/⌥/g, "Alt")
    .replace(/⌘/g, "Ctrl")
    .replace(/(Shift|Alt|Ctrl)(?=[A-Za-z0-9])/g, "$1 ");
}

/**
 * Whether the platform's primary shortcut modifier is down. It is derived from the same resolver
 * that chooses the displayed glyph, so a shortcut advertised as `⌘K` is accepted by exactly the
 * modifier it shows. The grid's select-all called a helper that was never exported, so every
 * keydown threw before the shortcut could be decided.
 */
export function calendarPlatformModifierHeld(
  event: { metaKey?: boolean | undefined; ctrlKey?: boolean | undefined },
  platform = typeof navigator === "undefined" ? "" : (navigator.platform ?? ""),
  userAgent = typeof navigator === "undefined"
    ? ""
    : (navigator.userAgent ?? ""),
): boolean {
  return calendarShortcutModifierGlyph(platform, userAgent) === "⌘"
    ? event.metaKey === true && event.ctrlKey !== true
    : event.ctrlKey === true && event.metaKey !== true;
}

/** The Mac form the catalog stores; when it changes, this is the one the glyphs are resolved from. */
export const CALENDAR_MAC_MODIFIER_GLYPH = "⌘";

/**
 * The key caps a shortcut tooltip shows, with the modifier resolved for this platform. The catalog
 * stores `⌘K`, so a Mac shows exactly that and Windows or Linux show `Win K` / `Ctrl K`.
 */
export function calendarShortcutKeyCaps(
  value: string,
  platform?: string,
  userAgent?: string,
): string[] {
  const glyph = calendarShortcutModifierGlyph(platform, userAgent);
  return value
    .split(/\+|(?=[A-Z0-9⇧⌥⌘])|(?<=[A-Z0-9⇧⌥⌘])(?=[A-Z0-9⇧⌥⌘])/)
    .filter(Boolean)
    .map((cap) => {
      if (cap === CALENDAR_MAC_MODIFIER_GLYPH) return glyph;
      if (glyph === CALENDAR_MAC_MODIFIER_GLYPH) return cap;
      return cap === "⇧" ? "Shift" : cap === "⌥" ? "Alt" : cap;
    });
}

const CALENDAR_GRID_FOCUS_CLASSES = [
  "calendar-grid-surface",
  "calendar-grid-scroll",
  "calendar-month-scroll",
];

function calendarPageFocusHolds(
  target: EventTarget | null | undefined,
): boolean {
  if (target === null || typeof target !== "object" || !("tagName" in target))
    return false;
  if ((target as { tagName?: string }).tagName === "BODY") return true;
  if (!("classList" in target)) return false;
  const classList = (target as { classList?: DOMTokenList | null }).classList;
  return CALENDAR_GRID_FOCUS_CLASSES.some(
    (name) => classList?.contains(name) === true,
  );
}

export function getCalendarKeyboardCommand(
  event: CalendarShortcutKeyEvent,
  mode: CalendarViewMode = "week",
): CalendarKeyboardCommand | null {
  if (typeof event.key !== "string") return null;
  if (event.metaKey || event.ctrlKey) {
    return calendarPlatformModifierHeld(event) &&
      !event.altKey &&
      !event.shiftKey &&
      event.key.toLowerCase() === "f"
      ? "search"
      : null;
  }
  if (
    !event.shiftKey &&
    (event.key.toLowerCase() === "t" || (event.altKey && event.code === "KeyT"))
  ) {
    return "today";
  }
  if (event.altKey) return null;
  if (event.key === "?" || (event.key === "/" && event.shiftKey)) return "help";
  if (event.shiftKey) return null;
  if (event.key === "/") return "search";
  const jKUsesCurrentPeriod =
    mode === "month" ||
    mode === "day" ||
    calendarDayCountFromViewMode(mode) === 1;
  if (jKUsesCurrentPeriod && event.key.toLowerCase() === "j") {
    return "next-period";
  }
  if (jKUsesCurrentPeriod && event.key.toLowerCase() === "k") {
    return "previous-period";
  }
  const hasPageFocus = calendarPageFocusHolds(event.target);
  if (hasPageFocus) {
    if (
      event.key === "ArrowLeft" ||
      (mode === "month" && event.key === "ArrowUp")
    ) {
      return "previous-period";
    }
    if (
      event.key === "ArrowRight" ||
      (mode === "month" && event.key === "ArrowDown")
    ) {
      return "next-period";
    }
  }
  return null;
}
