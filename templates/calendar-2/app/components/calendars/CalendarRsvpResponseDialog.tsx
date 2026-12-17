import { useT } from "@agent-native/core/client/i18n";
import { useEffect, useRef, useState } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/house/ActionMenu";
import { useFormDialog } from "@/components/house/dialogs";
import { Button, Textarea } from "@/components/house/forms";

import { calendarRsvpResponseCopy } from "./calendar-rsvp-response-copy";
import { CalendarRecurringScopeChoices } from "./CalendarRecurringScopeChoices";

/**
 * Asks a repeat-event invitee which events an answer applies to before it is committed, and lets
 * them leave a note for the organizer. The scope choices are hidden when the provider cannot
 * address the rest of the series; the note is always offered.
 */
export function CalendarRsvpResponseDialog({
  open,
  eventTitle,
  organizerName,
  recurringScope = true,
  pending = false,
  canSaveFollowing,
  initialNote = "",
  source = "respond",
  revision: answerRevision = 0,
  initialStatus,
  onOpenChange,
  onSave,
}: {
  open: boolean;
  source?: "respond" | "edit-note";
  /**
 * The caller's identity for "this answer". A changed revision is a new answer (reset the
 * draft, scope and status); an unchanged one keeps them while the event title refreshes.
 */
  revision?: number;
  initialStatus?: "accepted" | "declined" | "tentative" | undefined;
  eventTitle?: string | undefined;
  organizerName?: string | undefined;
  /**
 * The event is part of a series, so "this or all events" is a real choice. The choices are hidden
 * when the series cannot be addressed.
 */
  recurringScope?: boolean;
  pending?: boolean;
  canSaveFollowing?: boolean;
  initialNote?: string;
  onOpenChange: (open: boolean) => void;
  onSave: (
    scope: "single" | "all" | "following",
    note: string,
    status?: "accepted" | "declined" | "tentative",
  ) => void | boolean | Promise<void | boolean>;
}) {
  const t = useT();
  const {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
  } = useFormDialog();
  const [scope, setScope] = useState<"single" | "all" | "following">("single");
  const [note, setNote] = useState(initialNote);
  // Each answer starts clean. The mount is keyed per pending answer, and this
  // re-seeds as well, so a note or a scope choice cannot reach the next event's
  // organizer even when the same dialog instance is reused.
  useEffect(() => {
    if (!open) return;
    setScope("single");
    setNote(initialNote);
  }, [open, initialNote, answerRevision]);
  const [status, setStatus] = useState<"accepted" | "declined" | "tentative">(
    initialStatus ?? "accepted",
  );
  useEffect(() => {
    if (!open) return;
    setStatus(initialStatus ?? "accepted");
  }, [open, initialStatus, answerRevision]);
  // A second click must not send the update twice, and a refused save keeps the dialog and
  // the draft so the retry does not have to be typed again (team-QA row 191's specs).
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const savingRef = useRef(false);
  // Each opening is its own answer: an older save that resolves after the dialog was reopened
  // must not touch the new answer's state or close it.
  const revision = useRef(0);
  useEffect(() => {
    revision.current += 1;
    savingRef.current = false;
    if (!open) return;
    setSaving(false);
    setFailed(false);
  }, [open, answerRevision]);
  useEffect(() => {
    return () => {
      revision.current += 1;
      savingRef.current = false;
    };
  }, []);
  const submit = async () => {
    if (pending || savingRef.current) return;
    const mine = revision.current;
    savingRef.current = true;
    setSaving(true);
    setFailed(false);
    try {
      // The Going? menu only exists in the edit-repeat form, so a one-off answer keeps the
      // two-argument contract its callers already use. Passing an explicit `undefined` third
      // argument instead broke that contract (row 191's spec caught it).
      const result = editingRepeat
        ? onSave(selected, note, status)
        : onSave(selected, note);
      onOpenChange(false);
      if (result && typeof result === "object" && "then" in result)
        void Promise.resolve(result).catch(() => {
          if (revision.current === mine) {
            savingRef.current = false;
            setSaving(false);
            setFailed(true);
          }
        });
    } catch {
      if (revision.current === mine) {
        savingRef.current = false;
        setSaving(false);
        setFailed(true);
      }
    }
  };
  const copy = calendarRsvpResponseCopy({
    eventTitle,
    organizerName,
    recurring: recurringScope,
    t,
  });
  const editingRepeat =
    source === "edit-note" && recurringScope && Boolean(eventTitle);
  const busy = Boolean(pending || saving);
  const selected =
    scope === "following" && !canSaveFollowing ? "single" : scope;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="calendar-rsvp-response-dialog"
        {...(copy.description ? {} : { "aria-describedby": undefined })}
      >
        <DialogHeader>
          <DialogTitle>
            {editingRepeat
              ? t("calendarStudio.editRepeatEventWithTitle", {
                  title: eventTitle,
                })
              : copy.title}
          </DialogTitle>
          {copy.description ? (
            <DialogDescription>{copy.description}</DialogDescription>
          ) : null}
        </DialogHeader>
        {recurringScope ? (
          <div className="flex flex-col gap-1.5">
            <CalendarRecurringScopeChoices
              value={selected}
              following={Boolean(canSaveFollowing)}
              onChange={setScope}
            />
          </div>
        ) : null}
        <Textarea
          autoFocus={editingRepeat}
          disabled={busy}
          maxLength={1024}
          aria-label={copy.notePlaceholder}
          placeholder={copy.notePlaceholder}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || event.keyCode === 229) return;
            if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
              event.preventDefault();
              void submit();
            }
          }}
          rows={4}
        />
        {editingRepeat ? (
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium">
              {t("calendarStudio.goingQuestion")}
            </span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  aria-label={t("calendarStudio.goingQuestion")}
                >
                  {t(`calendarStudio.response${status}`)}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuRadioGroup
                  value={status}
                  onValueChange={(value) =>
                    setStatus(value as "accepted" | "declined" | "tentative")
                  }
                >
                  <DropdownMenuRadioItem value="accepted" indicator="check">
                    {t("calendarStudio.responseaccepted")}
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="declined" indicator="check">
                    {t("calendarStudio.responsedeclined")}
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="tentative" indicator="check">
                    {t("calendarStudio.responsetentative")}
                  </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ) : null}
        {failed ? (
          <p role="alert" className="text-sm text-destructive">
            {t("calendarStudio.changeFailed")}
          </p>
        ) : null}
        <DialogFooter>
          <Button
            type="button"
            variant={editingRepeat ? "outline" : "outline-destructive"}
            onClick={() => onOpenChange(false)}
          >
            {editingRepeat
              ? t("calendarStudio.cancel")
              : t("calendarStudio.discardChange", { count: 1 })}
          </Button>
          <Button type="button" disabled={busy} onClick={() => void submit()}>
            {editingRepeat
              ? t("calendarStudio.sendUpdates")
              : copy.confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
