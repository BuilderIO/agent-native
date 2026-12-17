import { defineAction } from "@agent-native/core/action";
import { mutateUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import {
  CALENDAR_FEEDBACK_HISTORY_LIMIT,
  CALENDAR_FEEDBACK_MESSAGE_MAX_LENGTH,
  CALENDAR_FEEDBACK_SETTING_KEY,
  type CalendarFeedbackEntry,
} from "../shared/calendar-feedback.js";

function readStoredEntries(
  current: Record<string, unknown> | null,
): CalendarFeedbackEntry[] {
  const entries = current?.entries;
  if (!Array.isArray(entries)) return [];
  return entries.filter(
    (entry): entry is CalendarFeedbackEntry =>
      typeof entry === "object" &&
      entry !== null &&
      typeof (entry as CalendarFeedbackEntry).message === "string" &&
      typeof (entry as CalendarFeedbackEntry).submittedAt === "string",
  );
}

export default defineAction({
  description:
    "Record a piece of product feedback from the current user. Stored locally for the signed-in account; no external service is contacted.",
  schema: z
    .object({
      message: z
        .string()
        .trim()
        .min(1)
        .max(CALENDAR_FEEDBACK_MESSAGE_MAX_LENGTH)
        .describe("The feedback text the user typed."),
    })
    .strict(),
  outputSchema: z
    .object({
      ok: z.literal(true).describe("True when the note was stored."),
      submittedAt: z
        .string()
        .describe("ISO timestamp recorded with the stored note."),
    })
    .strict(),
  http: { method: "POST" },
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  mcpTool: false, // submits in-app feedback dialog form
  run: async (args, ctx) => {
    const userEmail = requireUserEmail(ctx?.userEmail);
    const entry: CalendarFeedbackEntry = {
      message: args.message.trim(),
      submittedAt: new Date().toISOString(),
    };
    await mutateUserSetting(
      userEmail,
      CALENDAR_FEEDBACK_SETTING_KEY,
      (current) => ({
        entries: [...readStoredEntries(current), entry].slice(
          -CALENDAR_FEEDBACK_HISTORY_LIMIT,
        ),
      }),
    );
    return { ok: true as const, submittedAt: entry.submittedAt };
  },
});
