import type { MeetingTimeSuggestion } from "../app/lib/meeting-time-suggestions.js";

export const SUGGESTED_SLOTS_KEY = "suggested-slots";
export const SUGGESTED_SLOTS_MAX = 5;

export type SuggestedSlotsPurpose = "meeting" | "focus";

export interface SuggestedSlotsQuery {
  participants: string[];
  from: string;
  to: string;
  durationMinutes: number;
  purpose?: SuggestedSlotsPurpose;
  title?: string;
  calendarId?: string;
}

export interface SuggestedSlotsState {
  query: SuggestedSlotsQuery;
  slots: MeetingTimeSuggestion[];
  createdAt: string;
}

export function buildSuggestedSlotsState(input: {
  query: SuggestedSlotsQuery;
  slots: MeetingTimeSuggestion[];
  createdAt?: string;
}): SuggestedSlotsState {
  return {
    query: input.query,
    slots: input.slots.slice(0, SUGGESTED_SLOTS_MAX),
    createdAt: input.createdAt ?? new Date().toISOString(),
  };
}

export const SUGGESTED_SLOTS_MAX_AGE_MS = 60 * 60 * 1000;

export function freshSuggestedSlots(
  state: SuggestedSlotsState,
  now: number,
): SuggestedSlotsState | null {
  const createdAt = Date.parse(state.createdAt);
  if (
    !Number.isFinite(createdAt) ||
    now - createdAt > SUGGESTED_SLOTS_MAX_AGE_MS
  )
    return null;
  const slots = state.slots.filter((slot) => Date.parse(slot.startAt) > now);
  return slots.length === 0 ? null : { ...state, slots };
}

const isString = (value: unknown): value is string => typeof value === "string";
const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(isString);

/** Null for a missing or malformed value, so a bad write never renders a half-formed slot. */
export function parseSuggestedSlotsState(
  value: unknown,
): SuggestedSlotsState | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const query = record.query as Record<string, unknown> | undefined;
  if (
    !query ||
    !isStringArray(query.participants) ||
    !isString(query.from) ||
    !isString(query.to) ||
    typeof query.durationMinutes !== "number" ||
    !Number.isFinite(query.durationMinutes) ||
    query.durationMinutes <= 0 ||
    !isString(record.createdAt) ||
    !Array.isArray(record.slots)
  ) {
    return null;
  }
  const slots = record.slots
    .filter(
      (slot): slot is MeetingTimeSuggestion =>
        !!slot &&
        isString((slot as MeetingTimeSuggestion).startAt) &&
        isString((slot as MeetingTimeSuggestion).endAt) &&
        Number.isFinite(Date.parse((slot as MeetingTimeSuggestion).startAt)) &&
        Number.isFinite(Date.parse((slot as MeetingTimeSuggestion).endAt)) &&
        isStringArray(
          (slot as MeetingTimeSuggestion).hardConflictParticipants,
        ) &&
        isStringArray((slot as MeetingTimeSuggestion).softConflictParticipants),
    )
    .slice(0, SUGGESTED_SLOTS_MAX);
  if (slots.length === 0) return null;
  const parsedQuery: SuggestedSlotsQuery = {
    participants: query.participants,
    from: query.from,
    to: query.to,
    durationMinutes: query.durationMinutes,
    ...(query.purpose === "meeting" || query.purpose === "focus"
      ? { purpose: query.purpose }
      : {}),
    ...(isString(query.title) && query.title.trim().length > 0
      ? { title: query.title.trim() }
      : {}),
    ...(isString(query.calendarId) && query.calendarId.trim().length > 0
      ? { calendarId: query.calendarId.trim() }
      : {}),
  };
  return {
    query: parsedQuery,
    slots,
    createdAt: record.createdAt,
  };
}
