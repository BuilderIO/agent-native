import { now, table, text } from "@agent-native/core/db/schema";
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  primaryKey,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import type { BookingQuestionResponse } from "../../shared/calendar-booking.js";
import type {
  SchedulingBookingQuestion,
  SchedulingWindow,
} from "../../shared/calendar-scheduling.js";
import type {
  ReadySilentPrepBrief,
  SilentPrepBot,
} from "../../shared/silent-prep-bot.js";
import type { StoredCalendarDraftWrite } from "../calendar-agent-drafts.js";

export const calendarAgentDrafts = table(
  "calendar_studio_agent_drafts",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    orgId: text("org_id").notNull(),
    threadId: text("thread_id").notNull(),
    expiresAt: bigint("expires_at", { mode: "number" }).notNull(),
    chatEligible: boolean("chat_eligible").notNull().default(false),
    write: jsonb("write_args").$type<StoredCalendarDraftWrite>().notNull(),
  },
  (row) => ({
    ownerThread: index("calendar_studio_agent_draft_owner_thread_idx").on(
      row.ownerEmail,
      row.orgId,
      row.threadId,
      row.expiresAt,
    ),
  }),
);

export const silentPrepBriefs = table(
  "calendar_studio_silent_prep_briefs",
  {
    ownerEmail: text("owner_email").notNull(),
    orgId: text("org_id").notNull(),
    eventId: text("event_id").notNull(),
    pendingRequestId: text("pending_request_id"),
    pendingBot: jsonb("pending_bot").$type<SilentPrepBot>(),
    pendingExpiresAt: bigint("pending_expires_at", { mode: "number" }),
    readyRequestId: text("ready_request_id"),
    readyBrief: jsonb("ready_brief").$type<ReadySilentPrepBrief>(),
  },
  (brief) => ({
    pk: primaryKey({ columns: [brief.ownerEmail, brief.orgId, brief.eventId] }),
  }),
);

export const calendarProviderCallCounts = table(
  "calendar_studio_provider_call_counts",
  {
    action: text("action").notNull(),
    ownerHash: text("owner_hash").notNull(),
    rangeHash: text("range_hash").notNull(),
    outcome: text("outcome").notNull(),
    count: bigint("count", { mode: "number" }).notNull().default(0),
  },
  (row) => ({
    pk: primaryKey({
      columns: [row.action, row.ownerHash, row.rangeHash, row.outcome],
    }),
  }),
);

export const calendarTasks = table(
  "calendar_studio_tasks",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    title: text("title").notNull(),
    details: text("details").notNull().default(""),
    dueDate: text("due_date"),
    completed: boolean("completed").notNull().default(false),
    createdAt: text("created_at").notNull().default(now()),
  },
  (task) => ({
    ownerCreated: index("calendar_studio_task_owner_created_idx").on(
      task.ownerEmail,
      task.createdAt,
    ),
  }),
);

export const calendars = table(
  "calendar_studio_calendars",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    color: text("color").notNull().default("blue"),
    visible: boolean("visible").notNull().default(true),
    ownerEmail: text("owner_email").notNull(),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (calendar) => ({
    ownerName: uniqueIndex("calendar_studio_cal_owner_name_uq").on(
      calendar.ownerEmail,
      calendar.name,
    ),
    ownerCreated: index("calendar_studio_cal_owner_created_idx").on(
      calendar.ownerEmail,
      calendar.createdAt,
      calendar.name,
    ),
  }),
);

/**
 * Incremental read state, persisted.
 *
 * The sync token used to live only in process memory, so every cold start began with no token and re-listed
 * every calendar in full - the read volume that made this app a row 572 caller. The token belongs in SQL:
 * it is per connection and calendar, additive and nullable, so an old deployment keeps working.
 */
export const calendarSyncStates = table(
  "calendar_studio_sync_states",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    connectionId: text("connection_id").notNull(),
    calendarId: text("calendar_id").notNull(),
    // guard:allow-plaintext-secret-column - Google Calendar incremental sync cursor (nextSyncToken), not a credential
    syncToken: text("sync_token"),
    revision: text("revision").notNull().default("legacy"),
    eventsJson: text("events_json"),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (state) => ({
    uq: uniqueIndex("calendar_studio_sync_state_uq").on(
      state.ownerEmail,
      state.connectionId,
      state.calendarId,
    ),
  }),
);

export const calendarRangeSnapshots = table(
  "calendar_studio_range_snapshots",
  {
    ownerEmail: text("owner_email").notNull(),
    rangeKey: text("range_key").notNull(),
    payloadJson: text("payload_json").notNull(),
    savedAt: text("saved_at").notNull(),
  },
  (snapshot) => ({
    pk: primaryKey({ columns: [snapshot.ownerEmail, snapshot.rangeKey] }),
  }),
);

/** The last confirmed event write per owner and calendar, so every instance can drop event reads cached before it. */
export const calendarEventWriteStamps = table(
  "calendar_studio_event_write_stamps",
  {
    ownerEmail: text("owner_email").notNull(),
    calendarId: text("calendar_id").notNull(),
    writtenAt: bigint("written_at", { mode: "number" }).notNull(),
  },
  (stamp) => ({
    pk: primaryKey({ columns: [stamp.ownerEmail, stamp.calendarId] }),
  }),
);

/**
 * Google push notification channels (`events.watch`), one live row per owner and calendar. The
 * webhook finds its channel here by id and checks the token's hash; the token itself is never stored
 * or logged. `dirtyAt` is the last change notice, which also stamps the calendar's write time so every
 * instance drops its cached read of that calendar.
 */
export const calendarPushChannels = table(
  "calendar_studio_push_channels",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    calendarId: text("calendar_id").notNull(),
    connectionId: text("connection_id").notNull(),
    tokenHash: text("token_hash").notNull(),
    resourceId: text("resource_id"),
    status: text("status").notNull(),
    errorCode: text("error_code"),
    expiresAt: bigint("expires_at", { mode: "number" }),
    dirtyAt: bigint("dirty_at", { mode: "number" }),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  },
  (channel) => ({
    owner: index("calendar_studio_push_channels_owner_idx").on(
      channel.ownerEmail,
      channel.calendarId,
    ),
  }),
);

export const calendarEvents = table(
  "calendar_studio_events",
  {
    id: text("id").primaryKey(),
    calendarId: text("calendar_id").notNull(),
    title: text("title").notNull(),
    startAt: text("start_at").notNull(),
    endAt: text("end_at").notNull(),
    allDay: boolean("all_day").notNull().default(false),
    location: text("location").notNull().default(""),
    description: text("description").notNull().default(""),
    colorId: text("color_id"),
    transparency: text("transparency"),
    visibility: text("visibility"),
    attendeesJson: text("attendees_json"),
    organizerEmail: text("organizer_email"),
    organizerDisplayName: text("organizer_display_name"),
    organizerSelf: boolean("organizer_self"),
    responseStatus: text("response_status"),
    attachmentsJson: text("attachments_json"),
    ownerEmail: text("owner_email").notNull(),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (event) => ({
    ownerStart: index("calendar_studio_event_owner_start_idx").on(
      event.ownerEmail,
      event.startAt,
    ),
    ownerCalendarStart: index(
      "calendar_studio_event_owner_calendar_start_idx",
    ).on(event.ownerEmail, event.calendarId, event.startAt),
  }),
);

export const eventBlocks = table(
  "calendar_studio_event_blocks",
  {
    id: text("id").primaryKey(),
    sourceEventId: text("source_event_id").notNull(),
    sourceCalendarId: text("source_calendar_id"),
    sourceSeriesId: text("source_series_id"),
    sourceOriginalStartAt: text("source_original_start_at"),
    destinationCalendarId: text("destination_calendar_id").notNull(),
    blockedEventId: text("blocked_event_id").notNull(),
    details: text("details", {
      enum: ["include-details", "busy-only"],
    }).notNull(),
    ownerEmail: text("owner_email").notNull(),
    createdAt: text("created_at").notNull().default(now()),
  },
  (block) => ({
    ownerSourceDestination: uniqueIndex(
      "calendar_studio_event_block_owner_source_destination_uq",
    ).on(block.ownerEmail, block.sourceEventId, block.destinationCalendarId),
    ownerSource: index("calendar_studio_event_block_owner_source_idx").on(
      block.ownerEmail,
      block.sourceEventId,
    ),
    ownerSourceCalendarDestination: index(
      "calendar_studio_event_block_owner_source_calendar_destination_i",
    ).on(block.ownerEmail, block.sourceCalendarId, block.destinationCalendarId),
    ownerSourceSeries: index(
      "calendar_studio_event_block_owner_source_series_idx",
    ).on(
      block.ownerEmail,
      block.sourceCalendarId,
      block.sourceSeriesId,
      block.sourceOriginalStartAt,
    ),
  }),
);

/**
 * A calendar-pair blocking rule: every event on `sourceCalendarId` is mirrored
 * onto `destinationCalendarId` as a busy or full-detail block. The per-event
 * mapping itself stays in `eventBlocks`, so a repeated reconcile can find what
 * it already mirrored instead of writing the same block twice.
 */
export const calendarEventBlockRules = table(
  "calendar_studio_calendar_event_block_rules",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    sourceCalendarId: text("source_calendar_id").notNull(),
    destinationCalendarId: text("destination_calendar_id").notNull(),
    details: text("details", {
      enum: ["include-details", "busy-only"],
    }).notNull(),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (rule) => ({
    ownerSourceDestination: uniqueIndex(
      "calendar_studio_calendar_block_rule_owner_source_destination_uq",
    ).on(rule.ownerEmail, rule.sourceCalendarId, rule.destinationCalendarId),
  }),
);

export const schedulingLinks = table(
  "calendar_studio_scheduling_links",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    slug: text("slug").notNull(),
    availabilityType: text("availability_type", {
      enum: ["one_off", "recurring"],
    }).notNull(),
    durationMinutes: integer("duration_minutes").notNull(),
    minimumNoticeMinutes: integer("minimum_notice_minutes"),
    maximumWindowDays: integer("maximum_window_days"),
    bookingWindowExpanded: boolean("booking_window_expanded")
      .notNull()
      .default(true),
    singleUse: boolean("single_use").notNull().default(false),
    phoneCall: boolean("phone_call").notNull().default(false),
    avoidConflicts: boolean("avoid_conflicts").notNull().default(true),
    bookingQuestions: jsonb("booking_questions")
      .$type<SchedulingBookingQuestion[]>()
      .notNull()
      .default([]),
    firstBookedAt: text("first_booked_at"),
    providerDestination: jsonb("provider_destination").$type<{
      calendarId: string;
      conflictCalendarIds: string[];
      consent: true;
      ownerEmail: string;
      orgId: string | null;
      consentedAt: string;
      consentVersion: 1;
    }>(),
    timeZone: text("time_zone").notNull(),
    oneOffStartAt: text("one_off_start_at"),
    oneOffEndAt: text("one_off_end_at"),
    expiresAt: text("expires_at"),
    weeklyAvailability: jsonb("weekly_availability")
      .$type<SchedulingWindow[]>()
      .notNull()
      .default([]),
    description: text("description").notNull().default(""),
    location: text("location").notNull().default(""),
    meetingUrl: text("meeting_url").notNull().default(""),
    isActive: boolean("is_active").notNull().default(true),
    trashedAt: text("trashed_at"),
    trashedOriginalSlug: text("trashed_original_slug"),
    ownerEmail: text("owner_email").notNull(),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (link) => ({
    ownerSlug: uniqueIndex("calendar_studio_sched_owner_slug_uq").on(
      link.ownerEmail,
      link.slug,
    ),
    ownerUpdated: index("calendar_studio_sched_owner_updated_idx").on(
      link.ownerEmail,
      link.updatedAt,
    ),
  }),
);

export const schedulingBookings = table(
  "calendar_studio_scheduling_bookings",
  {
    id: text("id").primaryKey(),
    schedulingLinkId: text("scheduling_link_id").notNull(),
    calendarEventId: text("calendar_event_id").notNull(),
    guestName: text("guest_name").notNull(),
    guestEmail: text("guest_email").notNull(),
    guestPhone: text("guest_phone"),
    bookingQuestionAnswers: jsonb("booking_question_answers")
      .$type<BookingQuestionResponse[]>()
      .notNull()
      .default([]),
    managementTokenHash: text("management_token_hash"),
    /** The host's Google Calendar event for this booking; null when it lives in the local calendar. */
    providerEventRef: text("provider_event_ref"),
    providerStatus: text("provider_status"),
    providerFailure: text("provider_failure"),
    providerChangeReason: text("provider_change_reason"),
    providerLeaseId: text("provider_lease_id"),
    providerLeaseUntil: text("provider_lease_until"),
    providerEventId: text("provider_event_id"),
    providerInputHash: text("provider_input_hash"),
    providerTargetStartAt: text("provider_target_start_at"),
    providerTargetEndAt: text("provider_target_end_at"),
    providerPayload: jsonb("provider_payload").$type<{
      title: string;
      timeZone: string;
      location: string;
      description: string;
      meetingUrl: string;
    }>(),
    providerDestination: jsonb("provider_destination").$type<{
      calendarId: string;
      conflictCalendarIds: string[];
      consent: true;
      ownerEmail: string;
      orgId: string | null;
      consentedAt: string;
      consentVersion: 1;
    }>(),
    startAt: text("start_at").notNull(),
    endAt: text("end_at").notNull(),
    ownerEmail: text("owner_email").notNull(),
    createdAt: text("created_at").notNull().default(now()),
  },
  (booking) => ({
    ownerStart: uniqueIndex("calendar_studio_booking_owner_start_uq").on(
      booking.ownerEmail,
      booking.startAt,
    ),
    managementTokenHash: uniqueIndex(
      "calendar_studio_booking_management_token_uq",
    )
      .on(booking.managementTokenHash)
      .where(sql`${booking.managementTokenHash} IS NOT NULL`),
    ownerEnd: index("calendar_studio_booking_owner_end_idx").on(
      booking.ownerEmail,
      booking.endAt,
    ),
    event: uniqueIndex("calendar_studio_booking_event_uq").on(
      booking.calendarEventId,
    ),
  }),
);

export const schedulingCancellationReceipts = table(
  "calendar_studio_scheduling_cancellation_receipts",
  {
    tokenHash: text("token_hash").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    linkId: text("link_id").notNull(),
    cancelledAt: text("cancelled_at").notNull(),
    outcome: text("outcome").notNull().default("cancelled"),
    providerInputHash: text("provider_input_hash"),
    bookingSnapshot: jsonb("booking_snapshot").$type<{
      bookingId: string;
      guestName: string;
      guestEmail: string;
      guestPhone: string | null;
      bookingQuestionAnswers: BookingQuestionResponse[];
      providerEventId: string | null;
      startAt: string;
      endAt: string;
      destination: unknown;
      payload: unknown;
    }>(),
  },
);

export const schedulingBookingChanges = table(
  "calendar_studio_scheduling_booking_changes",
  {
    id: text("id").primaryKey(),
    schedulingLinkId: text("scheduling_link_id").notNull(),
    bookingId: text("booking_id").notNull(),
    action: text("action", { enum: ["cancel", "reschedule"] }).notNull(),
    reason: text("reason").notNull(),
    ownerEmail: text("owner_email").notNull(),
    createdAt: text("created_at").notNull().default(now()),
  },
  (change) => ({
    ownerCreated: index("calendar_studio_booking_change_owner_created_idx").on(
      change.ownerEmail,
      change.createdAt,
    ),
    linkCreated: index("calendar_studio_booking_change_link_created_idx").on(
      change.schedulingLinkId,
      change.createdAt,
    ),
  }),
);

export const holdGroups = table(
  "calendar_studio_hold_groups",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    durationMinutes: integer("duration_minutes").notNull(),
    isRecurringAvailability: boolean("is_recurring_availability")
      .notNull()
      .default(false),
    weekdays: jsonb("weekdays").$type<number[]>().notNull().default([]),
    timeZone: text("time_zone").notNull(),
    timeRanges: jsonb("time_ranges")
      .$type<Array<{ id: string; startAt: string; endAt: string }>>()
      .notNull()
      .default([]),
    status: text("status", {
      enum: ["active", "activeBookable", "inactive", "unavailable"],
    })
      .notNull()
      .default("active"),
    calendarId: text("calendar_id").notNull(),
    visible: boolean("visible").notNull().default(true),
    ownerEmail: text("owner_email").notNull(),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (group) => ({
    ownerStatus: index("calendar_studio_hold_group_owner_status_idx").on(
      group.ownerEmail,
      group.status,
    ),
  }),
);

export type CalendarRecord = typeof calendars.$inferSelect;
export type CalendarEventRecord = typeof calendarEvents.$inferSelect;
export type CalendarEventBlockRecord = typeof eventBlocks.$inferSelect;
export type CalendarSchedulingLinkRecord = typeof schedulingLinks.$inferSelect;
export type CalendarHoldGroupRecord = typeof holdGroups.$inferSelect;
export type CalendarSchedulingBookingRecord =
  typeof schedulingBookings.$inferSelect;
