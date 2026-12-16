import { useT } from "@agent-native/core/client/i18n";
import { IconCalendarRepeat } from "@tabler/icons-react";
import { useEffect, useState } from "react";

import {
  BOOKING_DURATIONS,
  type BookingPage,
} from "../../../shared/booking-pages";
import type { BookingPageDraft } from "../mail/use-booking-pages";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";

const WEEKDAYS = [
  { day: 0, labelKey: "mail.bookingEditor.sun" },
  { day: 1, labelKey: "mail.bookingEditor.mon" },
  { day: 2, labelKey: "mail.bookingEditor.tue" },
  { day: 3, labelKey: "mail.bookingEditor.wed" },
  { day: 4, labelKey: "mail.bookingEditor.thu" },
  { day: 5, labelKey: "mail.bookingEditor.fri" },
  { day: 6, labelKey: "mail.bookingEditor.sat" },
] as const;

export interface BookingPageEditorDialogProps {
  open: boolean;
  initial?: BookingPage | null;
  submitLabel?: string;
  onOpenChange: (open: boolean) => void;
  onSave: (draft: BookingPageDraft) => Promise<void>;
}

export function BookingPageEditorDialog({
  open,
  initial,
  submitLabel,
  onOpenChange,
  onSave,
}: BookingPageEditorDialogProps) {
  const t = useT();
  const [name, setName] = useState("");
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [startHour, setStartHour] = useState<number>(9);
  const [endHour, setEndHour] = useState<number>(17);
  const [location, setLocation] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(
      initial?.name ?? t("mail.bookingEditor.defaultName", { minutes: 30 }),
    );
    setDurationMinutes(initial?.durationMinutes ?? 30);
    setDays(
      initial && initial.days.length > 0 ? [...initial.days] : [1, 2, 3, 4, 5],
    );
    setStartHour(initial?.startHour ?? 9);
    setEndHour(initial?.endHour ?? 17);
    setLocation(initial?.location ?? "");
    setSaving(false);
    setError(null);
  }, [open, initial, t]);

  const toggleDay = (day: number) => {
    setDays((previous) =>
      previous.includes(day)
        ? previous.filter((d) => d !== day)
        : [...previous, day].sort((a, b) => a - b),
    );
  };

  const valid =
    name.trim().length > 0 && days.length > 0 && endHour > startHour;

  const handleSubmit = async () => {
    if (!valid || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSave({
        ...(initial ? { id: initial.id } : {}),
        name: name.trim(),
        durationMinutes,
        days,
        startHour,
        endHour,
        location: location.trim(),
      });
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("mail.bookingEditor.saveFailed"),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        className="max-w-md"
        data-testid="booking-page-editor-dialog"
      >
        <div className="flex items-center gap-2">
          <IconCalendarRepeat
            aria-hidden="true"
            className="size-4 text-muted-foreground"
          />
          <DialogTitle className="text-base font-medium">
            {initial
              ? t("mail.bookingEditor.editTitle")
              : t("mail.bookingEditor.createTitle")}
          </DialogTitle>
        </div>

        <form
          className="mt-3 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void handleSubmit();
          }}
        >
          <label className="block space-y-1 text-xs font-medium text-muted-foreground">
            <span>{t("mail.bookingEditor.title")}</span>
            <Input
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("mail.bookingEditor.defaultName", { minutes: 30 })}
            />
          </label>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-muted-foreground">
              {t("mail.bookingEditor.duration")}
            </span>
            <div className="flex flex-wrap gap-1.5" role="group">
              {BOOKING_DURATIONS.map((minutes) => (
                <Button
                  key={minutes}
                  type="button"
                  size="sm"
                  variant={
                    durationMinutes === minutes ? "secondary" : "outline"
                  }
                  aria-pressed={durationMinutes === minutes}
                  onClick={() => {
                    const prevDefault = t("mail.bookingEditor.defaultName", {
                      minutes: durationMinutes,
                    });
                    setDurationMinutes(minutes);
                    if (name.trim() === prevDefault) {
                      setName(t("mail.bookingEditor.defaultName", { minutes }));
                    }
                  }}
                >
                  {t("mail.bookingEditor.durationShort", { minutes })}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-muted-foreground">
              {t("mail.bookingEditor.days")}
            </span>
            <div className="flex flex-wrap gap-1" role="group">
              {WEEKDAYS.map(({ day, labelKey }) => {
                const active = days.includes(day);
                return (
                  <Button
                    key={day}
                    type="button"
                    size="sm"
                    variant={active ? "secondary" : "outline"}
                    aria-pressed={active}
                    className="h-7 px-2 text-xs"
                    onClick={() => toggleDay(day)}
                  >
                    {t(labelKey)}
                  </Button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1 text-xs font-medium text-muted-foreground">
              <span>{t("mail.bookingEditor.startHour")}</span>
              <Input
                type="number"
                min={0}
                max={23}
                value={startHour}
                onChange={(e) => setStartHour(Number(e.target.value))}
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-muted-foreground">
              <span>{t("mail.bookingEditor.endHour")}</span>
              <Input
                type="number"
                min={1}
                max={24}
                value={endHour}
                onChange={(e) => setEndHour(Number(e.target.value))}
              />
            </label>
          </div>

          <label className="block space-y-1 text-xs font-medium text-muted-foreground">
            <span>{t("mail.bookingEditor.location")}</span>
            <Input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder={t("mail.bookingEditor.locationPlaceholder")}
            />
          </label>

          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
            >
              {t("mail.bookingEditor.cancel")}
            </Button>
            <Button
              type="submit"
              data-testid="booking-page-save"
              disabled={!valid || saving}
            >
              {saving
                ? t("mail.bookingEditor.saving")
                : (submitLabel ??
                  (initial
                    ? t("mail.bookingEditor.saveChanges")
                    : t("mail.bookingEditor.saveBookingPage")))}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
