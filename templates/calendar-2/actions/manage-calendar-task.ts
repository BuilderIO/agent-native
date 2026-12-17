import { defineAction } from "@agent-native/core/action";
import { buildDeepLink } from "@agent-native/core/server";

import { requireUserEmail } from "../server/calendar-store.js";
import { writeCalendarTask } from "../server/calendar-task-store.js";
import {
  calendarTaskSchema,
  calendarTaskWriteSchema,
} from "../shared/calendar-tasks.js";

export default defineAction({
  description: "Create, complete, or reopen a task in Calendar.",
  schema: calendarTaskWriteSchema,
  outputSchema: calendarTaskSchema,
  userTurn: "direct",
  needsApproval: () => false,
  retrySafe: ({ operation }) => operation === "set-completed",
  link: () => ({
    url: buildDeepLink({ app: "calendar-2", view: "tasks", to: "/tasks" }),
    label: "Open Tasks in Calendar",
    view: "tasks",
  }),
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: (write, ctx) =>
    writeCalendarTask(requireUserEmail(ctx?.userEmail), write),
});
