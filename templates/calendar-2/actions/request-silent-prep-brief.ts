import { defineAction, fail } from "@agent-native/core/action";
import { z } from "zod";

import {
  canonicalEventId,
  getCalendarEvent,
} from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import { getGoogleCalendarEventOrNull } from "../server/google-calendar.js";
import {
  listSilentPrepBots,
  requireSilentPrepBot,
} from "../server/silent-prep-bot.js";
import { beginSilentPrepBrief } from "../server/silent-prep-brief-store.js";
import { isCancelledEvent } from "../shared/event-status.js";
import {
  buildSilentPrepPrompt,
  silentPrepBotHandleSchema,
  silentPrepEventIdSchema,
  silentPrepRequestSchema,
} from "../shared/silent-prep-bot.js";

export default defineAction({
  description:
    "Start or refresh a private prep brief for an accessible saved Calendar event. Returns the request ID and prepared context for the agent to write and save exactly three bullets.",
  schema: z.object({
    eventId: silentPrepEventIdSchema,
    botHandle: silentPrepBotHandleSchema
      .default("@stevie")
      .describe(
        "Built-in or custom bot handle from get-silent-prep-bots. Defaults to @stevie.",
      ),
  }),
  outputSchema: silentPrepRequestSchema,
  persistInChatHistory: false,
  mcpTool: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  audit: { recordInputs: false },
  run: async ({ eventId, botHandle }, ctx) => {
    const owner = await requireSilentPrepBot(ctx);
    const { bots } = await listSilentPrepBots(owner.ownerEmail);
    const bot = bots.find(({ handle }) => handle === botHandle);
    if (!bot) {
      fail("Choose a bot from your Calendar prep bot list.", {
        errorCode: "silent_prep_bot_not_found",
        statusCode: 404,
      });
    }
    const event = await withCallerOrgContext(owner.ownerEmail, async () => {
      const id = await canonicalEventId(owner.ownerEmail, eventId);
      return id.startsWith("gcal_event_")
        ? getGoogleCalendarEventOrNull({ eventId: id })
        : getCalendarEvent({ ownerEmail: owner.ownerEmail, eventId: id });
    });
    if (
      !event ||
      isCancelledEvent(event) ||
      event.accessRole === "freeBusyReader"
    ) {
      fail("Choose an accessible saved Calendar event for a prep brief.", {
        errorCode: "silent_prep_event_not_found",
        statusCode: 404,
      });
    }
    const request = await beginSilentPrepBrief(
      { ...owner, eventId: event.id },
      bot,
    );
    return {
      ...request,
      prompt: buildSilentPrepPrompt(event, bot, request.requestId),
    };
  },
});
