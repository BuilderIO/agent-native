import { defineAction } from "@agent-native/core/action";
import { getUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";

const GOOGLE_CALENDAR_OFFER_STATE_KEY =
  "calendar-2-google-calendar-connect-offer";

export default defineAction({
  description:
    "Read whether the current user dismissed Calendar's optional Google Calendar connection offer.",
  schema: z.object({}),
  http: { method: "GET" },
  readOnly: true,
  mcpTool: false, // reads in-app onboarding banner state
  run: async (_args, ctx) => {
    const userEmail = requireUserEmail(ctx?.userEmail);
    const state = await getUserSetting(
      userEmail,
      GOOGLE_CALENDAR_OFFER_STATE_KEY,
    );
    return { dismissed: state?.dismissed === true };
  },
});
