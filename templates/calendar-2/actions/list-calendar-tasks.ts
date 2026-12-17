import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import { listCalendarTasks } from "../server/calendar-task-store.js";
import { calendarTaskSchema } from "../shared/calendar-tasks.js";

export default defineAction({
  description: "List the signed-in person's tasks in Calendar.",
  schema: z.object({}),
  outputSchema: z.object({ tasks: z.array(calendarTaskSchema) }),
  http: { method: "GET" },
  readOnly: true,
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: async (_, ctx) => ({
    tasks: await listCalendarTasks(requireUserEmail(ctx?.userEmail)),
  }),
});
