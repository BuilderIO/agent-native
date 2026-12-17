import type { CalendarMapProvider } from "@shared/calendar-view-settings";

import { hasEmbeddedUrlCredentials } from "../../../shared/conference-links.js";

export type CalendarVisibilityOverrides = Record<string, boolean>;

export type CalendarShortcutPlatform = "macos" | "windows";
export type CalendarGlobalShortcutAction =
  | "toggle-menu-bar-calendar"
  | "join-upcoming-meeting";
export type CalendarReservedShortcutAction =
  | "open-command-list"
  | "save-or-confirm"
  | "delete"
  | "delete-with-shift"
  | "cut"
  | "copy"
  | "paste"
  | "duplicate"
  | "copy-snippet"
  | "copy-scheduling-link"
  | "restore-hour-size"
  | "zoom-hours-in"
  | "zoom-hours-out";
export type CalendarReservedShortcutReference = {
  action: CalendarReservedShortcutAction;
  chord: string;
};
export type WorkspaceSettingValue<T> = { workspaceId: string; value: T };

export function getDisconnectedSelectedProviderId(
  selectedProviderId: string | null,
  providerId: string,
  action: "connect" | "disconnect",
): string | null {
  return action === "disconnect" && selectedProviderId === providerId
    ? providerId
    : null;
}

export async function saveWorkspaceSettingOptimistically<T>({
  workspaceId,
  previousValue,
  nextValue,
  onValueChange,
  onSave,
}: {
  workspaceId: string;
  previousValue: T;
  nextValue: T;
  onValueChange: (value: WorkspaceSettingValue<T>) => void;
  onSave: (workspaceId: string, value: T) => Promise<void> | void;
}): Promise<void> {
  onValueChange({ workspaceId, value: nextValue });
  try {
    await onSave(workspaceId, nextValue);
  } catch (error) {
    onValueChange({ workspaceId, value: previousValue });
    throw error;
  }
}

export type CalendarGlobalShortcuts = Record<
  CalendarGlobalShortcutAction,
  string | null
>;
export type CalendarGlobalShortcutsByPlatform = Partial<
  Record<CalendarShortcutPlatform, Partial<CalendarGlobalShortcuts>>
>;
export type CalendarShortcutKeyInput = {
  key: string;
  code?: string | undefined;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
};
export type CalendarStartupSettings = {
  openCalendarAtStartup: boolean;
  startMenuBarAtStartup: boolean;
};

export function getDefaultCalendarGlobalShortcuts(
  platform: CalendarShortcutPlatform,
): CalendarGlobalShortcuts {
  const modifiers = platform === "macos" ? "Control+Meta" : "Control+Alt";
  return {
    "toggle-menu-bar-calendar": `${modifiers}+K`,
    "join-upcoming-meeting": `${modifiers}+J`,
  };
}

export function updateCalendarGlobalShortcut(
  current: CalendarGlobalShortcutsByPlatform,
  platform: CalendarShortcutPlatform,
  action: CalendarGlobalShortcutAction,
  shortcut: string | null,
): CalendarGlobalShortcutsByPlatform {
  return {
    ...current,
    [platform]: {
      ...getDefaultCalendarGlobalShortcuts(platform),
      ...current[platform],
      [action]: shortcut,
    },
  };
}

export function getDefaultCalendarStartupSettings(
  platform: CalendarShortcutPlatform,
): CalendarStartupSettings {
  return {
    openCalendarAtStartup: platform === "macos",
    startMenuBarAtStartup: true,
  };
}

export function isCalendarStartupSettingDisabled(
  setting: keyof CalendarStartupSettings,
  available: boolean,
  settings: CalendarStartupSettings,
  menuBarEnabled: boolean,
): boolean {
  if (!available) return true;
  return (
    setting === "startMenuBarAtStartup" &&
    (!menuBarEnabled || settings.openCalendarAtStartup)
  );
}

export function createCalendarGlobalShortcutChord(
  input: CalendarShortcutKeyInput,
): string | null {
  const key = normalizeShortcutKey(input.key, input.code);
  if (!key) return null;

  const modifiers = [
    input.ctrlKey ? "Control" : null,
    input.altKey ? "Alt" : null,
    input.shiftKey ? "Shift" : null,
    input.metaKey ? "Meta" : null,
  ].filter((modifier): modifier is string => modifier !== null);

  return [...modifiers, key].join("+");
}

export type CalendarGlobalShortcutValidation =
  | { valid: true; chord: string }
  | { valid: false; reason: "modifier-required" | "duplicate" }
  | {
      valid: false;
      reason: "reserved";
      chord: string;
      // The reserved action the chord collides with, so the error can name it (the message reads
      // "<shortcut> is already used: <description>").
      reservedAction: CalendarReservedShortcutAction;
    };

export function validateCalendarGlobalShortcut(
  input: CalendarShortcutKeyInput,
  platform: CalendarShortcutPlatform,
  otherShortcut: string | null,
): CalendarGlobalShortcutValidation | null {
  const chord = createCalendarGlobalShortcutChord(input);
  if (!chord) return null;

  const modifiers = new Set(chord.split("+").slice(0, -1));
  const hasRequiredModifier =
    platform === "macos"
      ? modifiers.has("Control") ||
        modifiers.has("Alt") ||
        modifiers.has("Meta")
      : modifiers.has("Control") || modifiers.has("Alt");
  if (!hasRequiredModifier) {
    return { valid: false, reason: "modifier-required" };
  }

  const reserved = findReservedCalendarShortcutReference(chord, platform);
  if (reserved) {
    return {
      valid: false,
      reason: "reserved",
      chord,
      reservedAction: reserved.action,
    };
  }
  if (otherShortcut === chord) return { valid: false, reason: "duplicate" };
  return { valid: true, chord };
}

export function formatCalendarGlobalShortcut(
  chord: string | null,
  platform: CalendarShortcutPlatform,
): string {
  if (!chord) return "Add shortcut";
  if (platform === "macos") {
    const labels: Record<string, string> = {
      Control: "⌃",
      Alt: "⌥",
      Shift: "⇧",
      Meta: "⌘",
      Enter: "↵",
      Backspace: "⌫",
      Delete: "⌦",
      ArrowUp: "↑",
      ArrowDown: "↓",
      ArrowLeft: "←",
      ArrowRight: "→",
    };
    return chord
      .split("+")
      .map((part) => labels[part] ?? part)
      .join("");
  }

  const labels: Record<string, string> = {
    Control: "Ctrl",
    Alt: "Alt",
    Shift: "Shift",
    Meta: "Win",
  };
  return chord
    .split("+")
    .map((part) => labels[part] ?? part)
    .join("+");
}

const PHYSICAL_PUNCTUATION_KEYS: Record<string, string> = {
  Backquote: "`",
  Backslash: "\\",
  BracketLeft: "[",
  BracketRight: "]",
  Comma: ",",
  Equal: "=",
  Minus: "-",
  Period: ".",
  Quote: "'",
  Semicolon: ";",
  Slash: "/",
};

function physicalShortcutKey(code: string | undefined): string | null {
  if (!code) return null;
  const letter = /^Key([A-Z])$/.exec(code);
  if (letter) return letter[1] ?? null;
  const digit = /^Digit([0-9])$/.exec(code);
  if (digit) return digit[1] ?? null;
  return PHYSICAL_PUNCTUATION_KEYS[code] ?? null;
}

function normalizeShortcutKey(value: string, code?: string): string | null {
  if (["Control", "Alt", "AltGraph", "Meta", "OS", "Shift"].includes(value)) {
    return null;
  }
  const physical = physicalShortcutKey(code);
  if (physical) return physical;
  if (value === "Dead") return null;
  if (value === " " || value === "Spacebar") return "Space";
  if (value.length === 1) return value.toUpperCase();
  if (value === "Unidentified" || value === "Tab" || value === "Escape") {
    return null;
  }
  return value;
}

export function getReservedCalendarShortcutReferences(
  platform: CalendarShortcutPlatform,
): CalendarReservedShortcutReference[] {
  const shortcut = (
    key: string,
    options: { alt?: boolean; shift?: boolean } = {},
  ) =>
    [
      ...(platform === "windows" ? ["Control"] : []),
      ...(options.alt ? ["Alt"] : []),
      ...(options.shift ? ["Shift"] : []),
      ...(platform === "windows" ? [] : ["Meta"]),
      key,
    ].join("+");
  const references: CalendarReservedShortcutReference[] = [
    { action: "open-command-list", chord: shortcut("K") },
    { action: "save-or-confirm", chord: shortcut("Enter") },
    { action: "delete", chord: shortcut("Delete") },
    {
      action: "delete-with-shift",
      chord: shortcut("Delete", { shift: true }),
    },
    { action: "cut", chord: shortcut("X") },
    { action: "copy", chord: shortcut("C") },
    { action: "paste", chord: shortcut("V") },
    { action: "duplicate", chord: shortcut("D") },
    {
      action: "copy-snippet",
      chord: shortcut(".", { alt: true }),
    },
    { action: "copy-scheduling-link", chord: shortcut(".") },
    { action: "restore-hour-size", chord: shortcut("0", { shift: true }) },
    { action: "zoom-hours-in", chord: shortcut(".", { shift: true }) },
    { action: "zoom-hours-out", chord: shortcut(",", { shift: true }) },
  ];

  return references;
}

export function findReservedCalendarShortcutReference(
  chord: string,
  platform: CalendarShortcutPlatform,
): CalendarReservedShortcutReference | undefined {
  return getReservedCalendarShortcutReferences(platform).find(
    (reference) => reference.chord === chord,
  );
}

export async function saveLocalePreferenceAndReload(
  locale: string,
  savePreference: (locale: string) => Promise<void>,
  reload: () => void,
): Promise<void> {
  await savePreference(locale);
  reload();
}

export function effectiveCalendarMapProvider(
  savedProvider: CalendarMapProvider,
  userAgent = typeof navigator === "undefined" ? "" : navigator.userAgent,
): CalendarMapProvider {
  return /macintosh|iPod|iPhone|iPad/i.test(userAgent)
    ? savedProvider
    : "google-maps";
}

export function calendarLocationMapUrl(
  location: string,
  mapProvider: CalendarMapProvider,
  userAgent?: string,
): string | null {
  const query = location.trim();
  if (!query) return null;
  const encodedQuery = encodeURIComponent(query);
  return effectiveCalendarMapProvider(mapProvider, userAgent) === "apple-maps"
    ? `https://maps.apple.com/?q=${encodedQuery}`
    : `https://www.google.com/maps/search/${encodedQuery}`;
}

export function calendarLocationLinkUrl(
  location: string,
  mapProvider: CalendarMapProvider,
  userAgent?: string,
): string | null {
  const text = location.trim();
  if (/^https?:\/\/\S+$/i.test(text)) return text;
  return calendarLocationMapUrl(location, mapProvider, userAgent);
}

export function canEditSchedulingUsername(
  username: string | undefined,
  publicSchedulingUrl: string | undefined,
  saveUsernameAvailable: boolean,
  checkAvailabilityAvailable: boolean,
): boolean {
  return (
    username !== undefined &&
    Boolean(publicSchedulingUrl) &&
    saveUsernameAvailable &&
    checkAvailabilityAvailable
  );
}

export function hasSchedulingUsernameChanges(
  canEditUsername: boolean,
  savedUsername: string | undefined,
  draftUsername: string,
): boolean {
  return canEditUsername && draftUsername !== savedUsername;
}

export type SchedulingUsernameValidationError =
  | "required"
  | "invalid-characters"
  | "missing-letter"
  | "invalid-length";

export function validateSchedulingUsername(
  username: string,
): SchedulingUsernameValidationError | null {
  if (!username) return "required";
  if (!/^[A-Za-z0-9_-]+$/.test(username)) return "invalid-characters";
  if (!/[A-Za-z]/.test(username)) return "missing-letter";
  if (username.length < 2 || username.length > 32) return "invalid-length";
  return null;
}

export type CalendarProfileNameValidationError =
  | "required"
  | "too-long"
  | "unsupported-characters";

export function validateCalendarProfileName(
  name: string,
): CalendarProfileNameValidationError | null {
  if (!name) return "required";
  if (name.length > 256) return "too-long";
  if (/[\uD800-\uDBFF][\uDC00-\uDFFF]/.test(name)) {
    return "unsupported-characters";
  }
  return null;
}

export function setCalendarVisibility(
  overrides: CalendarVisibilityOverrides,
  calendarId: string,
  visible: boolean,
): CalendarVisibilityOverrides {
  return { ...overrides, [calendarId]: visible };
}

export function restoreCalendarVisibility(
  overrides: CalendarVisibilityOverrides,
  calendarId: string,
  previousVisibility: boolean | undefined,
): CalendarVisibilityOverrides {
  const restored = { ...overrides };
  if (previousVisibility === undefined) delete restored[calendarId];
  else restored[calendarId] = previousVisibility;
  return restored;
}

export function normalizeConferenceWebsiteAddress(
  value: string,
): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  // Dangerous schemes stay refused by design (t6-schema RESULTS section 3).
  if (/^\s*(javascript|data|file|vbscript):/i.test(trimmed)) return null;
  // Chrome's URL parser accepts "https://not a url" (it escapes the spaces) while the server's
  // parser refuses it, so the form would accept an address that then fails to save.
  if (/\s/.test(trimmed)) return null;
  const parses = (value: string) => {
    try {
      return !hasEmbeddedUrlCredentials(new URL(value));
    } catch {
      return false;
    }
  };
  const isBareHostWithPort =
    /^(?:localhost|[a-z\d-]+(?:\.[a-z\d-]+)+):\d{1,5}(?:[/?#]|$)/i.test(
      trimmed,
    );
  if (!isBareHostWithPort && parses(trimmed)) return trimmed;
  if (!isBareHostWithPort && /^[a-z][a-z\d+.-]*:/i.test(trimmed)) return null;
  const prefixed = `https://${trimmed}`;
  return parses(prefixed) ? prefixed : null;
}
