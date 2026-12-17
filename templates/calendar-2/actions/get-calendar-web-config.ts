import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { currentPushAvailability } from "../server/google-push-availability.js";
import { readCalendarRemoteConfigFromEnv } from "../shared/calendar-remote-config.js";

/**
 * Read the deployment's Calendar remote configuration: the minimum web-version
 * gate and the two poll intervals. This is a plain deployment read (no provider
 * or account call) resolved from the environment, so the client consumes it
 * through the shared action surface instead of fetching a static file, and the
 * app mount path is handled by the action client.
 */
export default defineAction({
  description:
    "Read the remote Calendar web configuration (minimum web version, poll intervals, and whether Google push notices can reach this deployment).",
  schema: z.object({}),
  http: { method: "GET" },
  readOnly: true,
  requiresAuth: false,
  mcpTool: false, // reads in-app client runtime config
  run: async () => ({
    ...readCalendarRemoteConfigFromEnv(process.env),
    googlePush: currentPushAvailability().kind === "available",
  }),
});
