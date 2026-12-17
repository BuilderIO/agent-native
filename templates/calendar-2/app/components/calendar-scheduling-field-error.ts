import type { ZodError } from "zod";

/**
 * Turns a schema rejection on the scheduling-link form into copy a person can act on.
 *
 * The form used to render `issues[0].message` straight into the error slot, which surfaces
 * the schema library's own defaults ("Number must be greater than or equal to 5", "String
 * must contain at least 1 character(s)") — developer text that names neither the field nor
 * the next step. This keeps the field name and the catalog sentence instead, and leaves the
 * raw issue for the console so the detail is not lost to whoever debugs it.
 *
 * Fields without a label fall back to the catalog sentence alone, so nothing raw can render.
 */
export type SchedulingFieldErrorTranslate = (
  key: string,
  options?: { defaultValue?: string },
) => string;

const FIELD_LABEL_KEYS: Record<string, string> = {
  title: "calendarStudio.scheduling.title",
  durationMinutes: "calendarStudio.scheduling.duration",
  minimumNoticeMinutes: "calendarStudio.scheduling.minimumNotice",
  maximumWindowDays: "calendarStudio.scheduling.bookingWindow",
  timeZone: "calendarStudio.timeZone",
  oneOffStartAt: "calendarStudio.scheduling.startTime",
  oneOffStart: "calendarStudio.scheduling.startTime",
  oneOffEnd: "calendarStudio.scheduling.endTime",
  expiresAt: "calendarStudio.scheduling.expiration",
  description: "calendarStudio.scheduling.description",
  location: "calendarStudio.scheduling.location",
  meetingUrl: "calendarStudio.scheduling.meetingUrl",
  bookingQuestions: "calendarStudio.scheduling.bookingQuestions",
};

export function schedulingFieldError(
  error: ZodError,
  t: SchedulingFieldErrorTranslate,
): string {
  const issue = error.issues[0];
  const base = t("calendarStudio.scheduling.fieldError", {
    defaultValue: "Check the schedule details.",
  });
  if (!issue) return base;

  if (typeof console !== "undefined" && typeof console.warn === "function") {
    console.warn("Scheduling link rejected by its schema.", {
      path: issue.path,
      code: issue.code,
      message: issue.message,
    });
  }

  const field = issue.path.length > 0 ? String(issue.path[0]) : "";
  const labelKey = field ? FIELD_LABEL_KEYS[field] : undefined;
  if (!labelKey) return base;
  const label = t(labelKey, { defaultValue: "" });
  return label ? `${base} (${label})` : base;
}
