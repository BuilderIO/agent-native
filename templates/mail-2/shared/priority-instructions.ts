import { z } from "zod";

export const PRIORITY_INSTRUCTIONS_MAX_LENGTH = 4000;

export const priorityFeedbackSchema = z
  .array(
    z.object({
      threadId: z.string().min(1).max(256),
      signal: z.enum([
        "higher",
        "lower",
        "archive_without_open",
        "replied",
        "opened",
      ]),
      note: z.string().max(500).optional(),
      recordedAt: z.string().datetime(),
    }),
  )
  .max(100);

export function formatPriorityFeedback(value: unknown): string {
  const feedback = priorityFeedbackSchema.parse(value ?? []);
  return feedback
    .filter(({ signal }) => signal !== "opened")
    .slice(-30)
    .map(
      ({ signal, note }) => `${signal}${note ? `: ${note.slice(0, 240)}` : ""}`,
    )
    .join("\n");
}
