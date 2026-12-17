import { isWorkspaceAppPath } from "@agent-native/core/client/api-path";
import { useT } from "@agent-native/core/client/i18n";
import type { CalendarEvent } from "@shared/types";
import { IconFileText } from "@tabler/icons-react";

const path = "/meeting-notes-2/new-document";

export function CalendarEventMeetingNotes({
  event,
  showUnavailable = false,
}: {
  event?: CalendarEvent;
  showUnavailable?: boolean;
}) {
  const t = useT();
  const content = (
    <>
      <IconFileText
        className="calendar-event-editor-leading-icon"
        size={15}
        aria-hidden="true"
      />
      <span>{t("calendarStudio.addMeetingNotes")}</span>
    </>
  );
  if (!event || !isWorkspaceAppPath(path)) {
    return showUnavailable ? (
      <div className="calendar-event-editor-meeting-notes" aria-disabled="true">
        {content}
      </div>
    ) : null;
  }
  const search = new URLSearchParams({
    creation_source: "calendar",
    event: JSON.stringify({
      id: event.providerEventId ?? event.id,
      summary: event.title,
      start: { dateTime: event.startAt },
      end: { dateTime: event.endAt },
    }),
  });
  return (
    <a
      className="calendar-event-editor-meeting-notes"
      href={`${path}?${search}`}
      target="_blank"
      rel="noopener noreferrer"
    >
      {content}
    </a>
  );
}
