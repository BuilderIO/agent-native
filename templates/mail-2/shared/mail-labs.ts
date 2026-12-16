import { defineLab, defineLabs } from "@agent-native/core/labs/registry";

const MAIL_LAB_SPECS = {
  calendar: ["calendar", "calendar week day events invite availability"],
  summary: ["summary", "ai conversation summary"],
  snippets: ["snippets", "snippets canned replies templates"],
  writeWithAi: ["write-with-ai", "write with ai instant intro draft"],
  autoRules: ["auto-rules", "auto archive auto label rules"],
  autoBcc: ["auto-bcc", "auto bcc"],
  triageDialogs: ["triage-dialogs", "get me to zero bulk actions"],
  sharing: ["sharing", "share conversation draft comments link"],
  contextPanel: ["context-panel", "contact context panel profile"],
  readStatuses: ["read-statuses", "read status reply indicators team"],
  extraSettingsSections: [
    "extra-settings-sections",
    "sales integrations learn download apps achievements",
  ],
  outOfOffice: ["out-of-office", "out of office vacation auto reply"],
  quickTips: ["quick-tips", "quick tips tutorial"],
  senderControls: ["sender-controls", "unsubscribe block sender"],
  copyCommands: ["copy-commands", "copy print raw data pdf"],
  popoutAndCelebration: [
    "popout-and-celebration",
    "pop out compose window inbox zero celebration",
  ],
} as const;

export type MailLabId = keyof typeof MAIL_LAB_SPECS;

export const MAIL_LAB_IDS = Object.keys(MAIL_LAB_SPECS) as MailLabId[];

function labKey(id: MailLabId): string {
  return `mail-2.${MAIL_LAB_SPECS[id][0]}`;
}

const MAIL_LABS_DEFAULT_ON: ReadonlySet<MailLabId> = new Set([
  "quickTips",
  "writeWithAi",
  "autoRules",
  "extraSettingsSections",
  "copyCommands",
  "senderControls",
]);

export const MAIL_LAB_DEFINITIONS = Object.fromEntries(
  MAIL_LAB_IDS.map((id) => [
    id,
    defineLab({
      key: labKey(id),
      defaultEnabled: MAIL_LABS_DEFAULT_ON.has(id),
      displayNameKey: `settings.mailLabs.${id}`,
      descriptionKey: `settings.mailLabs.${id}Description`,
      keywords: MAIL_LAB_SPECS[id][1],
    }),
  ]),
) as Record<MailLabId, ReturnType<typeof defineLab>>;

export const MAIL_LABS = defineLabs(
  MAIL_LAB_IDS.map((id) => MAIL_LAB_DEFINITIONS[id]),
);

const MAIL_LAB_DEFAULTS: Readonly<Record<MailLabId, boolean>> =
  Object.fromEntries(
    MAIL_LAB_IDS.map((id) => [id, MAIL_LABS_DEFAULT_ON.has(id)]),
  ) as Record<MailLabId, boolean>;

// Synchronous reads for code that is not a hook (command registry, shortcut
// handlers). A root-level component fills it from the user's lab states. Until
// that first publish a default-on lab reads on, so a page behind it is in the
// first render and its URL is not bounced to the settings default page.
let enabled: Readonly<Partial<Record<MailLabId, boolean>>> = MAIL_LAB_DEFAULTS;
const listeners = new Set<() => void>();

export function isMailLabEnabled(id: MailLabId): boolean {
  return enabled[id] === true;
}

/**
 * The lab states the root sync publishes. A lab the server has not answered
 * for keeps its default, so a default-on lab does not briefly read off and
 * drop its page from the settings navigation.
 */
export function mailLabStatesFromUser(
  enabledByKey: Readonly<Record<string, boolean | undefined>>,
): Record<MailLabId, boolean> {
  return Object.fromEntries(
    MAIL_LAB_IDS.map((id) => [
      id,
      enabledByKey[MAIL_LAB_DEFINITIONS[id].key] ?? MAIL_LAB_DEFAULTS[id],
    ]),
  ) as Record<MailLabId, boolean>;
}

export function setMailLabStates(
  next: Readonly<Partial<Record<MailLabId, boolean>>>,
): void {
  if (
    MAIL_LAB_IDS.every((id) => (enabled[id] === true) === (next[id] === true))
  )
    return;
  enabled = { ...next };
  for (const listener of listeners) listener();
}

export function subscribeMailLabs(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function getMailLabSnapshot(id: MailLabId): boolean {
  return enabled[id] === true;
}

export function mailLabIdForKey(key: string): MailLabId | null {
  return MAIL_LAB_IDS.find((id) => labKey(id) === key) ?? null;
}
