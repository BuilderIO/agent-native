import type { EditTarget } from "@/components/calendar-event-helpers";

export function createEntryKeepsOpenDraft(target: EditTarget): boolean {
  return target?.mode === "create";
}
