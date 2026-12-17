export interface CalendarAgentDraft {
  title?: string;
  startAt: string;
  endAt: string;
  allDay?: boolean;
  attendees?: string[];
  location?: string;
  description?: string;
  calendarId?: string;
  approval?: CalendarDraftReviewRef & { summary: string };
}

export interface CalendarDraftReviewRef {
  reviewId: string;
  threadId: string;
}

export type CalendarDraftWrite = {
  action: "create-event" | "manage-event" | "invite-event-participants";
  args: unknown;
};

export interface CalendarDraftReview extends CalendarDraftReviewRef {
  draft: CalendarAgentDraft;
  summary: string;
  operations: CalendarDraftWrite[];
}
