import { z } from "zod";

export const CALENDAR_USERNAME_KEY = "calendar-2-username";
export const CALENDAR_USERNAME_CLAIM_PREFIX = "calendar-2-username-claim:";
export const CALENDAR_USER_SETTING_PREFIX = "calendar-2-";

export const calendarUsernameSchema = z
  .string()
  .min(2)
  .max(32)
  .regex(/^[A-Za-z0-9_-]+$/)
  .regex(/[A-Za-z]/);

export function calendarUsernameClaimKey(username: string): string {
  return `${CALENDAR_USERNAME_CLAIM_PREFIX}${username.toLowerCase()}`;
}

/** A starting username taken from the email's local part; never claimed until the user saves it. */
export function suggestCalendarUsername(email: string): string {
  const local = (email.split("@")[0] ?? "").replace(/[^A-Za-z0-9_-]/g, "");
  return calendarUsernameSchema.safeParse(local).success ? local : "";
}
