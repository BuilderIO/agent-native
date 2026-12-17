/**
 * Shared feedback contract for the Send feedback flow. Kept in `shared/` so
 * the client dialog and the server action agree on one message bound and one
 * setting key.
 */
export const CALENDAR_FEEDBACK_SETTING_KEY = "calendar_feedback";

/** Keep the stored history bounded; newest entries are kept. */
export const CALENDAR_FEEDBACK_HISTORY_LIMIT = 50;

export const CALENDAR_FEEDBACK_MESSAGE_MAX_LENGTH = 4000;

export interface CalendarFeedbackEntry {
  message: string;
  submittedAt: string;
}
