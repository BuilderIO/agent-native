import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import {
  createHoldGroup,
  deleteHoldGroupRecord,
  updateHoldGroup,
} from "../server/hold-group-store.js";
import { isKnownTimeZone } from "../shared/zoned-wall-time.js";

const timeRangeSchema = z
  .object({
    id: z.string().min(1).optional(),
    startAt: z.string().datetime({ offset: true }),
    endAt: z.string().datetime({ offset: true }),
  })
  .strict()
  .refine(
    (range) => Date.parse(range.endAt) > Date.parse(range.startAt),
    "Hold time range must end after it starts.",
  );

const titleSchema = z.string().trim().min(1);
const durationSchema = z.number().int().positive().max(1440);
const timeZoneSchema = z
  .string()
  .trim()
  .min(1)
  .refine((value) => isKnownTimeZone(value), "Use a valid IANA time zone.");
const weekdaysSchema = z
  .array(z.number().int().min(0).max(6))
  .max(7)
  .refine((days) => new Set(days).size === days.length, "Weekdays repeat.");

const schema = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("create"),
    title: titleSchema,
    durationMinutes: durationSchema,
    isRecurringAvailability: z.boolean().default(false),
    weekdays: weekdaysSchema.optional(),
    timeZone: timeZoneSchema,
    timeRanges: z.array(timeRangeSchema).min(1),
    calendarId: z.string().min(1),
    visible: z.boolean().optional(),
  }),
  z.object({
    operation: z.literal("update"),
    id: z.string().min(1),
    title: titleSchema.optional(),
    durationMinutes: durationSchema.optional(),
    isRecurringAvailability: z.boolean().optional(),
    weekdays: weekdaysSchema.optional(),
    timeZone: timeZoneSchema.optional(),
    timeRanges: z.array(timeRangeSchema).min(1).optional(),
    status: z
      .enum(["active", "activeBookable", "inactive", "unavailable"])
      .optional(),
    calendarId: z.string().min(1).optional(),
    visible: z.boolean().optional(),
  }),
  z.object({
    operation: z.literal("delete"),
    id: z.string().min(1),
  }),
]);

/**
 * Availability holds are the time a user blocks and offers as bookable. Deleting one removes every
 * marked range with it; converting a range to an event is an update that drops that range, and the
 * surface that converts the last one deletes the group instead of saving it empty.
 */
export default defineAction({
  description:
    "Create, update or delete an availability hold group for the signed-in user: its name, meeting duration, time zone, marked time ranges, weekly repeat days, status and visibility.",
  schema,
  needsApproval: (args) => args.operation === "delete",
  mcpTool: true,
  allowPersistentApproval: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  run: async (args, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    return withCallerOrgContext(
      ownerEmail,
      async () => {
        if (args.operation === "create") {
          return createHoldGroup({
            ownerEmail,
            title: args.title,
            durationMinutes: args.durationMinutes,
            isRecurringAvailability: args.isRecurringAvailability,
            ...(args.weekdays === undefined ? {} : { weekdays: args.weekdays }),
            timeZone: args.timeZone,
            timeRanges: args.timeRanges.map((range) => ({
              id: range.id ?? "",
              startAt: range.startAt,
              endAt: range.endAt,
            })),
            calendarId: args.calendarId,
            ...(args.visible === undefined ? {} : { visible: args.visible }),
          });
        }
        if (args.operation === "delete")
          return deleteHoldGroupRecord({ ownerEmail, id: args.id });
        return updateHoldGroup({
          ownerEmail,
          id: args.id,
          ...(args.title === undefined ? {} : { title: args.title }),
          ...(args.durationMinutes === undefined
            ? {}
            : { durationMinutes: args.durationMinutes }),
          ...(args.isRecurringAvailability === undefined
            ? {}
            : { isRecurringAvailability: args.isRecurringAvailability }),
          ...(args.weekdays === undefined ? {} : { weekdays: args.weekdays }),
          ...(args.timeZone === undefined ? {} : { timeZone: args.timeZone }),
          ...(args.timeRanges === undefined
            ? {}
            : {
                timeRanges: args.timeRanges.map((range) => ({
                  id: range.id ?? "",
                  startAt: range.startAt,
                  endAt: range.endAt,
                })),
              }),
          ...(args.status === undefined ? {} : { status: args.status }),
          ...(args.calendarId === undefined
            ? {}
            : { calendarId: args.calendarId }),
          ...(args.visible === undefined ? {} : { visible: args.visible }),
        });
      },
      { preservePersonalScope: true },
    );
  },
});
