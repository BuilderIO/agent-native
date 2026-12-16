import { z } from "zod";

export const MAIL_VACATION_MESSAGE_MAX = 8_000;

const epochMs = z.number().int().nonnegative().nullable();

export const mailVacationSettingsSchema = z
  .object({
    enabled: z.boolean(),
    message: z.string().max(MAIL_VACATION_MESSAGE_MAX),
    restrictToContacts: z.boolean(),
    startTime: epochMs.describe("First moment replies are sent, epoch ms."),
    endTime: epochMs.describe("Moment replies stop, epoch ms."),
  })
  .strict();

export type MailVacationSettings = z.infer<typeof mailVacationSettingsSchema>;

export const mailVacationAccountSchema = z
  .object({ accountEmail: z.string().email() })
  .strict();

export function isMailVacationRangeValid(
  startTime: number | null,
  endTime: number | null,
): boolean {
  return startTime === null || endTime === null || endTime > startTime;
}
