import { defineAction } from "@agent-native/core/action";
import { readAppState } from "@agent-native/core/application-state";
import { z } from "zod";

import {
  CALENDAR_VISIBILITY_APP_STATE_KEY,
  sanitizeCalendarVisibility,
} from "../shared/calendar-visibility.js";

const outputSchema = z.object({
  hiddenCalendarIds: z.array(z.string()),
});

export default defineAction({
  description:
    "Read which calendars are hidden in the Calendar rail. Returns the hidden calendar ids.",
  schema: z.object({}),
  outputSchema,
  readOnly: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: async () =>
    sanitizeCalendarVisibility(
      await readAppState(CALENDAR_VISIBILITY_APP_STATE_KEY),
    ),
});
