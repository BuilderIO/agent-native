import {
  CALENDAR_COLORS,
  type CalendarColor,
  type CalendarEvent,
} from "@shared/types";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { TeammateCalendarEntry } from "@/components/calendars/CalendarSidebarList";
import { useActionQuery } from "@/lib/calendar-action-hooks";
import {
  onAgentTeammateOverlayClear,
  onAgentTeammateOverlays,
  publishAgentTeammateOverlays,
} from "@/lib/calendar-agent-ui-state";
import type { DirectoryPerson } from "@/lib/people-directory";

type BusyResponse = {
  participants: {
    email: string;
    busy: { start: string; end: string }[];
    unknown: boolean;
  }[];
};

const MAX_OVERLAY_PEOPLE = 15;
const FREE_BUSY_WINDOW_MS = 31 * 86400000;

export const teammateCalendarId = (email: string) =>
  `teammate:${email.toLowerCase()}`;

/** Splits a range into windows the availability read accepts (at most 31 days). */
function windows(range: { from: string; to: string }) {
  const start = Date.parse(range.from);
  const end = Date.parse(range.to);
  const out: { from: string; to: string }[] = [];
  for (let at = start; at < end; at += FREE_BUSY_WINDOW_MS) {
    out.push({
      from: new Date(at).toISOString(),
      to: new Date(Math.min(end, at + FREE_BUSY_WINDOW_MS)).toISOString(),
    });
  }
  return out;
}

function useBusyRead(
  input: {
    ownerEmail: string | null;
    calendarId: string | null;
    emails: string[];
    enabled: boolean;
  },
  window: { from: string; to: string } | undefined,
) {
  return useActionQuery<BusyResponse>(
    "suggest-meeting-times",
    {
      calendarId: input.calendarId ?? "",
      participants: input.emails,
      from: window?.from ?? "",
      to: window?.to ?? "",
    },
    {
      method: "POST",
      enabled: input.enabled && window !== undefined,
      queryKeyScope: [input.ownerEmail],
      staleTime: 60 * 1000,
    },
  );
}

/**
 * Transient overlays of other people's calendars. They are never written to the
 * user's calendar list: they live here, are read as the person's busy blocks
 * through the availability action, and disappear with `clear`.
 */
export function useTeammateOverlays(input: {
  ownerEmail: string | null;
  calendarId: string | null;
  range: { from: string; to: string };
  onUnreadable: (person: DirectoryPerson) => void;
}) {
  const [people, setPeople] = useState<
    (DirectoryPerson & {
      color: CalendarColor;
      visible: boolean;
      pinned: boolean;
      quiet?: boolean;
    })[]
  >([]);
  const onUnreadableRef = useRef(input.onUnreadable);
  onUnreadableRef.current = input.onUnreadable;
  const emails = useMemo(
    () => people.map((person) => person.email.toLowerCase()),
    [people],
  );
  const [first, second] = windows(input.range);
  const enabled = Boolean(input.calendarId) && emails.length > 0;
  const busyInput = {
    ownerEmail: input.ownerEmail,
    calendarId: input.calendarId,
    emails,
    enabled,
  };
  const firstRead = useBusyRead(busyInput, first);
  const secondRead = useBusyRead(busyInput, second);

  const { blocks, unreadable, unavailable } = useMemo(() => {
    const unreadable = new Set<string>();
    const unavailable = new Set<string>();
    if (firstRead.isError || secondRead.isError) {
      for (const email of emails) unreadable.add(email);
    }
    const blocks = new Map<string, { start: string; end: string }[]>();
    for (const data of [firstRead.data, secondRead.data]) {
      for (const participant of data?.participants ?? []) {
        if (participant.unknown) {
          unreadable.add(participant.email.toLowerCase());
          unavailable.add(participant.email.toLowerCase());
        } else
          blocks.set(participant.email.toLowerCase(), [
            ...(blocks.get(participant.email.toLowerCase()) ?? []),
            ...participant.busy,
          ]);
      }
    }
    return { blocks, unreadable, unavailable };
  }, [
    firstRead.data,
    firstRead.isError,
    secondRead.data,
    secondRead.isError,
    emails,
  ]);
  const reported = useRef(new Set<string>());
  useEffect(() => {
    const dismissed = new Set<string>();
    for (const person of people) {
      const email = person.email.toLowerCase();
      if (person.quiet || !unreadable.has(email)) continue;
      if (!reported.current.has(email)) {
        reported.current.add(email);
        onUnreadableRef.current(person);
      }
      if (!person.pinned && unavailable.has(email) && !blocks.has(email)) {
        dismissed.add(email);
      }
    }
    if (dismissed.size) {
      setPeople((current) =>
        current.filter((person) => !dismissed.has(person.email.toLowerCase())),
      );
    }
  }, [blocks, people, unreadable, unavailable]);

  const add = useCallback((person: DirectoryPerson, { quiet = false } = {}) => {
    const email = person.email.toLowerCase();
    if (!quiet) reported.current.delete(email);
    setPeople((current) => {
      const existing = current.find(
        (entry) => entry.email.toLowerCase() === email,
      );
      if (existing) {
        if (quiet) return current;
        return current.map((entry) =>
          entry === existing
            ? { ...entry, visible: true, quiet: false }
            : entry,
        );
      }
      if (current.length >= MAX_OVERLAY_PEOPLE) return current;
      return [
        ...current,
        {
          ...person,
          color:
            CALENDAR_COLORS[
              (current.length * 3 + 8) % CALENDAR_COLORS.length
            ] ?? CALENDAR_COLORS[0],
          visible: true,
          pinned: false,
          quiet,
        },
      ];
    });
  }, []);
  const setVisible = useCallback((id: string, visible: boolean) => {
    setPeople((current) =>
      current.map((entry) =>
        teammateCalendarId(entry.email) === id ? { ...entry, visible } : entry,
      ),
    );
  }, []);
  const setColor = useCallback((id: string, color: CalendarColor) => {
    setPeople((current) =>
      current.map((entry) =>
        teammateCalendarId(entry.email) === id ? { ...entry, color } : entry,
      ),
    );
  }, []);
  const setPinned = useCallback((id: string, pinned: boolean) => {
    setPeople((current) =>
      current.map((entry) =>
        teammateCalendarId(entry.email) === id ? { ...entry, pinned } : entry,
      ),
    );
  }, []);
  const remove = useCallback((removedEmails: string[]) => {
    const removed = new Set(removedEmails.map((email) => email.toLowerCase()));
    setPeople((current) =>
      current.filter((entry) => !removed.has(entry.email.toLowerCase())),
    );
  }, []);
  const release = useCallback((releasedEmails: string[]) => {
    const released = new Set(
      releasedEmails.map((email) => email.toLowerCase()),
    );
    setPeople((current) =>
      current.filter(
        (entry) => entry.pinned || !released.has(entry.email.toLowerCase()),
      ),
    );
  }, []);
  const clear = useCallback(
    () => setPeople((current) => current.filter((entry) => entry.pinned)),
    [],
  );
  useEffect(() => onAgentTeammateOverlayClear(clear), [clear]);

  const events = useMemo<CalendarEvent[]>(
    () =>
      people.flatMap((person) =>
        (blocks.get(person.email.toLowerCase()) ?? []).map((block) => ({
          id: `${teammateCalendarId(person.email)}:${block.start}`,
          calendarId: teammateCalendarId(person.email),
          title: person.displayName ?? person.email,
          startAt: block.start,
          endAt: block.end,
          allDay: false,
          location: "",
          description: "",
          calendarName: person.displayName ?? person.email,
          calendarColor: person.color,
          calendarVisible: person.visible,
          accessRole: "freeBusyReader" as const,
          readOnly: true,
        })),
      ),
    [people, blocks],
  );
  const entries: TeammateCalendarEntry[] = people.map((person) => ({
    id: teammateCalendarId(person.email),
    name: person.displayName ?? person.email,
    email: person.email,
    color: person.color,
    visible: person.visible,
    pinned: person.pinned,
  }));
  useEffect(() => {
    publishAgentTeammateOverlays(
      people.map((person) => ({
        email: person.email,
        visible: person.visible,
        color: person.color,
        pinned: person.pinned,
      })),
    );
  }, [people]);
  useEffect(() => () => publishAgentTeammateOverlays([]), []);
  useEffect(
    () =>
      onAgentTeammateOverlays((command) => {
        const patches = command.overlays ?? [];
        if (!patches.length) {
          setPeople((current) => current.filter((entry) => entry.pinned));
          return;
        }
        setPeople((current) => {
          let next = current;
          for (const patch of patches) {
            const key = patch.email.toLowerCase();
            const existing = next.find(
              (entry) => entry.email.toLowerCase() === key,
            );
            if (!existing) {
              if (next.length >= MAX_OVERLAY_PEOPLE) continue;
              next = [
                ...next,
                {
                  email: patch.email,
                  color:
                    patch.color ??
                    CALENDAR_COLORS[
                      (next.length * 3 + 8) % CALENDAR_COLORS.length
                    ] ??
                    CALENDAR_COLORS[0],
                  visible: patch.visible ?? true,
                  pinned: patch.pinned ?? false,
                },
              ];
              continue;
            }
            next = next.map((entry) =>
              entry === existing
                ? {
                    ...entry,
                    ...(patch.visible !== undefined
                      ? { visible: patch.visible }
                      : {}),
                    ...(patch.color !== undefined
                      ? { color: patch.color }
                      : {}),
                    ...(patch.pinned !== undefined
                      ? { pinned: patch.pinned }
                      : {}),
                  }
                : entry,
            );
          }
          return next;
        });
      }),
    [],
  );
  return {
    entries,
    events: events.filter((event) => event.calendarVisible),
    add,
    remove,
    release,
    setVisible,
    setColor,
    setPinned,
    clear,
    showing: people.some((person) => !person.pinned && person.visible),
  };
}
