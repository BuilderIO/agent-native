import { useT } from "@agent-native/core/client/i18n";
import type { CalendarEvent } from "@shared/types";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { EventDescriptionField } from "./CalendarEventDescriptionField";
import { EventAttachmentsInput } from "./EventAttachmentsInput";

import "./CalendarEventInlineFields.css";

export type CalendarEventFieldUpdate = {
  attachments?: NonNullable<CalendarEvent["attachments"]>;
  description?: string;
  transparency?: NonNullable<CalendarEvent["transparency"]>;
  visibility?: NonNullable<CalendarEvent["visibility"]>;
  attendees?: {
    email: string;
    displayName?: string;
    optional?: boolean;
    responseStatus?: "accepted" | "declined" | "tentative" | "needsAction";
  }[];
};
export type CommitCalendarEventFields = (
  update: CalendarEventFieldUpdate,
) => Promise<boolean | "pending" | "discarded">;

export function CalendarEventInlineFields({
  event,
  field,
  readOnly,
  onCommit,
}: {
  event: CalendarEvent;
  field: "attachments" | "description";
  readOnly: boolean;
  onCommit: CommitCalendarEventFields;
}) {
  const t = useT();
  const [description, setDescription] = useState(event.description ?? "");
  const [attachments, setAttachments] = useState(event.attachments ?? []);
  const attachmentsKey = JSON.stringify(event.attachments ?? []);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const cancelBlur = useRef(false);
  const activeEvent = useRef(event.id);
  activeEvent.current = event.id;
  const savedDescription = useRef(event.description ?? "");
  const describedEvent = useRef(event.id);
  useEffect(() => {
    setSaving(false);
    setSaveError(false);
  }, [event.id]);
  useEffect(() => {
    const before = savedDescription.current;
    const fresh = event.description;
    const sameEvent = describedEvent.current === event.id;
    describedEvent.current = event.id;
    savedDescription.current = fresh;
    setDescription((current) =>
      sameEvent && current !== before ? current : fresh,
    );
  }, [event.id, event.description]);
  useEffect(() => {
    setAttachments(JSON.parse(attachmentsKey));
  }, [event.id, attachmentsKey]);
  const commit = async (update: CalendarEventFieldUpdate) => {
    if (readOnly || saving) return false;
    const id = event.id;
    setSaving(true);
    setSaveError(false);
    try {
      const ok = await onCommit(update);
      if (activeEvent.current === id) {
        setSaveError(ok === false);
        if (ok === "discarded") {
          setAttachments(event.attachments ?? []);
          setDescription(event.description ?? "");
        }
      }
      if (
        ok === true &&
        activeEvent.current === id &&
        update.description !== undefined
      ) {
        savedDescription.current = update.description;
      }
      return ok;
    } catch {
      if (activeEvent.current === id) setSaveError(true);
      return false;
    } finally {
      if (activeEvent.current === id) setSaving(false);
    }
  };
  const discardOnEscape = (key: KeyboardEvent<HTMLDivElement>) => {
    if (
      key.key !== "Escape" ||
      key.nativeEvent.isComposing ||
      key.keyCode === 229
    )
      return;
    key.stopPropagation();
    const focused = key.currentTarget.querySelector<HTMLElement>(":focus");
    cancelBlur.current = Boolean(focused);
    setDescription(savedDescription.current);
    focused?.blur();
  };
  return (
    <div
      className={`calendar-event-inline-field calendar-event-inline-field--${field}`}
      aria-busy={saving}
      data-empty={field === "description" && !description ? "true" : undefined}
      onBlur={(blur) => {
        if (cancelBlur.current) {
          cancelBlur.current = false;
          return;
        }
        if (blur.currentTarget.contains(blur.relatedTarget as Node | null))
          return;
        if (field === "description" && description !== savedDescription.current)
          void commit({ description });
      }}
      onKeyDownCapture={field === "description" ? discardOnEscape : undefined}
      onKeyDown={field === "attachments" ? discardOnEscape : undefined}
    >
      {field === "attachments" ? (
        <EventAttachmentsInput
          fieldName="links"
          attachments={attachments}
          readOnly={readOnly || saving}
          onChange={(next) => {
            setAttachments(next);
            void commit({ attachments: next });
          }}
        />
      ) : (
        <EventDescriptionField
          value={description}
          readOnly={readOnly || saving}
          onChange={setDescription}
        />
      )}
      {saveError ? (
        <div role="alert">{t("calendarStudio.changeFailed")}</div>
      ) : null}
    </div>
  );
}
