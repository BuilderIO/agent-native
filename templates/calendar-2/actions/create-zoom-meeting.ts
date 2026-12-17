// guard:allow-result-contract - returns a standalone Zoom meeting joinUrl to attach to an event rather than a standalone app route
import { defineAction, fail } from "@agent-native/core/action";
import {
  createProviderApiRuntime,
  type ProviderApiId,
} from "@agent-native/core/provider-api";
import { getCredentialContext } from "@agent-native/core/server";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import { isSafeConferenceUrl } from "../shared/conference-links.js";
import { isKnownTimeZone } from "../shared/zoned-wall-time.js";

const providerRuntime = createProviderApiRuntime({
  appId: "calendar-2",
  providerIds: ["zoom"],
  getCredentialContext,
});

export default defineAction({
  description:
    "Create a Zoom meeting on the signed-in user's connected Zoom account and return its join link. The link is not attached to any event.",
  schema: z.object({
    title: z.string().trim().max(200).optional(),
    start: z.string().datetime({ offset: true }).optional(),
    durationMinutes: z.number().int().min(1).max(1440).optional(),
    timeZone: z
      .string()
      .trim()
      .max(100)
      .refine((value) => isKnownTimeZone(value), {
        message: "Use a valid IANA time zone.",
      })
      .optional(),
  }),
  outputSchema: z.object({
    joinUrl: z.string().url(),
    meetingId: z.string(),
    passcode: z.string().optional(),
  }),
  http: { method: "POST" },
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: true,
  },
  mcpTool: false, // in-app event composer helper for Zoom links
  run: async (args, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    const { accessToken } = await withCallerOrgContext(ownerEmail, () =>
      providerRuntime.resolveOAuthAccessToken({
        // Zoom is a custom provider the runtime resolves by string id; the shared
        // built-in catalog type has not caught up with it yet.
        provider: "zoom" as ProviderApiId,
      }),
    );
    const response = await fetch("https://api.zoom.us/v2/users/me/meetings", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        topic: args.title || undefined,
        type: 2,
        start_time: args.start,
        duration: args.durationMinutes,
        timezone: args.timeZone,
      }),
      signal: AbortSignal.timeout(15000),
    });
    const body = (await response.json().catch(() => null)) as {
      id?: number | string;
      join_url?: string;
      password?: string;
    } | null;
    if (
      !response.ok ||
      !body?.join_url ||
      !isSafeConferenceUrl(body.join_url) ||
      body.id == null
    ) {
      fail("Zoom did not create the meeting.", {
        errorCode: "zoom_meeting_create_failed",
        statusCode:
          response.status === 401 ? 401 : response.status === 429 ? 429 : 502,
      });
    }
    return {
      joinUrl: body.join_url,
      meetingId: String(body.id),
      ...(body.password ? { passcode: body.password } : {}),
    };
  },
});
