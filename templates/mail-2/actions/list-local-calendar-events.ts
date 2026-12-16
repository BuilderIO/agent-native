import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { listLocalCalendarEvents } from "../server/lib/local-calendar-events.js";

export default defineAction({
  description:
    "List fictional local calendar events stored in this user's app state. This action never reads Google Calendar or any other provider.",
  schema: z.object({}),
  http: { method: "GET" },
  agentTool: true,
  mcpTool: false,
  persistInBrowser: false,
  run: async () => {
    if (!getRequestUserEmail()) {
      fail("Sign in to view local calendar events.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }

    return { events: await listLocalCalendarEvents() };
  },
});
