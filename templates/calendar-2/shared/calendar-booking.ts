import { z } from "zod";

import {
  schedulingBookingQuestionsSchema,
  schedulingLinkRecordSchema,
  schedulingWindowsSchema,
  type SchedulingBookingQuestion,
} from "./calendar-scheduling.js";

export const bookingQuestionAnswersRecordSchema = z.record(
  z.string().min(1).max(120),
  z.string().max(1000),
);

export type BookingQuestionAnswerRecord = z.infer<
  typeof bookingQuestionAnswersRecordSchema
>;

export type BookingQuestionResponse = {
  questionId: string;
  questionTitle: string;
  answer: string;
};

export function validateBookingQuestionAnswers(
  questions: readonly SchedulingBookingQuestion[],
  values: BookingQuestionAnswerRecord,
): BookingQuestionResponse[] | null {
  const enabledQuestions = questions.filter((question) => question.enabled);
  if (
    Object.keys(values).some((id) => !enabledQuestions.some((q) => q.id === id))
  ) {
    return null;
  }

  const responses: BookingQuestionResponse[] = [];
  for (const question of enabledQuestions) {
    const answer = values[question.id]?.trim() ?? "";
    if (question.required && !answer) return null;
    if (answer) {
      responses.push({
        questionId: question.id,
        questionTitle: question.title,
        answer,
      });
    }
  }
  return responses;
}

export const guestBookingPhoneSchema = z
  .string()
  .trim()
  .min(5)
  .max(50)
  .regex(/^\+?[0-9(). -]+$/u)
  .refine((value) => {
    const digits = value.match(/\d/gu)?.length ?? 0;
    return digits >= 5 && digits <= 20;
  });

export const guestBookingInputSchema = z
  .object({
    startAt: z
      .string()
      .datetime()
      .describe("The selected available start time."),
    guestName: z
      .string()
      .trim()
      .min(1, "Enter your name.")
      .max(120, "Name must be 120 characters or fewer."),
    guestEmail: z
      .string()
      .trim()
      .email("Enter a valid email address.")
      .max(254, "Email address is too long."),
    guestPhone: z.string().max(100).optional(),
    bookingToken: z
      .string()
      .regex(/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/)
      .optional(),
    bookingQuestionAnswers: bookingQuestionAnswersRecordSchema.optional(),
  })
  .strict();

export const publicBookingManagementTokenSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{43}$/);

export const guestBookingChangeReasonSchema = z
  .string()
  .trim()
  .max(1000)
  .optional();

export const publicBookingManagementActionSchema = z.discriminatedUnion(
  "intent",
  [
    z.object({ intent: z.literal("load") }).strict(),
    z
      .object({
        intent: z.literal("cancel"),
        reason: guestBookingChangeReasonSchema,
      })
      .strict(),
    z
      .object({
        intent: z.literal("reschedule"),
        startAt: z.string().datetime(),
        reason: guestBookingChangeReasonSchema,
      })
      .strict(),
  ],
);

export const publicSchedulingLinkSchema = z
  .object({
    id: z.string().min(1),
    slug: z.string().min(1),
    title: z.string(),
    availabilityType: z.enum(["one_off", "recurring"]),
    durationMinutes: z.number().int().positive(),
    minimumNoticeMinutes: z.number().int().min(0).nullable(),
    maximumWindowDays: z.number().int().min(1).nullable(),
    singleUse: z.boolean(),
    phoneCall: z.boolean().optional(),
    avoidConflicts: z.boolean().optional(),
    bookingQuestions: schedulingBookingQuestionsSchema,
    timeZone: z.string().min(1),
    oneOffStartAt: z.string().datetime().nullable(),
    oneOffEndAt: z.string().datetime().nullable(),
    expiresAt: z.string().datetime().nullable(),
    weeklyAvailability: schedulingWindowsSchema,
    description: z.string(),
    location: z.string(),
  })
  .strict();

export type GuestBookingInput = z.infer<typeof guestBookingInputSchema>;
export type PublicBookingManagementAction = z.infer<
  typeof publicBookingManagementActionSchema
>;
export type PublicSchedulingLink = z.infer<typeof publicSchedulingLinkSchema>;
export type SchedulingSlot = { startAt: string; endAt: string };

export function toPublicSchedulingLink(
  link: z.infer<typeof schedulingLinkRecordSchema>,
): PublicSchedulingLink {
  return publicSchedulingLinkSchema.parse({
    id: link.id,
    slug: link.slug,
    title: link.title,
    availabilityType: link.availabilityType,
    durationMinutes: link.durationMinutes,
    minimumNoticeMinutes: link.minimumNoticeMinutes,
    maximumWindowDays: link.maximumWindowDays,
    singleUse: link.singleUse,
    phoneCall: link.phoneCall,
    avoidConflicts: link.avoidConflicts ?? true,
    bookingQuestions: link.bookingQuestions,
    timeZone: link.timeZone,
    oneOffStartAt: link.oneOffStartAt,
    oneOffEndAt: link.oneOffEndAt,
    expiresAt: link.expiresAt,
    weeklyAvailability: link.weeklyAvailability,
    description: link.description,
    location: link.location,
  });
}
