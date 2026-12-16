import { useSyncExternalStore } from "react";

import { INBOX_SPLITS, type InboxSplitId } from "../../../shared/inbox-threads";

export type MailLastReminder = {
  label: string;
  scheduledAt: string | null;
  keepUntilRemoved: boolean;
  replyRule: "if-no-reply" | "regardless";
};

export type MailSettings = {
  autocompleteEnabled: boolean;
  autocorrectEnabled: boolean;
  autocorrectEnabledLanguages: string[];
  autoDraftFollowups: boolean;
  autoDraftResponses: boolean;
  autoDraftPriorRecipientsOnly: boolean;
  autoLabelRules: string[];
  reminderDays: number;
  reminderTime: string;
  reminderReplyRule: "if-no-reply" | "regardless";
  lastReminder: MailLastReminder | null;
  reminderWeekdaysOnly: boolean;
  reminderAutoEnabled: boolean;
  reminderAutoMode: "needs-followup" | "external";
  autoAdvance: "down" | "up" | "off";
  emailNotificationsEnabled: boolean;
  teamReplyIndicatorsEnabled: boolean;
  autoBccAddresses: string[];
  autoBccExclusions: string[];
  blockedSenders: string[];
  instantIntroText: string;
  salesPackEnabled: boolean;
  recentOpensEnabled: boolean;
  quickTipsEnabled: boolean;
  readStatusesEnabled: boolean;
  includeSignatureOnReplies: boolean;
  includeProductFooter: boolean;
  signatureText: string;
  emojiTone:
    | "none"
    | "light"
    | "medium-light"
    | "medium"
    | "medium-dark"
    | "dark";
  convertHyphenToBullet: boolean;
  weekStartsOn: "sunday" | "monday";
  showWeekends: boolean;
  showDeclinedEvents: boolean;
  showAdditionalTimezone: boolean;
  timezonePrimary: string;
  timezoneSecondary: string;
  calendarWorkDays: string[];
  calendarWorkStart: string;
  calendarWorkEnd: string;
  calendarNotificationsByCalendar: Record<string, boolean>;
  calendarNotificationLeadTimeSeconds: 60 | 120 | 300;
  meetingLinkDefault: "zoom" | "provider" | "none";
  downloadsLocation: "downloads" | "desktop" | "custom";
  downloadsCustomPath: string;
  remoteImagePolicy: "show-all" | "block-trackers" | "block-all";
  redirectBehavior: "ask" | "continue" | "redirect";
  hideEmptySplits: InboxSplitId[];
  sendAndDone: boolean;
  rsvpAndDone: boolean;
  backtickEscape: boolean;
  hideCommentBar: boolean;
  showSenderFullNames: boolean;
  labelsLastUsed: Record<string, Record<string, number>>;
};

export type MailSettingsAction = "get-me-to-zero" | "bulk-actions";

export type MailSettingKey = keyof MailSettings;
export type MailSettingsTranslator = (
  key: string,
  options?: Record<string, unknown>,
) => string;

export type MailSettingsCalendar = {
  id: string;
  label: string;
  color?: string;
};

export const MAIL_SETTINGS_STORAGE_KEY = "mail-2.preferences.v1";

export class MailSettingsStorageError extends Error {
  constructor(readonly reason: "invalid-json" | "invalid-shape") {
    super(
      reason === "invalid-json"
        ? "Mail settings storage contains invalid JSON."
        : "Mail settings storage must contain a JSON object.",
    );
    this.name = "MailSettingsStorageError";
  }
}

export const MAIL_SETTINGS_TAB_IDS = {
  signatures: "mail-settings-writing",
  snippets: "mail-settings-snippets",
  reminders: "mail-settings-reminders",
  sendLater: "mail-settings-send-later",
  notifications: "notifications",
  autoArchive: "mail-settings-auto-archive",
  autoLabels: "mail-settings-auto-labels",
  autoLabelLibrary: "mail-settings-auto-label-library",
  splitInbox: "mail-settings-split-inbox",
  splitInboxLibrary: "mail-settings-split-inbox-library",
  shortcutHelp: "mail-settings-shortcut-help",
} as const;

export const MAIL_SETTINGS_CALENDAR_LEAD_TIMES = [60, 120, 300] as const;
const REMINDER_TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function isReminderTime(value: unknown): value is string {
  return typeof value === "string" && REMINDER_TIME_PATTERN.test(value);
}

function isLastReminder(value: unknown): value is MailLastReminder {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const reminder = value as Record<string, unknown>;
  return (
    typeof reminder.label === "string" &&
    reminder.label.trim().length > 0 &&
    (reminder.scheduledAt === null ||
      (typeof reminder.scheduledAt === "string" &&
        Number.isFinite(Date.parse(reminder.scheduledAt)))) &&
    typeof reminder.keepUntilRemoved === "boolean" &&
    (reminder.replyRule === "if-no-reply" ||
      reminder.replyRule === "regardless")
  );
}

function isLabelsLastUsed(
  value: unknown,
): value is Record<string, Record<string, number>> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.values(value).every(
    (labels) =>
      labels !== null &&
      typeof labels === "object" &&
      !Array.isArray(labels) &&
      Object.values(labels).every(
        (lastUsed) => typeof lastUsed === "number" && Number.isFinite(lastUsed),
      ),
  );
}

function defaultTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function isValidTimeZone(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  const cached = validTimeZoneCache.get(trimmed);
  if (cached !== undefined) return cached;
  let valid: boolean;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: trimmed }).format(0);
    valid = true;
  } catch {
    // coercion-ok: an unparseable IANA zone is invalid, and callers fall back to no override.
    valid = false;
  }
  validTimeZoneCache.set(trimmed, valid);
  if (validTimeZoneCache.size > 32) {
    const oldest = validTimeZoneCache.keys().next();
    if (!oldest.done) validTimeZoneCache.delete(oldest.value);
  }
  return valid;
}

const validTimeZoneCache = new Map<string, boolean>();

export function primaryMailTimeZone(
  settings: Pick<MailSettings, "timezonePrimary">,
): string | undefined {
  return isValidTimeZone(settings.timezonePrimary)
    ? settings.timezonePrimary.trim()
    : undefined;
}

export function secondaryMailTimeZone(
  settings: Pick<MailSettings, "showAdditionalTimezone" | "timezoneSecondary">,
): string | undefined {
  if (!settings.showAdditionalTimezone) return undefined;
  return isValidTimeZone(settings.timezoneSecondary)
    ? settings.timezoneSecondary.trim()
    : undefined;
}

const REMINDER_AUTO_MODES: readonly string[] = ["needs-followup", "external"];

export const MAIL_SETTINGS_DEFAULTS: MailSettings = {
  autocompleteEnabled: true,
  autocorrectEnabled: true,
  autocorrectEnabledLanguages: ["en"],
  autoDraftFollowups: false,
  autoDraftResponses: false,
  autoDraftPriorRecipientsOnly: false,
  autoLabelRules: [],
  reminderDays: 2,
  reminderTime: "08:00",
  reminderReplyRule: "if-no-reply",
  lastReminder: null,
  reminderWeekdaysOnly: true,
  reminderAutoEnabled: false,
  reminderAutoMode: "external",
  autoAdvance: "down",
  emailNotificationsEnabled: true,
  teamReplyIndicatorsEnabled: true,
  autoBccAddresses: [],
  autoBccExclusions: [],
  blockedSenders: [],
  instantIntroText: "Hi {first_name},",
  salesPackEnabled: true,
  recentOpensEnabled: false,
  quickTipsEnabled: true,
  readStatusesEnabled: true,
  includeSignatureOnReplies: true,
  includeProductFooter: true,
  signatureText: "",
  emojiTone: "none",
  convertHyphenToBullet: false,
  weekStartsOn: "sunday",
  showWeekends: true,
  showDeclinedEvents: false,
  showAdditionalTimezone: false,
  timezonePrimary: defaultTimezone(),
  timezoneSecondary: "",
  calendarWorkDays: ["Monday"],
  calendarWorkStart: "09:00",
  calendarWorkEnd: "17:00",
  calendarNotificationsByCalendar: {},
  calendarNotificationLeadTimeSeconds: 120,
  meetingLinkDefault: "none",
  downloadsLocation: "downloads",
  downloadsCustomPath: "",
  remoteImagePolicy: "show-all",
  redirectBehavior: "ask",
  hideEmptySplits: [],
  sendAndDone: false,
  rsvpAndDone: false,
  backtickEscape: false,
  hideCommentBar: false,
  showSenderFullNames: false,
  labelsLastUsed: {},
};

const ARRAY_KEYS = [
  "autoLabelRules",
  "autocorrectEnabledLanguages",
  "hideEmptySplits",
  "calendarWorkDays",
  "autoBccAddresses",
  "autoBccExclusions",
  "blockedSenders",
] as const satisfies readonly MailSettingKey[];

function readStoredSettings(storage: Pick<Storage, "getItem">): MailSettings {
  return parseStoredSettings(storage.getItem(MAIL_SETTINGS_STORAGE_KEY));
}

function parseStoredSettings(stored: string | null): MailSettings {
  if (stored === null) return MAIL_SETTINGS_DEFAULTS;
  let value: unknown;
  try {
    value = JSON.parse(stored);
  } catch {
    throw new MailSettingsStorageError("invalid-json");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new MailSettingsStorageError("invalid-shape");
  }
  const parsed = value as Record<string, unknown>;
  const next = { ...MAIL_SETTINGS_DEFAULTS };
  for (const key of Object.keys(MAIL_SETTINGS_DEFAULTS) as MailSettingKey[]) {
    const candidate = parsed[key];
    const fallback = MAIL_SETTINGS_DEFAULTS[key];
    if (ARRAY_KEYS.includes(key as (typeof ARRAY_KEYS)[number])) {
      if (
        Array.isArray(candidate) &&
        candidate.every((item) => typeof item === "string")
      ) {
        (next as Record<MailSettingKey, unknown>)[key] = candidate;
      }
    } else if (key === "calendarNotificationsByCalendar") {
      if (
        candidate !== null &&
        typeof candidate === "object" &&
        !Array.isArray(candidate) &&
        Object.values(candidate).every((item) => typeof item === "boolean")
      ) {
        next.calendarNotificationsByCalendar = candidate as Record<
          string,
          boolean
        >;
      }
    } else if (key === "reminderTime") {
      if (isReminderTime(candidate)) next.reminderTime = candidate;
    } else if (key === "lastReminder") {
      if (candidate === null || isLastReminder(candidate)) {
        next.lastReminder = candidate;
      }
    } else if (key === "labelsLastUsed") {
      if (isLabelsLastUsed(candidate)) next.labelsLastUsed = candidate;
    } else if (typeof candidate === typeof fallback) {
      (next as Record<MailSettingKey, unknown>)[key] = candidate;
    }
  }
  if (
    next.reminderReplyRule !== "if-no-reply" &&
    next.reminderReplyRule !== "regardless"
  ) {
    next.reminderReplyRule = MAIL_SETTINGS_DEFAULTS.reminderReplyRule;
  }
  if (!REMINDER_AUTO_MODES.includes(next.reminderAutoMode)) {
    next.reminderAutoMode = MAIL_SETTINGS_DEFAULTS.reminderAutoMode;
  }
  if (
    next.autoAdvance !== "down" &&
    next.autoAdvance !== "up" &&
    next.autoAdvance !== "off"
  ) {
    next.autoAdvance = MAIL_SETTINGS_DEFAULTS.autoAdvance;
  }
  if (
    next.emojiTone !== "none" &&
    next.emojiTone !== "light" &&
    next.emojiTone !== "medium-light" &&
    next.emojiTone !== "medium" &&
    next.emojiTone !== "medium-dark" &&
    next.emojiTone !== "dark"
  ) {
    next.emojiTone = MAIL_SETTINGS_DEFAULTS.emojiTone;
  }
  if (next.weekStartsOn !== "sunday" && next.weekStartsOn !== "monday") {
    next.weekStartsOn = MAIL_SETTINGS_DEFAULTS.weekStartsOn;
  }
  if (
    next.meetingLinkDefault !== "zoom" &&
    next.meetingLinkDefault !== "provider" &&
    next.meetingLinkDefault !== "none"
  ) {
    next.meetingLinkDefault = MAIL_SETTINGS_DEFAULTS.meetingLinkDefault;
  }
  if (
    next.downloadsLocation !== "downloads" &&
    next.downloadsLocation !== "desktop" &&
    next.downloadsLocation !== "custom"
  ) {
    next.downloadsLocation = MAIL_SETTINGS_DEFAULTS.downloadsLocation;
  }
  if (
    next.remoteImagePolicy !== "show-all" &&
    next.remoteImagePolicy !== "block-trackers" &&
    next.remoteImagePolicy !== "block-all"
  ) {
    next.remoteImagePolicy = MAIL_SETTINGS_DEFAULTS.remoteImagePolicy;
  }
  if (
    next.redirectBehavior !== "ask" &&
    next.redirectBehavior !== "continue" &&
    next.redirectBehavior !== "redirect"
  ) {
    next.redirectBehavior = MAIL_SETTINGS_DEFAULTS.redirectBehavior;
  }
  if (
    !Number.isInteger(next.reminderDays) ||
    next.reminderDays < 1 ||
    next.reminderDays > 30
  ) {
    next.reminderDays = MAIL_SETTINGS_DEFAULTS.reminderDays;
  }
  if (
    !next.hideEmptySplits.every((splitId) =>
      INBOX_SPLITS.some((split) => split.id === splitId),
    )
  ) {
    next.hideEmptySplits = MAIL_SETTINGS_DEFAULTS.hideEmptySplits;
  }
  if (
    !MAIL_SETTINGS_CALENDAR_LEAD_TIMES.includes(
      next.calendarNotificationLeadTimeSeconds,
    )
  ) {
    next.calendarNotificationLeadTimeSeconds =
      MAIL_SETTINGS_DEFAULTS.calendarNotificationLeadTimeSeconds;
  }
  return next;
}

let cachedSettings: MailSettings | undefined;
type MailPreferencesWriter = (
  patch: Partial<MailSettings>,
  retry: () => void,
) => void | Promise<unknown>;
let mailPreferencesWriter: MailPreferencesWriter | undefined;
const MAIL_SETTINGS_EVENT = "mail-2-settings-change";
const settingsListeners = new Set<() => void>();

export function setMailPreferencesWriter(
  writer: MailPreferencesWriter | undefined,
): void {
  mailPreferencesWriter = writer;
}

export function applyServerMailSettings(
  preferences: Partial<MailSettings>,
): void {
  const currentStorage = storage();
  if (!currentStorage) return;
  const current = readStoredSettings(currentStorage);
  const candidate: Record<string, unknown> = { ...current };
  for (const key of Object.keys(MAIL_SETTINGS_DEFAULTS) as MailSettingKey[]) {
    if (Object.prototype.hasOwnProperty.call(preferences, key)) {
      candidate[key] = preferences[key];
    }
  }
  const next = readStoredSettings({
    getItem: () => JSON.stringify(candidate),
  });
  currentStorage.setItem(MAIL_SETTINGS_STORAGE_KEY, JSON.stringify(next));
  cachedSettings = next;
  window.dispatchEvent(new Event(MAIL_SETTINGS_EVENT));
}

function storage(): Storage | undefined {
  return typeof window === "undefined" ? undefined : window.localStorage;
}

function getSnapshot(): MailSettings {
  if (!cachedSettings) {
    const currentStorage = storage();
    cachedSettings = currentStorage
      ? readStoredSettings(currentStorage)
      : MAIL_SETTINGS_DEFAULTS;
  }
  return cachedSettings;
}

function refreshSnapshot() {
  const currentStorage = storage();
  cachedSettings = currentStorage
    ? readStoredSettings(currentStorage)
    : MAIL_SETTINGS_DEFAULTS;
  for (const listener of settingsListeners) listener();
}

export function watchSendAndDoneChanges(onChange: () => void) {
  const listener = (event: StorageEvent) => {
    if (event.key !== MAIL_SETTINGS_STORAGE_KEY) return;
    if (
      parseStoredSettings(event.oldValue).sendAndDone !==
      parseStoredSettings(event.newValue).sendAndDone
    )
      onChange();
  };
  window.addEventListener("storage", listener);
  return () => window.removeEventListener("storage", listener);
}

export function subscribeToMailSettings(listener: () => void) {
  settingsListeners.add(listener);
  if (typeof window !== "undefined" && settingsListeners.size === 1) {
    window.addEventListener(MAIL_SETTINGS_EVENT, refreshSnapshot);
    window.addEventListener("storage", refreshSnapshot);
  }
  refreshSnapshot();
  return () => {
    settingsListeners.delete(listener);
    if (typeof window !== "undefined" && settingsListeners.size === 0) {
      window.removeEventListener(MAIL_SETTINGS_EVENT, refreshSnapshot);
      window.removeEventListener("storage", refreshSnapshot);
    }
  };
}

export function readMailSettings(): MailSettings {
  return getSnapshot();
}

export function readPersistedMailSettings(): MailSettings {
  const currentStorage = storage();
  if (!currentStorage)
    throw new Error("Mail settings require a browser store.");
  return readStoredSettings(currentStorage);
}

export function saveMailSetting<K extends MailSettingKey>(
  key: K,
  value: MailSettings[K],
  onReverted?: () => void,
): void {
  const currentStorage = storage();
  if (!currentStorage)
    throw new Error("Mail settings require a browser store.");
  if (
    key === "reminderDays" &&
    (!Number.isInteger(value) || Number(value) < 1 || Number(value) > 30)
  ) {
    throw new RangeError("Reminder days must be between 1 and 30.");
  }
  if (key === "reminderTime" && !isReminderTime(value)) {
    throw new RangeError("Reminder time must use HH:mm.");
  }
  if (key === "lastReminder" && value !== null && !isLastReminder(value)) {
    throw new TypeError("Previous reminder data is invalid.");
  }
  if (key === "labelsLastUsed" && !isLabelsLastUsed(value)) {
    throw new TypeError("Recently used label settings are invalid.");
  }
  if (
    key === "calendarNotificationLeadTimeSeconds" &&
    !MAIL_SETTINGS_CALENDAR_LEAD_TIMES.includes(value as 60 | 120 | 300)
  ) {
    throw new RangeError("Notification lead time must be 1, 2, or 5 minutes.");
  }
  if (
    key === "hideEmptySplits" &&
    (!Array.isArray(value) ||
      !value.every((splitId) =>
        INBOX_SPLITS.some((split) => split.id === splitId),
      ))
  ) {
    throw new TypeError("Hidden splits must use active split ids.");
  }
  const before = readStoredSettings(currentStorage);
  const next = { ...before, [key]: value };
  currentStorage.setItem(MAIL_SETTINGS_STORAGE_KEY, JSON.stringify(next));
  cachedSettings = next;
  window.dispatchEvent(new Event(MAIL_SETTINGS_EVENT));
  const retry = () => {
    const latest = readStoredSettings(currentStorage);
    if (
      JSON.stringify(latest[key]) !== JSON.stringify(before[key]) &&
      JSON.stringify(latest[key]) !== JSON.stringify(value)
    ) {
      return;
    }
    saveMailSetting(key, value);
  };
  const pending = mailPreferencesWriter?.(
    { [key]: value } as Partial<MailSettings>,
    retry,
  );
  void Promise.resolve(pending).catch((error: unknown) => {
    console.error(`Could not sync Mail setting "${key}"`, error);
    const latest = readStoredSettings(currentStorage);
    if (JSON.stringify(latest[key]) !== JSON.stringify(value)) return;
    const reverted = { ...latest, [key]: before[key] };
    currentStorage.setItem(MAIL_SETTINGS_STORAGE_KEY, JSON.stringify(reverted));
    cachedSettings = reverted;
    window.dispatchEvent(new Event(MAIL_SETTINGS_EVENT));
    onReverted?.();
  });
}

export function useMailSettings(): MailSettings {
  return useSyncExternalStore(
    subscribeToMailSettings,
    getSnapshot,
    () => MAIL_SETTINGS_DEFAULTS,
  );
}
