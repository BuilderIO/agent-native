import { sonnerToast } from "@/components/ui/sonner";

export const CALENDAR_OFFLINE_SAVE_TOAST_ID = "calendar-offline-save";

export function warnCalendarOfflineSave(title: string, message: string): void {
  sonnerToast.warning(title, {
    id: CALENDAR_OFFLINE_SAVE_TOAST_ID,
    description: message,
  });
}
