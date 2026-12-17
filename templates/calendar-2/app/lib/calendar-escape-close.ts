export type CalendarEscapeAction = "close" | "ignore";

export function calendarEscapeAction(input: {
  listOpen?: boolean;
  saving?: boolean;
}): CalendarEscapeAction {
  if (input.saving || input.listOpen) return "ignore";
  return "close";
}
