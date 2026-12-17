import { z } from "zod";

import { hasEmbeddedUrlCredentials } from "./conference-links.js";

export const CALENDAR_CONFERENCING_SETTINGS_KEY =
  "calendar-2-conferencing-settings";
/**
 * A safety bound on the stored list, not a product limit.
 *
 * It used to be 20, while the settings UI's Add control knew nothing about it: a person could add a
 * 21st custom video link, press Save, and be refused by a bound the browser never showed them - an
 * agent-facing limit standing in for the UI's. The bound now sits far past any hand-built list (a
 * safety stop for a malformed payload), so the control and the schema agree on what a person can do.
 */
export const MAX_CALENDAR_CUSTOM_VIDEO_LINKS = 200;

/**
 * Schemes refused on purpose (t6-schema RESULTS section 3): they run code or read the local disk
 * when a surface hands them to the browser, and a conferencing link is only ever opened.
 */
const UNSAFE_CONFERENCE_URL_SCHEMES = new Set([
  "javascript:",
  "data:",
  "file:",
  "vbscript:",
]);

const conferenceUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    try {
      return !UNSAFE_CONFERENCE_URL_SCHEMES.has(
        new URL(value).protocol.toLowerCase(),
      );
    } catch {
      return false;
    }
  }, "Use a valid URL.");

const conferenceUrlInputSchema = conferenceUrlSchema.refine((value) => {
  return URL.canParse(value) && !hasEmbeddedUrlCredentials(new URL(value));
}, "Use a valid URL.");

export const calendarConferencingProviderIdSchema = z.enum([
  "meet",
  "zoom",
  "custom",
]);
export type CalendarConferencingProviderId = z.infer<
  typeof calendarConferencingProviderIdSchema
>;

export const calendarCustomVideoLinkInputSchema = z
  .object({
    label: z.string().min(1).max(80),
    url: conferenceUrlInputSchema,
  })
  .strict();

const calendarCustomVideoLinkSchema = z
  .object({
    id: z.string().uuid(),
    label: z.string().min(1).max(80),
    url: conferenceUrlSchema,
  })
  .strict();

export type CalendarCustomVideoLink = z.infer<
  typeof calendarCustomVideoLinkSchema
>;

export const calendarConferencingSettingsSchema = z
  .object({
    selectedProviderId: calendarConferencingProviderIdSchema
      .nullable()
      .default(null),
    selectedConferenceAccountId: z.string().min(1).optional(),
    accountDefaults: z
      .record(
        z.string().min(1),
        z
          .object({
            providerId: calendarConferencingProviderIdSchema,
            conferenceAccountId: z.string().min(1).optional(),
          })
          .strict()
          .nullable(),
      )
      .optional(),
    autoAddPromptViewed: z.boolean().default(false),
    customVideoLinks: z
      .array(calendarCustomVideoLinkSchema)
      .max(MAX_CALENDAR_CUSTOM_VIDEO_LINKS)
      .refine(
        (links) => new Set(links.map(({ id }) => id)).size === links.length,
        "Custom video link IDs must be unique.",
      ),
  })
  .strict();

export const DEFAULT_CALENDAR_CONFERENCING_SETTINGS = {
  selectedProviderId: null,
  autoAddPromptViewed: false,
  customVideoLinks: [],
} satisfies z.infer<typeof calendarConferencingSettingsSchema>;

export const calendarConferencingSettingsUpdateSchema = z.discriminatedUnion(
  "operation",
  [
    z
      .object({
        operation: z.literal("create"),
        ...calendarCustomVideoLinkInputSchema.shape,
      })
      .strict(),
    z
      .object({
        operation: z.literal("update"),
        id: z.string().uuid(),
        ...calendarCustomVideoLinkInputSchema.shape,
      })
      .strict(),
    z
      .object({
        operation: z.literal("delete"),
        id: z.string().uuid(),
      })
      .strict(),
    z
      .object({
        operation: z
          .literal("select-provider")
          .describe("Set or clear the default conferencing provider."),
        accountId: z
          .string()
          .trim()
          .min(1)
          .optional()
          .describe(
            "Calendar connection ID to set an account-specific default; omit for the global default.",
          ),
        conferenceAccountId: z
          .string()
          .trim()
          .min(1)
          .optional()
          .describe(
            "Connection ID of the conferencing account, when applicable.",
          ),
        providerId: calendarConferencingProviderIdSchema
          .nullable()
          .describe(
            'Default provider: "meet", "zoom", or "custom", or null to clear the default.',
          ),
      })
      .strict(),
    z
      .object({
        operation: z
          .literal("mark-auto-add-prompt-viewed")
          .describe(
            "Record that the first-selection auto-add prompt was shown.",
          ),
      })
      .strict(),
  ],
);

export type CalendarConferencingSettings = z.infer<
  typeof calendarConferencingSettingsSchema
>;
export type CalendarConferencingSettingsUpdate = z.infer<
  typeof calendarConferencingSettingsUpdateSchema
>;

export function parseCalendarConferencingSettings(
  value: unknown,
): CalendarConferencingSettings {
  if (value == null) return DEFAULT_CALENDAR_CONFERENCING_SETTINGS;
  return calendarConferencingSettingsSchema.parse(value);
}

export type ResolvedAccountConferencingDefault =
  | { providerId: "meet" | "zoom"; conferenceAccountId?: string }
  | {
      providerId: "custom";
      conferenceAccountId: string;
      customVideoLink: CalendarCustomVideoLink;
    };

export function conferencingDefaultForAccount(
  settings: CalendarConferencingSettings | undefined,
  accountId: string | undefined,
): ResolvedAccountConferencingDefault | null {
  if (!settings) return null;
  let providerId: CalendarConferencingProviderId | null;
  let conferenceAccountId: string | undefined;
  if (
    accountId &&
    settings.accountDefaults &&
    Object.prototype.hasOwnProperty.call(settings.accountDefaults, accountId)
  ) {
    const entry = settings.accountDefaults[accountId];
    providerId = entry?.providerId ?? null;
    conferenceAccountId = entry?.conferenceAccountId;
  } else {
    providerId = settings.selectedProviderId ?? null;
    conferenceAccountId = settings.selectedConferenceAccountId;
  }
  if (!providerId) return null;
  if (providerId === "custom") {
    if (!conferenceAccountId) return null;
    const customVideoLink = settings.customVideoLinks.find(
      (link) => link.id === conferenceAccountId,
    );
    if (!customVideoLink) return null;
    return { providerId: "custom", conferenceAccountId, customVideoLink };
  }
  return conferenceAccountId
    ? { providerId, conferenceAccountId }
    : { providerId };
}

export function conferencingProviderForAccount(
  settings: CalendarConferencingSettings | undefined,
  accountId: string | undefined,
): "meet" | "zoom" | null {
  const resolved = conferencingDefaultForAccount(settings, accountId);
  return resolved && resolved.providerId !== "custom"
    ? resolved.providerId
    : null;
}
