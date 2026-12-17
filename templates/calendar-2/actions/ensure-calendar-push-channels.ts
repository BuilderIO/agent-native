import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import { decodeGoogleCalendarId } from "../server/google-calendar-contract.js";
import { ensurePushChannels } from "../server/google-push-channels.js";
import {
  currentPushAvailability,
  googlePushChannelProvider,
  sqlPushChannelStore,
} from "../server/google-push-runtime.js";

const calendarStateSchema = z.object({
  calendarId: z.string(),
  status: z.enum(["active", "failed", "skipped"]),
  errorCode: z
    .enum([
      "watch_not_supported",
      "watch_forbidden",
      "watch_rejected",
      "watch_rate_limited",
      "connection_unavailable",
      "watch_failed",
    ])
    .optional(),
  expiresAt: z.number().optional(),
});

/**
 * The open calendar calls this once its first event read lands, and again when a channel nears
 * renewal. It opens or renews the Google push channel for each visible Google calendar, so edits
 * made in Google reach the view without waiting for a focus refetch. A deploy that cannot receive
 * webhooks answers "unavailable" without any provider call, and the view keeps its normal refresh.
 */
export default defineAction({
  description:
    "Open or renew Google Calendar push channels for the visible Google calendars, so external edits reach the open view. Returns whether push is healthy and when to check again.",
  schema: z.object({
    calendarIds: z
      .array(z.string().min(1).max(2_000))
      .max(100)
      .describe("App ids of the visible Google calendars."),
  }),
  outputSchema: z.object({
    state: z.enum(["unavailable", "active", "partial", "failed"]),
    reason: z.enum(["disabled", "no_public_url", "not_https"]).optional(),
    healthy: z.boolean(),
    calendars: z.array(calendarStateSchema),
    nextCheckAt: z.number().nullable(),
  }),
  http: { method: "POST" },
  toolCallable: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: true,
  },
  mcpTool: false, // maintenance tooling that registers Google Calendar push channels
  run: async ({ calendarIds }, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    const calendars = [...new Set(calendarIds)].flatMap((calendarId) => {
      const ref = decodeGoogleCalendarId(calendarId);
      return ref ? [{ calendarId, connectionId: ref.connectionId }] : [];
    });
    return withCallerOrgContext(ownerEmail, () =>
      ensurePushChannels({
        ownerEmail,
        calendars,
        availability: currentPushAvailability(),
        store: sqlPushChannelStore,
        provider: googlePushChannelProvider,
      }),
    );
  },
});
