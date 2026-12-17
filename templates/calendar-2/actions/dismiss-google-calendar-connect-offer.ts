import { defineAction } from "@agent-native/core/action";
import { putUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";

const GOOGLE_CALENDAR_OFFER_STATE_KEY =
  "calendar-2-google-calendar-connect-offer";

export default defineAction({
  description:
    "Agent-only: no browser control. Dismiss Calendar's optional Google Calendar connection offer for the current user. The reference answers this state with a blocking dialog that has no dismiss, so this is not one of the app's controls; an agent may still save the preference on the user's behalf.",
  schema: z.object({}),
  http: { method: "POST" },
  retrySafe: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  mcpTool: false, // updates in-app onboarding banner state
  run: async (_args, ctx) => {
    await putUserSetting(
      requireUserEmail(ctx?.userEmail),
      GOOGLE_CALENDAR_OFFER_STATE_KEY,
      { dismissed: true },
    );
    return { dismissed: true };
  },
});
