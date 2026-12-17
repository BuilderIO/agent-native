import { useT } from "@agent-native/core/client/i18n";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { IconMinus, IconPlus } from "@tabler/icons-react";
import { useEffect, useRef, useState, type ComponentProps } from "react";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { CalendarToolbar } from "@/components/views/CalendarStudioViews";
import {
  calendarDayCountViewMode,
  type CalendarDayCount,
  type CalendarViewMode,
} from "@/lib/calendar-dates";
import {
  isCalendarPhoneViewport,
  subscribeCalendarViewport,
} from "@/lib/calendar-phone-viewport";

type CalendarStudioToolbarSurfaceProps = ComponentProps<
  typeof CalendarToolbar
> & {
  googleCalendarPaused?: boolean;
  showOfferStateError: boolean;
  offerStateFetching: boolean;
  onRetryOfferState: () => void;
  showGoogleConnectOffer: boolean;
  connectCalendarDialogEmail: string;
  onConnectGoogleCalendar: () => void;
};

export function CalendarStudioToolbarSurface({
  googleCalendarPaused = false,
  showOfferStateError,
  offerStateFetching,
  onRetryOfferState,
  showGoogleConnectOffer: _showGoogleConnectOffer,
  connectCalendarDialogEmail: _connectCalendarDialogEmail,
  onConnectGoogleCalendar: _onConnectGoogleCalendar,
  ...toolbarProps
}: CalendarStudioToolbarSurfaceProps) {
  const t = useT();
  return (
    <>
      <div className="relative">
        <CalendarToolbar {...toolbarProps} />
      </div>
      {googleCalendarPaused ? (
        <Alert role="status">
          <AlertDescription>
            {t("calendarStudio.googleCalendarPaused")}
          </AlertDescription>
        </Alert>
      ) : null}
      {showOfferStateError ? (
        <Alert
          variant="destructive"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <AlertDescription>
            {t("calendarStudio.connectOfferStateFailed")}
          </AlertDescription>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={offerStateFetching}
            onClick={onRetryOfferState}
          >
            {t("calendarStudio.retry")}
          </Button>
        </Alert>
      ) : null}

      {/*
 * A failed write is reported by the toast and by the editor's own inline error. The toolbar
 * banner was a third copy of the same message and the only one that reflowed the page: its
 * height moved the grid's top on every failure, so the week looked like it had shifted.
 */}
    </>
  );
}

export function CalendarPeriodLengthControl({
  mode,
  count,
  onViewChange,
}: {
  mode: CalendarViewMode;
  count: number;
  onViewChange: (view: CalendarViewMode) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(String(count));
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const commitRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        !popupRef.current?.contains(target) &&
        !triggerRef.current?.contains(target)
      ) {
        commitRef.current();
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);
  useEffect(() => {
    if (!open) setValue(String(count));
  }, [count, open]);
  useEffect(() => {
    if (mode === "month") setOpen(false);
  }, [mode]);
  useEffect(() => {
    if (!open) return;
    const closeOnPhone = () => {
      if (!isCalendarPhoneViewport()) return;
      commitRef.current();
      setOpen(false);
    };
    return subscribeCalendarViewport(closeOnPhone);
  }, [open]);
  if (mode === "month") return null;
  const change = (next: number) => {
    const bounded = Math.max(1, Math.min(31, next));
    setValue(String(bounded));
    if (bounded === count) return;
    onViewChange(
      bounded === 1
        ? "day"
        : calendarDayCountViewMode(bounded as CalendarDayCount),
    );
  };
  const commit = () => {
    const parsed = Number.parseInt(value, 10);
    if (Number.isFinite(parsed)) change(parsed);
    else setValue(String(count));
  };
  commitRef.current = commit;
  return (
    <div
      className="calendar-period-length-control"
      style={{
        position: "absolute",
        right: 0,
        top: 2,
        zIndex: 9,
        width: 20,
        height: 24,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "hsl(var(--background))",
        border: "none",
      }}
    >
      <Popover open={open} onOpenChange={setOpen} modal={false}>
        <PopoverTrigger asChild>
          <button
            ref={triggerRef}
            type="button"
            aria-label={t("calendarStudio.displayedDaysTooltip")}
            title={t("calendarStudio.displayedDaysTooltip")}
            aria-expanded={open}
            style={{
              width: 16,
              height: 16,
              display: "grid",
              placeItems: "center",
              color:
                "var(--calendar-reference-icon-button-ink, var(--calendar-text-quiet))",
              background: "transparent",
              border: "0 none currentColor",
              borderRadius: 6,
              padding: 2,
              fontSize: 13,
              fontWeight: 500,
            }}
          >
            <span
              aria-hidden="true"
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
              }}
            >
              <IconPlus size={10} />
              <IconMinus size={10} style={{ marginTop: -5 }} />
            </span>
          </button>
        </PopoverTrigger>
        <PopoverContent
          ref={popupRef}
          side="bottom"
          align="end"
          sideOffset={8}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            inputRef.current?.focus();
          }}
          onEscapeKeyDown={() => setValue(String(count))}
          className="calendar-period-length-popup !p-0 !border-0 !animate-none"
          style={{
            width: 72,
            height: 28,
            display: "flex",
            alignItems: "center",
            borderRadius: 10,
          }}
        >
          <button
            type="button"
            aria-label="Fewer days"
            disabled={count <= 1}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => change(count - 1)}
            style={{ width: 20, height: 20, margin: "4px 2px 4px 4px" }}
          >
            <IconMinus size={12} />
          </button>
          <input
            ref={inputRef}
            className="calendar-period-length-input"
            aria-label={t("calendarStudio.numberOfDays")}
            value={value}
            maxLength={2}
            onChange={(event) => setValue(event.target.value)}
            onFocus={(event) => event.currentTarget.select()}
            onClick={(event) => event.currentTarget.select()}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing || event.keyCode === 229)
                return;
              if (event.key === "Enter") {
                commit();
                setOpen(false);
              } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                event.preventDefault();
                const next = count + (event.key === "ArrowUp" ? 1 : -1);
                change(next);
                if (next >= 1 && next <= 31) {
                  requestAnimationFrame(() => inputRef.current?.select());
                }
              }
            }}
            style={{
              width: 20,
              height: 28,
              textAlign: "center",
              borderRadius: 4,
              outline: "none",
            }}
          />
          <button
            type="button"
            aria-label="More days"
            disabled={count >= 31}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => change(count + 1)}
            style={{ width: 20, height: 20, margin: "4px 4px 4px 2px" }}
          >
            <IconPlus size={12} />
          </button>
        </PopoverContent>
      </Popover>
    </div>
  );
}
