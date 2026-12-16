import {
  MailReminderDefaultsSchema,
  type MailReminderDefaults,
  type MailReminderSettingKey,
} from "../../../shared/mail-onboarding-state";
import {
  readPersistedMailSettings,
  saveMailSetting,
} from "../settings/mail-settings-store";

export type { MailReminderDefaults } from "../../../shared/mail-onboarding-state";

type AppliedReminderDefaults = MailReminderDefaults & {
  actor: string;
  orgId: string;
};

export const MAIL_REMINDER_DEFAULTS_ADOPTION_KEY =
  "mail-2.reminder-defaults-adoption.v1";

function normalizedIdentity(actor: string, orgId: string) {
  const normalizedActor = actor.trim();
  const normalizedOrgId = orgId.trim();
  if (!normalizedActor || !normalizedOrgId)
    throw new Error("Reminder defaults require a verified viewer and org.");
  return { actor: normalizedActor, orgId: normalizedOrgId };
}

function token(
  identity: { actor: string; orgId: string },
  defaults: MailReminderDefaults,
): string {
  return JSON.stringify({ ...identity, ...defaults });
}

function readAppliedToken(storage: Storage): string | null {
  const stored = storage.getItem(MAIL_REMINDER_DEFAULTS_ADOPTION_KEY);
  if (stored === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(stored);
  } catch {
    throw new Error("Reminder preference adoption marker is invalid.");
  }
  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed) ||
    Object.keys(parsed).length !== 4 ||
    !("actor" in parsed) ||
    typeof parsed.actor !== "string" ||
    !parsed.actor.trim() ||
    parsed.actor !== parsed.actor.trim() ||
    !("orgId" in parsed) ||
    typeof parsed.orgId !== "string" ||
    !parsed.orgId.trim() ||
    parsed.orgId !== parsed.orgId.trim() ||
    !("days" in parsed) ||
    typeof parsed.days !== "number" ||
    ![1, 2, 5].includes(parsed.days) ||
    !("weekdaysOnly" in parsed) ||
    parsed.weekdaysOnly !== true
  )
    throw new Error("Reminder preference adoption marker is invalid.");
  return token(
    { actor: parsed.actor, orgId: parsed.orgId },
    {
      days: parsed.days as MailReminderDefaults["days"],
      weekdaysOnly: true,
    },
  );
}

function sameViewer(
  applied: string,
  identity: { actor: string; orgId: string },
): boolean {
  const marker = JSON.parse(applied) as { actor: string; orgId: string };
  return marker.actor === identity.actor && marker.orgId === identity.orgId;
}

/**
 * Adopt the server-selected reminder defaults once for this viewer, org, and
 * choice. Mail settings are browser-local; the marker prevents ordinary
 * onboarding progress refreshes from overwriting later local edits.
 */
export function adoptMailReminderDefaults(
  actor: string,
  orgId: string,
  defaults: MailReminderDefaults,
  options: {
    force?: boolean;
    savedSettings?: readonly MailReminderSettingKey[] | undefined;
  } = {},
): void {
  const identity = normalizedIdentity(actor, orgId);
  if (!MailReminderDefaultsSchema.safeParse(defaults).success)
    throw new Error("Reminder defaults are invalid.");

  if (typeof window === "undefined")
    throw new Error("Reminder defaults require browser storage.");
  const currentStorage = window.localStorage;
  const nextToken = token(identity, defaults);
  const applied = options.force ? null : readAppliedToken(currentStorage);
  if (applied === nextToken) return;
  const keep =
    options.force || (applied !== null && sameViewer(applied, identity))
      ? []
      : (options.savedSettings ?? []);
  const writeDays = !keep.includes("reminderDays");
  const writeWeekdays = !keep.includes("reminderWeekdaysOnly");

  const reopenAdoption = () => {
    if (readAppliedToken(currentStorage) !== nextToken) return;
    if (applied === null)
      currentStorage.removeItem(MAIL_REMINDER_DEFAULTS_ADOPTION_KEY);
    else currentStorage.setItem(MAIL_REMINDER_DEFAULTS_ADOPTION_KEY, applied);
  };

  if (writeDays && readPersistedMailSettings().reminderDays !== defaults.days)
    saveMailSetting("reminderDays", defaults.days, reopenAdoption);
  if (
    writeWeekdays &&
    readPersistedMailSettings().reminderWeekdaysOnly !== defaults.weekdaysOnly
  )
    saveMailSetting(
      "reminderWeekdaysOnly",
      defaults.weekdaysOnly,
      reopenAdoption,
    );

  const verified = readPersistedMailSettings();
  if (
    (writeDays && verified.reminderDays !== defaults.days) ||
    (writeWeekdays && verified.reminderWeekdaysOnly !== defaults.weekdaysOnly)
  )
    throw new Error("Reminder defaults could not be verified locally.");

  const marker: AppliedReminderDefaults = {
    ...identity,
    ...defaults,
  };
  currentStorage.setItem(
    MAIL_REMINDER_DEFAULTS_ADOPTION_KEY,
    JSON.stringify(marker),
  );
  if (readAppliedToken(currentStorage) !== nextToken)
    throw new Error("Reminder defaults adoption could not be verified.");
}
