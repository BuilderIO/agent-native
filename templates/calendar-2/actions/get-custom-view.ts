import {
  customViewIdSchema,
  customViewItemIds,
} from "@agent-native/toolkit/app/house/custom-views";
import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { calendarCustomViews } from "../server/calendar-custom-views.js";
import { requireUserEmail } from "../server/calendar-store.js";

const outputSchema = z.object({
  view: z
    .object({
      title: z.string(),
      eventIds: z.array(z.string()),
    })
    .nullable(),
});

export type CalendarCustomViewResult = z.infer<typeof outputSchema>;

export default defineAction({
  description: "Read the signed-in viewer's Calendar Custom View.",
  schema: z.object({ viewId: customViewIdSchema }),
  outputSchema,
  http: { method: "GET" },
  readOnly: true,
  agentTool: false,
  mcpTool: false,
  run: async ({ viewId }, ctx): Promise<CalendarCustomViewResult> => {
    requireUserEmail(ctx?.userEmail);
    const result = await calendarCustomViews.read(viewId);
    if (result.status !== "ok") return { view: null };
    return {
      view: {
        title: result.view.title,
        eventIds: customViewItemIds(result.view),
      },
    };
  },
});
