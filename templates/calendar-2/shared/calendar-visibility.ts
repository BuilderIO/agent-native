import { z } from "zod";

export const calendarVisibilityUpdateSchema = z
  .object({
    calendarId: z.string().trim().min(1).max(2048),
    visible: z.boolean(),
  })
  .strict();
export const calendarVisibilityBatchSchema = z
  .array(calendarVisibilityUpdateSchema)
  .min(1)
  .max(500)
  .refine(
    (updates) =>
      new Set(updates.map(({ calendarId }) => calendarId)).size ===
      updates.length,
    { message: "Calendar IDs must be unique." },
  );
export type CalendarVisibilityUpdate = z.infer<
  typeof calendarVisibilityUpdateSchema
>;
export function effectiveCalendarVisibility(
  calendarId: string,
  fallback: boolean,
  preferences: CalendarVisibilityUpdate[],
): boolean {
  return (
    preferences.find((item) => item.calendarId === calendarId)?.visible ??
    fallback
  );
}
