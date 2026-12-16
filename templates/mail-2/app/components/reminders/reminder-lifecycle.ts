export type ReminderReplyRule = "if-no-reply" | "regardless";

export interface ReminderScheduleInput {
  scheduledAt: string | null;
  keepUntilRemoved: boolean;
  replyRule: ReminderReplyRule;
}
