import { useLocale, useT } from "@agent-native/core/client/i18n";
import { useEffect, useId, useRef, useState } from "react";

import {
  actionErrorCode,
  actionErrorMessage,
} from "../../lib/mail-action-hooks";
import {
  primaryMailTimeZone,
  useMailSettings,
} from "../settings/mail-settings-store";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import {
  buildCalendarCreateEvent,
  CALENDAR_CREATE_TITLE_MAX_LENGTH,
  calendarCreateRepeatOptions,
  defaultEventSlot,
  parseCalendarWhenDetailed,
  weekdayNameFor,
  type CalendarCreateEventPayload,
  type CalendarCreateRepeat,
  type CalendarWhenFailureReason,
} from "./calendar-create-when";
import { registerCalendarEventEditor } from "./calendar-event-editor-bridge";

const WHEN_FAILURE_KEYS: Record<CalendarWhenFailureReason, string> = {
  unreadable: "mail.calendar.whenUnreadable",
  "invalid-time": "mail.calendar.whenInvalidTime",
  "invalid-duration": "mail.calendar.whenInvalidDuration",
};

export function CalendarCreateEventDialog({
  open,
  defaultDate,
  prefill,
  onClose,
  onCreate,
}: {
  open: boolean;
  /** The calendar day being viewed (YYYY-MM-DD); the default slot lands on it. */
  defaultDate?: string | null;
  /**
   * Seed the form from the draft the user asked to turn into an event: its
   * subject becomes the title and its body becomes the agenda. Absent for a
   * plain Create Empty Event, which opens blank.
   */
  prefill?: { title?: string; description?: string } | null;
  onClose: () => void;
  onCreate: (event: CalendarCreateEventPayload) => Promise<boolean>;
}) {
  const t = useT();
  const { locale } = useLocale();
  const mailSettings = useMailSettings();
  const defaultTimeZone = primaryMailTimeZone(mailSettings);
  const titleId = useId();
  const whenId = useId();
  const whenErrorId = useId();
  const repeatId = useId();
  const locationId = useId();
  const descriptionId = useId();
  const titleRef = useRef<HTMLInputElement>(null);
  const whenRef = useRef<HTMLInputElement>(null);
  const locationRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const saveRef = useRef<() => void>(() => {});
  // Every open, close and submit takes a new generation. A save that resolves
  // after the form was dismissed and reopened belongs to the old draft, so its
  // continuation is ignored instead of closing the new one.
  const generationRef = useRef(0);
  const pendingRef = useRef(false);
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState("");
  const [repeat, setRepeat] = useState<CalendarCreateRepeat>("none");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [pending, setPending] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    generationRef.current += 1;
    pendingRef.current = false;
    if (!open) return;
    setTitle(prefill?.title ?? "");
    setWhen("");
    setRepeat("none");
    setLocation("");
    setDescription(prefill?.description ?? "");
    setPending(false);
    setSaveError(null);
  }, [open, prefill]);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => titleRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open]);

  // The command palette drives this open form through the bridge.
  useEffect(() => {
    if (!open) return;
    const fields = {
      title: titleRef,
      when: whenRef,
      location: locationRef,
      description: descriptionRef,
    };
    return registerCalendarEventEditor({
      mode: "create",
      focusField: (field) =>
        requestAnimationFrame(() => fields[field].current?.focus()),
      save: () => saveRef.current(),
    });
  }, [open]);

  if (!open) return null;

  const parsedWhen = parseCalendarWhenDetailed(when, {
    now: new Date(),
    locale,
    defaultDate: defaultDate ?? null,
    ...(defaultTimeZone ? { defaultTimeZone } : {}),
  });
  const resolvedWhen = parsedWhen.ok ? parsedWhen : null;
  const whenFailure = parsedWhen.ok ? null : parsedWhen.reason;
  const repeatAnchor =
    resolvedWhen?.start ??
    defaultEventSlot(new Date(), defaultDate, defaultTimeZone);
  const repeatOptions = calendarCreateRepeatOptions(
    weekdayNameFor(repeatAnchor, locale),
    t,
  );
  const canSave = title.trim().length > 0 && resolvedWhen !== null && !pending;

  const submit = async () => {
    if (pendingRef.current) return;
    const built = buildCalendarCreateEvent(
      { title, when, repeat, location, description },
      {
        now: new Date(),
        locale,
        defaultDate: defaultDate ?? null,
        ...(defaultTimeZone ? { defaultTimeZone } : {}),
      },
    );
    if (!built.ok) return;
    pendingRef.current = true;
    const generation = ++generationRef.current;
    setPending(true);
    setSaveError(null);
    try {
      const saved = await onCreate(built.payload);
      if (generationRef.current !== generation) return;
      if (saved) onClose();
      else setSaveError(t("mail.calendar.saveEventError"));
    } catch (error) {
      if (generationRef.current !== generation) return;
      setSaveError(
        actionErrorCode(error) === "unauthenticated" ||
          (error as { status?: number } | null)?.status === 401
          ? t("mail.calendar.saveEventSignIn")
          : actionErrorMessage(error, t("mail.calendar.saveEventError")),
      );
    } finally {
      if (generationRef.current === generation) {
        pendingRef.current = false;
        setPending(false);
      }
    }
  };

  saveRef.current = () => {
    if (canSave) void submit();
  };

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        closeLabel={t("mail.calendar.close")}
      >
        <DialogTitle>{t("mail.calendar.newEvent")}</DialogTitle>
        <form
          noValidate
          onKeyDown={(event) => {
            const primary = /Mac|iPod|iPhone|iPad/.test(navigator.platform)
              ? event.metaKey && !event.ctrlKey
              : event.ctrlKey && !event.metaKey;
            if (
              event.defaultPrevented ||
              event.key !== "Enter" ||
              event.nativeEvent.isComposing ||
              event.altKey ||
              event.shiftKey ||
              !primary
            )
              return;
            event.preventDefault();
            event.stopPropagation();
            if (!event.repeat && canSave) void submit();
          }}
          onSubmit={(event) => {
            event.preventDefault();
            if (canSave) void submit();
          }}
        >
          <div className="flex flex-col gap-3">
            <label htmlFor={titleId} className="sr-only">
              {t("mail.calendar.event")}
            </label>
            <Input
              id={titleId}
              ref={titleRef}
              value={title}
              placeholder={t("mail.calendar.eventTitlePlaceholder")}
              maxLength={CALENDAR_CREATE_TITLE_MAX_LENGTH}
              autoComplete="off"
              spellCheck
              onChange={(event) => {
                setTitle(event.target.value);
                setSaveError(null);
              }}
            />
            <label htmlFor={whenId} className="text-sm text-muted-foreground">
              {t("mail.calendar.when")}
            </label>
            {/* The quick-add grammar this field accepts is English-only (the
 reminder parser reads English date and time words), so the
 example is not translatable: a translated example would
 advertise input the parser cannot read. */}
            <Input
              id={whenId}
              ref={whenRef}
              value={when}
              placeholder="tomorrow 2 pm 30 min new york" // i18n-ignore
              aria-invalid={whenFailure !== null}
              aria-describedby={whenFailure ? whenErrorId : undefined}
              autoComplete="off"
              onChange={(event) => {
                setWhen(event.target.value);
                setSaveError(null);
              }}
            />
            {whenFailure ? (
              <p
                id={whenErrorId}
                className="text-sm text-destructive"
                role="alert"
              >
                {t(WHEN_FAILURE_KEYS[whenFailure])}
              </p>
            ) : null}
            <label htmlFor={repeatId} className="text-sm text-muted-foreground">
              {t("mail.calendar.repeat")}
            </label>
            <select
              id={repeatId}
              className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
              value={repeat}
              onChange={(event) => {
                setRepeat(event.target.value as CalendarCreateRepeat);
                setSaveError(null);
              }}
            >
              {repeatOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
            <label
              htmlFor={locationId}
              className="text-sm text-muted-foreground"
            >
              {t("mail.calendar.location")}
            </label>
            <Input
              id={locationId}
              ref={locationRef}
              value={location}
              autoComplete="off"
              onChange={(event) => {
                setLocation(event.target.value);
                setSaveError(null);
              }}
            />
            <label
              htmlFor={descriptionId}
              className="text-sm text-muted-foreground"
            >
              {t("mail.calendar.about")}
            </label>
            <Textarea
              id={descriptionId}
              ref={descriptionRef}
              value={description}
              placeholder={t("mail.calendar.notesPlaceholder")}
              rows={3}
              onChange={(event) => {
                setDescription(event.target.value);
                setSaveError(null);
              }}
            />
          </div>
          {saveError ? (
            <p className="mt-3 text-sm text-destructive" role="alert">
              {saveError}
            </p>
          ) : null}
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" type="button" onClick={onClose}>
              {t("mail.calendar.cancel")}
            </Button>
            <Button type="submit" disabled={!canSave}>
              {t("mail.calendar.save")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
