import { useT } from "@agent-native/core/client/i18n";
import {
  Suspense,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
} from "react";

import {
  formatEventTime,
  inferEventTypeFromTitle,
} from "@/components/calendar-event-helpers";
import { preloadEventDescriptionEditor } from "@/components/CalendarEventDescriptionField";
import type { CalendarEventEditor as CalendarEventEditorType } from "@/components/CalendarEventEditor";
import { registerCalendarEventSurfacePreload } from "@/components/calendars/calendar-event-surface-preload";
import { CalendarEventCreatePreview } from "@/components/calendars/CalendarEventCreatePreview";
import { preloadableLazy } from "@/components/calendars/preloadable-lazy";
import { isCalendarPhoneWidthViewport } from "@/lib/calendar-phone-viewport";
import { createPlaceholderSubmitValues } from "@/lib/create-placeholder-event";

export type CalendarEventEditorProps = ComponentProps<
  typeof CalendarEventEditorType
>;

/**
 * The event editor and its description runtime are only needed once an event is
 * opened for editing or creation, so the shell loads them on demand. Splitting
 * this import keeps ~900 KB of editor runtime out of the first route chunk.
 * The fallback matches the editor's rail layout instead of leaving the panel or
 * popover blank.
 */
const {
  Component: CalendarEventEditor,
  preload: preloadCalendarEventEditor,
  isLoaded: isEditorLoaded,
} = preloadableLazy(() =>
  import("@/components/CalendarEventEditor").then(
    (module) => module.CalendarEventEditor,
  ),
);
registerCalendarEventSurfacePreload(preloadCalendarEventEditor);
registerCalendarEventSurfacePreload(preloadEventDescriptionEditor);

export function preloadCalendarEventEditorSurface(): Promise<unknown> {
  return preloadCalendarEventEditor();
}

function CalendarEventEditorPreview({
  target,
  defaultTimeZoneId,
  hourCycle,
  draftTitle = "",
  onConfirm,
  onCancel,
  onDraftTitleChange,
}: CalendarEventEditorProps & {
  draftTitle?: string;
  onConfirm: (title: string) => void;
  onDraftTitleChange?: (title: string) => void;
}) {
  const t = useT();
  const event = target.mode === "edit" ? target.event : undefined;
  if (!event)
    return (
      <CalendarEventCreatePreview
        title={draftTitle}
        onConfirm={onConfirm}
        onCancel={onCancel}
        onTitleChange={(title) => onDraftTitleChange?.(title)}
      />
    );
  const startDate = new Date(event.startAt);
  const endDate = new Date(event.endAt);
  const start = Number.isNaN(startDate.getTime())
    ? null
    : formatEventTime(
        startDate,
        defaultTimeZoneId ?? event.startTimeZone,
        hourCycle,
      );
  const end =
    event.endTimeUnspecified || Number.isNaN(endDate.getTime())
      ? null
      : formatEventTime(
          endDate,
          defaultTimeZoneId ?? event.endTimeZone ?? event.startTimeZone,
          hourCycle,
        );
  return (
    <div
      className="calendar-event-editor calendar-event-editor-preview"
      data-testid="calendar-event-editor-preview"
    >
      <section className="calendar-selected-event">
        <div
          className="calendar-selected-title"
          role="textbox"
          aria-readonly="true"
          aria-label={event.title || t("calendarStudio.newEvent")}
          tabIndex={0}
        >
          <span>{event.title || t("calendarStudio.newEvent")}</span>
        </div>
      </section>
      <div className="calendar-event-schedule-summary">
        {start ? (
          <div className="calendar-panel-row calendar-event-when-row">
            <span className="calendar-panel-row-field">
              <span className="calendar-panel-row-value">
                {event.allDay
                  ? t("calendarStudio.allDayEvent")
                  : `${start}${end ? ` – ${end}` : ""}`}
              </span>
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function LazyCalendarEventEditor(props: CalendarEventEditorProps) {
  const t = useT();
  // React holds a Suspense fallback for ~300 ms even when the editor is
  // already available. For a saved phone event we can show its real details
  // until the shared import settles, then mount the editor with current props.
  const [loading, setLoading] = useState(
    () =>
      props.target.mode === "edit" &&
      !isEditorLoaded() &&
      typeof window !== "undefined" &&
      isCalendarPhoneWidthViewport(),
  );
  useEffect(() => {
    if (!loading) return;
    let active = true;
    void preloadCalendarEventEditor().then(
      () => {
        if (active) setLoading(false);
      },
      (error: unknown) => {
        if (active)
          setLoading(() => {
            throw error;
          });
      },
    );
    return () => {
      active = false;
    };
  }, [loading]);
  const [preview, setPreview] = useState<{
    target: CalendarEventEditorProps["target"];
    title: string;
  } | null>(null);
  const pending = useRef<typeof preview>(null);
  const previewTitle = preview?.target === props.target ? preview.title : null;
  const restoredTitle =
    props.target.mode === "create" ? props.target.initialTitle : undefined;
  const draftTitle = previewTitle ?? (props.initialDraftTitle || restoredTitle);
  const setPreviewTitle = (title: string) => {
    pending.current = null;
    setPreview({ target: props.target, title });
    props.onDraftTitleChange?.(title);
  };
  // The editor runtime is ~900 KB; a person who confirms the title from the
  // lightweight preview should not wait for it to load before the create is
  // written. Build the same slot the grid shows and submit at once. Drafts the
  // full editor still has to prepare (guests, agent approval, or an inferred
  // status-event title) keep the pending handoff below.
  const submitPreviewTitle = (title: string): boolean => {
    const target = props.target;
    if (
      target.mode !== "create" ||
      target.agentDraft ||
      target.draftApproval ||
      target.initialAttendees?.length
    )
      return false;
    const values = createPlaceholderSubmitValues(
      target,
      props.calendars,
      props.defaultTimeZoneId ?? "",
      title,
    );
    if (!values) return false;
    const calendar = props.calendars.find(
      (source) => source.id === values.calendarId,
    );
    if (
      calendar?.provider === "google_calendar" &&
      calendar.primary === true &&
      inferEventTypeFromTitle(title, {
        focusTime: t("calendarStudio.focusTime"),
        outOfOffice: t("calendarStudio.outOfOffice"),
      })
    )
      return false;
    const submit = props.onSubmitFromTitle ?? props.onSubmit;
    void submit(values, 0);
    return true;
  };
  const fallback = (
    <CalendarEventEditorPreview
      {...props}
      draftTitle={draftTitle ?? ""}
      onDraftTitleChange={setPreviewTitle}
      onConfirm={(title) => {
        if (submitPreviewTitle(title)) {
          pending.current = null;
          return;
        }
        pending.current = { target: props.target, title };
      }}
    />
  );
  if (loading && props.target.mode === "edit") return fallback;
  return (
    <Suspense fallback={fallback}>
      <CalendarEventEditor
        {...props}
        consumePreviewSubmit={(title) => {
          const request = pending.current;
          pending.current = null;
          return request?.target === props.target && request.title === title;
        }}
        initialDraftTitle={draftTitle}
      />
    </Suspense>
  );
}
