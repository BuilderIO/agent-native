import { sonnerToast } from "@/components/ui/sonner";
import {
  calendarSnapshotFileSchema,
  calendarSnapshotForExport,
  calendarSnapshotsForExport,
} from "@shared/calendar-snapshot-export";
import type { CalendarEvent } from "@shared/types";

import { callInteractiveAction as callAction } from "@/lib/calendar-action-hooks";

// Saves an exported file the action returned, and only while the selection that
// asked for it is still the current one.
export function saveCalendarFile({
  file,
  ownerEmail,
  isCurrent,
}: {
  file: unknown;
  ownerEmail: string;
  isCurrent: () => boolean;
}): void {
  if (!isCurrent()) return;
  // A malformed response is an error the caller reports, not an empty export.
  const saved = calendarSnapshotFileSchema.parse(file);
  if (saved.ownerEmail !== ownerEmail.trim().toLowerCase()) return;
  const url = URL.createObjectURL(
    new Blob([saved.content], { type: saved.contentType }),
  );
  try {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = saved.filename;
    document.body.append(anchor);
    try {
      anchor.click();
    } finally {
      anchor.remove();
    }
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function downloadCalendarSnapshot({
  event,
  ownerEmail,
  isCurrent,
  errorMessage,
}: {
  event: CalendarEvent;
  ownerEmail: string;
  isCurrent: () => boolean;
  errorMessage: string;
}): Promise<void> {
  const snapshot = calendarSnapshotForExport(event);
  if (!snapshot || !isCurrent()) return;
  try {
    const response = await callAction(
      "export-calendar-snapshot",
      { snapshot },
      { method: "POST" },
    );
    saveCalendarFile({ file: response, ownerEmail, isCurrent });
  } catch {
    if (isCurrent()) sonnerToast.error(errorMessage);
  }
}

/**
 * Exports the current selection as one file holding every selected event. If any selected event
 * cannot be described by the file, nothing is downloaded, so a partial selection never exports.
 */
export async function downloadCalendarSnapshots({
  events,
  ownerEmail,
  isCurrent,
  errorMessage,
}: {
  events: readonly CalendarEvent[];
  ownerEmail: string;
  isCurrent: () => boolean;
  errorMessage: string;
}): Promise<void> {
  const snapshots = calendarSnapshotsForExport(events);
  if (!snapshots || !isCurrent()) return;
  try {
    const response = await callAction(
      "export-calendar-snapshots",
      { snapshots },
      { method: "POST" },
    );
    saveCalendarFile({ file: response, ownerEmail, isCurrent });
  } catch {
    if (isCurrent()) sonnerToast.error(errorMessage);
  }
}
