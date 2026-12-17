import { z } from "zod";

import { isSafeConferenceUrl } from "./conference-links.js";

const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a 24-hour time such as 09:30.");

export const schedulingWeekdaySchema = z.number().int().min(0).max(6);

export const schedulingWindowSchema = z
  .object({
    weekday: schedulingWeekdaySchema.describe(
      "Weekday number where Sunday is 0 and Saturday is 6.",
    ),
    startTime: timeSchema.describe("Availability start in 24-hour local time."),
    endTime: timeSchema.describe("Availability end in 24-hour local time."),
  })
  .strict()
  .refine((window) => window.startTime < window.endTime, {
    message: "The end time must be later than the start time.",
    path: ["endTime"],
  });

export const schedulingWindowsSchema = z
  .array(schedulingWindowSchema)
  .max(21)
  .superRefine((windows, context) => {
    const ordered = [...windows].sort(
      (left, right) =>
        left.weekday - right.weekday ||
        left.startTime.localeCompare(right.startTime),
    );
    for (let index = 1; index < ordered.length; index += 1) {
      const previous = ordered[index - 1]!;
      const current = ordered[index]!;
      if (
        previous.weekday === current.weekday &&
        current.startTime < previous.endTime
      ) {
        context.addIssue({
          code: "custom",
          message: "Availability windows on the same day cannot overlap.",
          path: [index],
        });
      }
    }
  });

export const schedulingBookingQuestionSchema = z
  .object({
    id: z.string().trim().min(1).max(120),
    title: z.string().trim().min(1).max(200),
    placeholder: z.string().max(250).nullable().optional(),
    type: z.enum(["text", "textarea"]),
    required: z.boolean(),
    enabled: z.boolean(),
  })
  .strict();

export const schedulingBookingQuestionsSchema = z
  .array(schedulingBookingQuestionSchema)
  .superRefine((questions, context) => {
    const seen = new Set<string>();
    questions.forEach((question, index) => {
      if (seen.has(question.id)) {
        context.addIssue({
          code: "custom",
          message: "Booking question IDs must be unique.",
          path: [index, "id"],
        });
      }
      seen.add(question.id);
    });
  });

export const SCHEDULING_ALIAS_MAX_LENGTH = 32;
export const SCHEDULING_ALIAS_LENGTH_MESSAGE = `Alias must be between 1 and ${SCHEDULING_ALIAS_MAX_LENGTH} characters`;
export const SCHEDULING_ALIAS_CHARACTERS_MESSAGE =
  "Use letters, digits, hyphens or underscores for the alias.";
const schedulingAliasSchema = z
  .string()
  .trim()
  .min(1, SCHEDULING_ALIAS_LENGTH_MESSAGE)
  .max(SCHEDULING_ALIAS_MAX_LENGTH, SCHEDULING_ALIAS_LENGTH_MESSAGE)
  .regex(/^[A-Za-z0-9_-]*$/, SCHEDULING_ALIAS_CHARACTERS_MESSAGE);
export const schedulingProviderDestinationSchema = z
  .object({
    calendarId: z.string().trim().min(1).max(2048),
    conflictCalendarIds: z.array(z.string().trim().min(1).max(2048)),
    consent: z.literal(true),
  })
  .strict()
  .refine(
    (value) =>
      new Set(value.conflictCalendarIds).size ===
      value.conflictCalendarIds.length,
    {
      message: "Conflict calendars must be unique.",
    },
  );

const schedulingLinkFieldsObjectSchema = z
  .object({
    title: z.string().trim().min(1).max(120).describe("Name of this schedule."),
    slug: schedulingAliasSchema.describe(
      "Link alias: 1 to 32 letters, numbers, hyphens or underscores.",
    ),
    availabilityType: z
      .enum(["one_off", "recurring"])
      .describe('Availability type: "one_off" or "recurring".'),
    durationMinutes: z
      .number()
      .int()
      .min(5)
      .max(240)
      .describe("Length of each meeting in minutes."),
    minimumNoticeMinutes: z
      .number()
      .int()
      .min(0)
      .max(10080)
      .nullable()
      .optional()
      .describe(
        "Minimum minutes before a recipient may book; defaults to 60 on create, and null removes the notice.",
      ),
    maximumWindowDays: z
      .number()
      .int()
      .min(1)
      .max(365)
      .nullable()
      .optional()
      .describe(
        "Maximum days in advance a recipient may book; defaults to 30 for recurring links and no limit for one-off links, while null removes the limit.",
      ),
    bookingWindowExpanded: z
      .boolean()
      .optional()
      .describe(
        "Whether the booking-window section is expanded in the editor; defaults to true.",
      ),
    singleUse: z
      .boolean()
      .optional()
      .describe(
        "Whether a one-off link expires after its first booking; defaults to false and is not available for recurring links.",
      ),
    phoneCall: z
      .boolean()
      .optional()
      .describe(
        "Whether guests must provide a phone number for this booking. Keep this separate from the display location.",
      ),
    avoidConflicts: z
      .boolean()
      .optional()
      .describe(
        "Whether bookable slots skip the owner's existing calendar events; defaults to true. Link bookings are never double-booked either way.",
      ),
    bookingQuestions: schedulingBookingQuestionsSchema.optional(),
    providerDestination: schedulingProviderDestinationSchema
      .nullable()
      .optional(),
    timeZone: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .refine((value) => {
        try {
          new Intl.DateTimeFormat("en-US", { timeZone: value });
          return true;
        } catch {
          return false;
        }
      }, "Use a valid IANA time zone."),
    oneOffStartAt: z.string().datetime().nullable().optional(),
    oneOffEndAt: z.string().datetime().nullable().optional(),
    expiresAt: z
      .string()
      .datetime()
      .nullable()
      .optional()
      .describe(
        "Optional UTC timestamp after which the public booking page is unavailable.",
      ),
    weeklyAvailability: schedulingWindowsSchema.optional(),
    description: z.string().trim().max(1000).optional(),
    location: z.string().trim().max(250).optional(),
    meetingUrl: z
      .string()
      .trim()
      .max(2048)
      .refine(
        (value) => value === "" || isSafeConferenceUrl(value),
        "Use a valid HTTPS meeting link without embedded credentials.",
      )
      .optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

const schedulingLinkFieldsSchema = schedulingLinkFieldsObjectSchema.superRefine(
  (link, context) => {
    if (link.availabilityType === "one_off") {
      const start = link.oneOffStartAt;
      const end = link.oneOffEndAt;
      if (!start || !end || Date.parse(start) >= Date.parse(end)) {
        context.addIssue({
          code: "custom",
          message: "One-off availability needs a start before its end.",
          path: ["oneOffEndAt"],
        });
      }
      return;
    }

    if (link.singleUse) {
      context.addIssue({
        code: "custom",
        message: "Single-use is only available for one-off links.",
        path: ["singleUse"],
      });
    }

    if (!link.weeklyAvailability?.length) {
      context.addIssue({
        code: "custom",
        message: "Choose at least one weekly availability window.",
        path: ["weeklyAvailability"],
      });
    }
  },
);

export const schedulingLinkCreateSchema =
  schedulingLinkFieldsSchema.superRefine((link, context) => {
    if (
      link.availabilityType === "one_off" &&
      link.oneOffStartAt &&
      Date.parse(link.oneOffStartAt) <= Date.now()
    ) {
      context.addIssue({
        code: "custom",
        message: "One-off availability must start in the future.",
        path: ["oneOffStartAt"],
      });
    }
  });

export const schedulingLinkPersistSchema = schedulingLinkFieldsSchema;

export const schedulingLinkUpdateSchema = schedulingLinkFieldsSchema;

export const schedulingLinkPatchSchema = z
  .object({
    title: schedulingLinkFieldsObjectSchema.shape.title.optional(),
    slug: schedulingLinkFieldsObjectSchema.shape.slug.optional(),
    availabilityType:
      schedulingLinkFieldsObjectSchema.shape.availabilityType.optional(),
    durationMinutes:
      schedulingLinkFieldsObjectSchema.shape.durationMinutes.optional(),
    minimumNoticeMinutes:
      schedulingLinkFieldsObjectSchema.shape.minimumNoticeMinutes,
    maximumWindowDays: schedulingLinkFieldsObjectSchema.shape.maximumWindowDays,
    bookingWindowExpanded:
      schedulingLinkFieldsObjectSchema.shape.bookingWindowExpanded,
    singleUse: schedulingLinkFieldsObjectSchema.shape.singleUse,
    phoneCall: schedulingLinkFieldsObjectSchema.shape.phoneCall,
    avoidConflicts: schedulingLinkFieldsObjectSchema.shape.avoidConflicts,
    bookingQuestions: schedulingLinkFieldsObjectSchema.shape.bookingQuestions,
    providerDestination:
      schedulingLinkFieldsObjectSchema.shape.providerDestination,
    timeZone: schedulingLinkFieldsObjectSchema.shape.timeZone.optional(),
    oneOffStartAt:
      schedulingLinkFieldsObjectSchema.shape.oneOffStartAt.optional(),
    oneOffEndAt: schedulingLinkFieldsObjectSchema.shape.oneOffEndAt.optional(),
    expiresAt: schedulingLinkFieldsObjectSchema.shape.expiresAt.optional(),
    weeklyAvailability:
      schedulingLinkFieldsObjectSchema.shape.weeklyAvailability.optional(),
    description: schedulingLinkFieldsObjectSchema.shape.description.optional(),
    location: schedulingLinkFieldsObjectSchema.shape.location.optional(),
    meetingUrl: schedulingLinkFieldsObjectSchema.shape.meetingUrl.optional(),
    isActive: schedulingLinkFieldsObjectSchema.shape.isActive.optional(),
  })
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, {
    message: "Provide at least one scheduling link field to update.",
  });

export const schedulingLinkRecordSchema = schedulingLinkFieldsObjectSchema
  .extend({
    // Links saved before the alias rule above may be up to 80 characters; reading one must not fail.
    slug: z.string().trim().min(1).max(80),
    id: z.string().min(1),
    ownerEmail: z.string().email(),
    oneOffStartAt: z.string().datetime().nullable(),
    oneOffEndAt: z.string().datetime().nullable(),
    expiresAt: z.string().datetime().nullable(),
    minimumNoticeMinutes: z.number().int().min(0).max(10080).nullable(),
    maximumWindowDays: z.number().int().min(1).max(365).nullable(),
    bookingWindowExpanded: z.boolean(),
    singleUse: z.boolean(),
    phoneCall: z.boolean(),
    avoidConflicts: z.boolean().optional(),
    bookingQuestions: schedulingBookingQuestionsSchema,
    firstBookedAt: z.string().datetime().nullable(),
    weeklyAvailability: schedulingWindowsSchema,
    description: z.string(),
    location: z.string(),
    meetingUrl: z.string(),
    isActive: z.boolean(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .superRefine((link, context) => {
    if (link.availabilityType === "one_off") {
      if (
        !link.oneOffStartAt ||
        !link.oneOffEndAt ||
        Date.parse(link.oneOffStartAt) >= Date.parse(link.oneOffEndAt)
      ) {
        context.addIssue({
          code: "custom",
          message: "One-off availability needs a start before its end.",
          path: ["oneOffEndAt"],
        });
      }
    } else if (!link.weeklyAvailability.length) {
      context.addIssue({
        code: "custom",
        message: "Choose at least one weekly availability window.",
        path: ["weeklyAvailability"],
      });
    }
  });

export type SchedulingWindow = z.infer<typeof schedulingWindowSchema>;
export type SchedulingBookingQuestion = z.infer<
  typeof schedulingBookingQuestionSchema
>;
export type SchedulingLinkInput = z.infer<typeof schedulingLinkCreateSchema>;
export type SchedulingLinkPatch = z.infer<typeof schedulingLinkPatchSchema>;
export type CalendarSchedulingLink = z.infer<typeof schedulingLinkRecordSchema>;
