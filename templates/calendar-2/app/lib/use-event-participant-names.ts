import {
  participantPhotoURL,
  readContactPhoto,
  type ParticipantPhoto,
} from "@shared/participant-photo";
import type { CalendarEvent } from "@shared/types";
import { useEffect, useMemo, useState } from "react";

import { useActionQuery } from "@/lib/calendar-action-hooks";

import { fillAttendeeNames } from "./attendee-directory";

type ResolvedNames = {
  context: string;
  offset: number;
  names: Record<string, string>;
  photos: Record<string, ParticipantPhoto>;
  processed: Record<number, number>;
};

function replaceChunkNames<T>(
  previous: Record<string, T>,
  emails: readonly string[],
  names: Record<string, T>,
) {
  const next = { ...previous };
  for (const email of emails) {
    delete next[email];
    const name = names[email];
    if (name) next[email] = name;
  }
  return next;
}

/** Resolve the active event identically in the floating card and the rail. */
export function useEventParticipantNames({
  event,
  windowEvents,
  self,
}: {
  event: CalendarEvent | undefined;
  windowEvents: readonly CalendarEvent[];
  self: { email?: string | null; name?: string | null; image?: string | null };
}): CalendarEvent | undefined {
  const emails = useMemo(
    () => [
      ...new Set(
        (event?.attendees ?? []).flatMap((attendee) => {
          const email = attendee.email.trim();
          const actor =
            email.toLowerCase() === self.email?.trim().toLowerCase();
          const missingPhoto =
            !attendee.resource &&
            !actor &&
            !readContactPhoto(attendee.participantPhoto);
          return (!attendee.displayName || missingPhoto) && email.includes("@")
            ? [email]
            : [];
        }),
      ),
    ],
    [event?.attendees, self.email],
  );
  const context = JSON.stringify([self.email, event?.id, emails]);
  const [resolved, setResolved] = useState<ResolvedNames>({
    context: "",
    offset: 0,
    names: {},
    photos: {},
    processed: {},
  });
  const offset = resolved.context === context ? resolved.offset : 0;
  const chunk = useMemo(
    () => emails.slice(offset, offset + 50),
    [emails, offset],
  );
  const contacts = useActionQuery(
    "resolve-contact-names",
    { emails: chunk },
    {
      enabled: Boolean(self.email) && chunk.length > 0,
      queryKeyScope: [self.email, event?.id, context],
      staleTime: 5 * 60 * 1000,
    },
  );
  const data = contacts.isError ? undefined : contacts.data;
  const updatedAt = contacts.dataUpdatedAt;
  useEffect(() => {
    if (!self.email || !data || chunk.length === 0) return;
    setResolved((previous) => {
      const sameContext = previous.context === context;
      if (sameContext && previous.processed[offset] === updatedAt)
        return previous;
      return {
        context,
        // Keep the first chunk observed after completion. Its normal query refresh
        // starts the next bounded pass, including chunks invalidated while inactive.
        offset:
          offset + chunk.length >= emails.length ? 0 : offset + chunk.length,
        names: replaceChunkNames(
          sameContext ? previous.names : {},
          chunk,
          data.names,
        ),
        photos: replaceChunkNames(
          sameContext ? previous.photos : {},
          chunk,
          data.photos ?? {},
        ),
        processed: {
          ...(sameContext ? previous.processed : {}),
          [offset]: updatedAt,
        },
      };
    });
  }, [self.email, context, offset, emails.length, chunk, data, updatedAt]);
  if (!event) return undefined;
  const previousNames = resolved.context === context ? resolved.names : {};
  const names = data
    ? replaceChunkNames(previousNames, chunk, data.names)
    : contacts.isError
      ? replaceChunkNames(previousNames, chunk, {})
      : previousNames;
  const previousPhotos = resolved.context === context ? resolved.photos : {};
  const photos = data
    ? replaceChunkNames(previousPhotos, chunk, data.photos ?? {})
    : contacts.isError
      ? replaceChunkNames(previousPhotos, chunk, {})
      : previousPhotos;
  const sessionImage = participantPhotoURL(self.image);
  const withContacts = {
    ...event,
    attendees: event.attendees?.map((attendee) => {
      const email = attendee.email.trim();
      const name = names[email];
      const actor = email.toLowerCase() === self.email?.trim().toLowerCase();
      const { participantPhoto: _previousPhoto, ...person } = attendee;
      const participantPhoto: ParticipantPhoto | undefined = attendee.resource
        ? undefined
        : actor
          ? sessionImage
            ? { url: sessionImage, source: "session" }
            : undefined
          : (readContactPhoto(attendee.participantPhoto) ??
            readContactPhoto(photos[email]));
      return {
        ...person,
        ...(!person.displayName && name ? { displayName: name } : {}),
        ...(participantPhoto ? { participantPhoto } : {}),
      };
    }),
  };
  return fillAttendeeNames(withContacts, windowEvents, self);
}
