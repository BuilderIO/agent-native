import { defineAppConfigSection } from "@agent-native/core/app-config";
import { z } from "zod";

/** true pauses, "foreground-only" admits verified interactive work, false allows all. Unknown values pause. */
export function parseGooglePauseMode(
  value: unknown,
): boolean | "foreground-only" {
  if (value === false) return false;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (normalized === "foreground-only") return "foreground-only";
    if (normalized === "false") return false;
  }
  return true;
}

/**
 * Calendar's server-only configuration. Readers import this module, so the
 * section is registered before its first read no matter which plugin loads first.
 */
export const calendarConfig = defineAppConfigSection(
  "calendar",
  z.object({
    googlePaused: z
      .unknown()
      .transform(parseGooglePauseMode)
      .catch(true)
      .default(false)
      .meta({
        env: "GOOGLE_CALENDAR_PAUSED",
        envParse: parseGooglePauseMode,
        doc: "Calendar provider mode: true or paused blocks all requests; foreground-only permits verified browser actions and live chat tools; false enables normal requests. Unknown values pause requests.",
      }),
    placesApiKey: z.string().min(1).optional().meta({
      env: "GOOGLE_PLACES_API_KEY",
      doc: "Google Places API (New) key used server-side for event location suggestions. Stays on the server; the browser only sees the suggestions.",
    }),
  }),
);

declare module "@agent-native/core/server" {
  interface AppConfigSections {
    calendar: typeof calendarConfig.schema;
  }
}
