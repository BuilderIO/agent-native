import { randomUUID } from "node:crypto";

import { fail } from "@agent-native/core/action";
import { and, desc, eq } from "drizzle-orm";

import type {
  CalendarHoldGroup,
  CalendarHoldGroupStatus,
  CalendarHoldTimeRange,
} from "../shared/calendar-holds.js";
import { ensureCalendarStudioDatabase, getDb, schema } from "./db/index.js";

async function getReadyDb() {
  await ensureCalendarStudioDatabase();
  return getDb();
}

function toHoldGroup(
  record: typeof schema.holdGroups.$inferSelect,
): CalendarHoldGroup {
  return {
    id: record.id,
    title: record.title,
    durationMinutes: record.durationMinutes,
    isRecurringAvailability: record.isRecurringAvailability,
    weekdays: record.weekdays ?? [],
    timeZone: record.timeZone,
    timeRanges: (record.timeRanges ?? []) as CalendarHoldTimeRange[],
    status: record.status as CalendarHoldGroupStatus,
    calendarId: record.calendarId,
    visible: record.visible,
  };
}

export async function listHoldGroups(
  ownerEmail: string,
): Promise<CalendarHoldGroup[]> {
  const db = await getReadyDb();
  const rows = await db
    .select()
    .from(schema.holdGroups)
    .where(eq(schema.holdGroups.ownerEmail, ownerEmail))
    .orderBy(desc(schema.holdGroups.createdAt));
  return rows.map(toHoldGroup);
}

export async function createHoldGroup(input: {
  ownerEmail: string;
  title: string;
  durationMinutes: number;
  isRecurringAvailability: boolean;
  weekdays?: number[];
  timeZone: string;
  timeRanges: CalendarHoldTimeRange[];
  calendarId: string;
  visible?: boolean;
}): Promise<CalendarHoldGroup> {
  const title = input.title.trim();
  if (!title)
    fail("An availability needs a name.", {
      errorCode: "hold_group_input_invalid",
      statusCode: 400,
    });
  if (!(input.durationMinutes > 0))
    fail("A hold needs a meeting duration longer than zero.", {
      errorCode: "hold_group_input_invalid",
      statusCode: 400,
    });
  if (input.timeRanges.length === 0)
    fail("Mark at least one time range before saving an availability.", {
      errorCode: "hold_group_input_invalid",
      statusCode: 400,
    });
  for (const range of input.timeRanges) {
    if (Date.parse(range.endAt) <= Date.parse(range.startAt))
      fail("A marked time range must end after it starts.", {
        errorCode: "hold_group_input_invalid",
        statusCode: 400,
      });
  }
  const db = await getReadyDb();
  const timestamp = new Date().toISOString();
  const [row] = await db
    .insert(schema.holdGroups)
    .values({
      id: randomUUID(),
      title,
      durationMinutes: input.durationMinutes,
      isRecurringAvailability: input.isRecurringAvailability,
      weekdays: input.weekdays ?? [],
      timeZone: input.timeZone,
      timeRanges: input.timeRanges.map((range) => ({
        ...range,
        id: range.id || randomUUID(),
      })),
      status: "active",
      calendarId: input.calendarId,
      visible: input.visible ?? true,
      ownerEmail: input.ownerEmail,
      createdAt: timestamp,
      updatedAt: timestamp,
    })
    .returning();
  if (!row) throw new Error("Availability was not created.");
  return toHoldGroup(row);
}

export async function updateHoldGroup(input: {
  ownerEmail: string;
  id: string;
  title?: string;
  durationMinutes?: number;
  isRecurringAvailability?: boolean;
  weekdays?: number[];
  timeZone?: string;
  timeRanges?: CalendarHoldTimeRange[];
  status?: CalendarHoldGroupStatus;
  calendarId?: string;
  visible?: boolean;
}): Promise<CalendarHoldGroup> {
  const db = await getReadyDb();
  const patch: Record<string, unknown> = {
    updatedAt: new Date().toISOString(),
  };
  if (input.title !== undefined) {
    const title = input.title.trim();
    if (!title)
      fail("An availability needs a name.", {
        errorCode: "hold_group_input_invalid",
        statusCode: 400,
      });
    patch.title = title;
  }
  if (input.durationMinutes !== undefined) {
    if (!(input.durationMinutes > 0))
      fail("A hold needs a meeting duration longer than zero.", {
        errorCode: "hold_group_input_invalid",
        statusCode: 400,
      });
    patch.durationMinutes = input.durationMinutes;
  }
  if (input.timeRanges !== undefined) {
    if (input.timeRanges.length === 0)
      // An availability with no times left is deleted, not saved empty: the surface that converts
      // or deletes the last range calls deleteHoldGroup instead, and an empty row would draw
      // nothing while still occupying the list.
      fail("An availability needs at least one time range.", {
        errorCode: "hold_group_input_invalid",
        statusCode: 400,
      });
    patch.timeRanges = input.timeRanges.map((range) => {
      if (!(Date.parse(range.endAt) > Date.parse(range.startAt)))
        fail("Each availability time range must end after it starts.", {
          errorCode: "hold_group_input_invalid",
          statusCode: 400,
        });
      return {
        id: range.id || randomUUID(),
        startAt: range.startAt,
        endAt: range.endAt,
      };
    });
  }
  if (input.isRecurringAvailability !== undefined)
    patch.isRecurringAvailability = input.isRecurringAvailability;
  else if (input.weekdays !== undefined)
    patch.isRecurringAvailability = input.weekdays.length > 0;
  if (input.weekdays !== undefined) patch.weekdays = input.weekdays;
  if (input.timeZone !== undefined) patch.timeZone = input.timeZone;
  if (input.status !== undefined) patch.status = input.status;
  if (input.calendarId !== undefined) patch.calendarId = input.calendarId;
  if (input.visible !== undefined) patch.visible = input.visible;

  const [row] = await db
    .update(schema.holdGroups)
    .set(patch)
    .where(
      and(
        eq(schema.holdGroups.ownerEmail, input.ownerEmail),
        eq(schema.holdGroups.id, input.id),
      ),
    )
    .returning();
  if (!row)
    fail("That availability no longer exists.", {
      errorCode: "hold_group_not_found",
      statusCode: 404,
    });
  return toHoldGroup(row);
}

/**
 * Delete a whole availability. Every marked time goes with it, by definition: the group is the
 * unit the user hid or deleted, so there is no partial state to leave behind.
 */
export async function deleteHoldGroupRecord(input: {
  ownerEmail: string;
  id: string;
}): Promise<{ deleted: true; id: string; rangesRemoved: number }> {
  const db = await getReadyDb();
  const [row] = await db
    .select()
    .from(schema.holdGroups)
    .where(
      and(
        eq(schema.holdGroups.ownerEmail, input.ownerEmail),
        eq(schema.holdGroups.id, input.id),
      ),
    );
  if (!row)
    fail("That availability no longer exists.", {
      errorCode: "hold_group_not_found",
      statusCode: 404,
    });
  await db
    .delete(schema.holdGroups)
    .where(
      and(
        eq(schema.holdGroups.ownerEmail, input.ownerEmail),
        eq(schema.holdGroups.id, input.id),
      ),
    );
  return {
    deleted: true,
    id: input.id,
    rangesRemoved: (row.timeRanges ?? []).length,
  };
}
