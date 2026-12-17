import type { CalendarSource } from "@shared/types";
import { useRef } from "react";

const NO_CALENDARS: CalendarSource[] = [];

export function useLastKnownCalendars(
  owner: string | null | undefined,
  answered: CalendarSource[] | undefined,
): CalendarSource[] {
  const last = useRef<{
    owner: string | null | undefined;
    calendars: CalendarSource[];
  }>({ owner, calendars: NO_CALENDARS });
  if (last.current.owner !== owner)
    last.current = { owner, calendars: NO_CALENDARS };
  if (answered !== undefined) last.current.calendars = answered;
  return answered ?? last.current.calendars;
}
