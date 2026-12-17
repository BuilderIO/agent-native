import { isCalendarLabEnabled } from "@shared/calendar-labs";

/**
 * Secondary features outside the daily-driver core (see `scope/calendar-2.md`). Each stays
 * built, with its actions and agent tools intact, while its UI entry points stay hidden until
 * the user enables the matching Lab in Settings › Labs.
 */
export const calendarLabs = {
  /** Scheduling links: the sidebar Scheduling row, its manager pane, create-link commands. */
  get schedulingLinks(): boolean {
    return isCalendarLabEnabled("schedulingLinks");
  },
  /** What's new and Support & feedback: Help menu rows, the feedback palette command and G F. */
  get whatsNewAndFeedback(): boolean {
    return isCalendarLabEnabled("whatsNewAndFeedback");
  },
};
