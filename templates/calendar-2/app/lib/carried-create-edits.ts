import { useEffect, useRef, type RefObject } from "react";

export type CreateEditorFields = {
  title: string;
  location: string;
  description: string;
  startValue: string;
  endValue: string;
  allDay: boolean;
};

export type CarriedCreateEdits = {
  calendarId: string;
  sentTitle: string;
  sentStartAt: string;
  changes: Partial<CreateEditorFields>;
};

type SentCreate = {
  revision: number;
  calendarId: string;
  title: string;
  startAt: string;
  fields: CreateEditorFields;
};

type SavedEvent = {
  calendarId: string;
  title: string;
  titleMissing?: boolean;
  startAt: string;
};

export function useCarriedCreateEdits({
  carriedRef,
  fields,
  revision,
}: {
  carriedRef: RefObject<CarriedCreateEdits | null> | undefined;
  fields: CreateEditorFields;
  revision: () => number;
}) {
  const sentRef = useRef<SentCreate | null>(null);
  const latestRef = useRef({ fields, revision });
  latestRef.current = { fields, revision };

  useEffect(
    () => () => {
      const sent = sentRef.current;
      const latest = latestRef.current;
      if (!carriedRef || !sent || latest.revision() === sent.revision) return;
      const changes = Object.fromEntries(
        Object.entries(latest.fields).filter(
          ([key, value]) =>
            sent.fields[key as keyof CreateEditorFields] !== value,
        ),
      ) as Partial<CreateEditorFields>;
      if (Object.keys(changes).length === 0) return;
      carriedRef.current = {
        calendarId: sent.calendarId,
        sentTitle: sent.title,
        sentStartAt: sent.startAt,
        changes,
      };
    },
    [carriedRef],
  );

  return {
    recordSentCreate(sent: Omit<SentCreate, "fields">) {
      sentRef.current = { ...sent, fields: latestRef.current.fields };
    },
    carriedChangesFor(event: SavedEvent) {
      const carried = carriedRef?.current;
      if (
        !carried ||
        carried.calendarId !== event.calendarId ||
        carried.sentTitle !== (event.titleMissing ? "" : event.title.trim()) ||
        Date.parse(carried.sentStartAt) !== Date.parse(event.startAt)
      )
        return null;
      return carried.changes;
    },
    settleCarried() {
      if (carriedRef) carriedRef.current = null;
    },
  };
}
