import { z } from "zod";

export const CALENDAR_TASKS_RESOURCE = "calendar-tasks";

export const calendarTaskWriteSchema = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("create"),
    title: z.string().trim().min(1).max(200),
    details: z.string().trim().max(2000),
    dueDate: z.iso.date().nullable(),
  }),
  z.object({
    operation: z.literal("set-completed"),
    id: z.uuid(),
    completed: z.boolean(),
  }),
]);

export type CalendarTaskWrite = z.infer<typeof calendarTaskWriteSchema>;

export const calendarTaskSchema = z.strictObject({
  id: z.uuid(),
  title: z.string(),
  details: z.string(),
  dueDate: z.iso.date().nullable(),
  completed: z.boolean(),
});

export type CalendarTask = z.infer<typeof calendarTaskSchema>;

export function calendarTasksPage(pathname: string): "list" | "create" | null {
  const path = pathname.replace(/\/$/, "");
  if (path === "/tasks") return "list";
  if (path === "/tasks/new") return "create";
  return null;
}
