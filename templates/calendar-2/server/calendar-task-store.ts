import { randomUUID } from "node:crypto";

import { fail } from "@agent-native/core/action";
import { and, desc, eq } from "drizzle-orm";

import type {
  CalendarTask,
  CalendarTaskWrite,
} from "../shared/calendar-tasks.js";
import { ensureCalendarStudioDatabase, getDb, schema } from "./db/index.js";

const tasks = schema.calendarTasks;
const taskFields = {
  id: tasks.id,
  title: tasks.title,
  details: tasks.details,
  dueDate: tasks.dueDate,
  completed: tasks.completed,
};

export async function listCalendarTasks(
  ownerEmail: string,
): Promise<CalendarTask[]> {
  await ensureCalendarStudioDatabase();
  const db = await getDb();
  return db
    .select(taskFields)
    .from(tasks)
    .where(eq(tasks.ownerEmail, ownerEmail))
    .orderBy(desc(tasks.createdAt), desc(tasks.id));
}

export async function writeCalendarTask(
  ownerEmail: string,
  write: CalendarTaskWrite,
): Promise<CalendarTask> {
  await ensureCalendarStudioDatabase();
  const db = await getDb();
  if (write.operation === "create") {
    const [task] = await db
      .insert(tasks)
      .values({
        id: randomUUID(),
        ownerEmail,
        title: write.title,
        details: write.details,
        dueDate: write.dueDate,
      })
      .returning(taskFields);
    if (!task) throw new Error("Calendar task was not created.");
    return task;
  }

  const [task] = await db
    .update(tasks)
    .set({ completed: write.completed })
    .where(and(eq(tasks.ownerEmail, ownerEmail), eq(tasks.id, write.id)))
    .returning(taskFields);
  if (!task) fail("Task not found.", { statusCode: 404 });
  return task;
}
