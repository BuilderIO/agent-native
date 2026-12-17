import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/base-ui/select";
import { useLayoutEffect, useRef, useState } from "react";

import { Input } from "@/components/house/forms";
import { useCalendarHouseSurface } from "@/components/house/kit";

import { parseSchedulingDurationInput } from "./booking-window-duration";
import type { BookingDurationProps } from "./BookingWindowDurationInput";

const CUSTOM = "custom";
const UNLIMITED = "unlimited";

export function BookingDurationSelect({
  ariaLabel,
  allowEmpty = true,
  emptyValueLabel,
  formatValue,
  suggestions,
  valueMinutes,
  defaultUnit,
  units,
  isValid,
  invalid,
  onInvalidChange,
  onChange,
}: BookingDurationProps) {
  const t = useT();
  const { locale } = useLocale();
  const surface = useCalendarHouseSurface("menu", "menu.surface");
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const returnFocus = useRef(false);
  const customRequested = useRef(false);
  const [custom, setCustom] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const editing = custom !== null;
  useLayoutEffect(() => {
    if (editing) {
      input.current?.focus();
      if (customRequested.current) input.current?.select();
    } else if (returnFocus.current) {
      returnFocus.current = false;
      trigger.current?.focus({ preventScroll: true });
    }
  }, [editing]);

  // Values stay in minutes. Only the menu uses localized, long unit names.
  const label = (minutes: number) => {
    if (allowEmpty) return formatValue(minutes);
    const hours = minutes >= 60 && minutes % 30 === 0;
    return new Intl.NumberFormat(locale, {
      style: "unit",
      unit: hours ? "hour" : "minute",
      unitDisplay: "long",
    }).format(hours ? minutes / 60 : minutes);
  };
  const options = [...suggestions];
  if (valueMinutes !== null && !options.includes(valueMinutes)) {
    options.push(valueMinutes);
    options.sort((a, b) => a - b);
  }
  const items = options.map((minutes) => ({
    value: String(minutes),
    label: label(minutes),
  }));
  if (allowEmpty) items.unshift({ value: UNLIMITED, label: emptyValueLabel });

  function finish(minutes: number | null, focus = false) {
    customRequested.current = false;
    returnFocus.current = focus;
    setCustom(null);
    setError(false);
    onInvalidChange?.(false);
    if (minutes !== valueMinutes) onChange(minutes);
  }

  function commit(focus: boolean) {
    if (custom === null) return;
    if (custom === formatValue(valueMinutes))
      return finish(valueMinutes, focus);
    const minutes = parseSchedulingDurationInput(
      custom,
      units,
      defaultUnit,
      emptyValueLabel,
    );
    if (
      minutes === undefined ||
      (minutes === null && !allowEmpty) ||
      (isValid && !isValid(minutes))
    ) {
      if (!focus && !onInvalidChange) return finish(valueMinutes);
      setError(true);
      onInvalidChange?.(true);
      return;
    }
    finish(minutes, focus);
  }

  return (
    <>
      <span className="scheduling-duration-label">{ariaLabel}</span>
      {editing ? (
        <Input
          ref={input}
          aria-label={ariaLabel}
          aria-invalid={error || invalid || undefined}
          value={custom}
          placeholder={formatValue(suggestions[0] ?? 1)}
          onChange={(event) => {
            setCustom(event.currentTarget.value);
            setError(false);
          }}
          onBlur={() => commit(false)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Enter" || event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              if (event.key === "Enter") commit(true);
              else finish(valueMinutes, true);
            }
          }}
        />
      ) : (
        <Select<string>
          aria-label={ariaLabel}
          size="md"
          items={items}
          value={valueMinutes === null ? UNLIMITED : String(valueMinutes)}
          onOpenChange={(_, details) => {
            // The pane also handles Escape. A single key closes only the list.
            if (details.reason === "escape-key") details.event.preventDefault();
          }}
          onValueChange={(value) => {
            if (value === null) return;
            if (value === CUSTOM) {
              customRequested.current = true;
            } else finish(value === UNLIMITED ? null : Number(value));
          }}
          onOpenChangeComplete={(open) => {
            // Let the popup release focus before replacing its trigger.
            if (!open && customRequested.current) {
              setCustom(valueMinutes === null ? "" : formatValue(valueMinutes));
            }
          }}
        >
          <SelectTrigger
            ref={trigger}
            onKeyDown={(event) => {
              if (
                !event.metaKey &&
                !event.ctrlKey &&
                !event.altKey &&
                event.currentTarget.getAttribute("aria-expanded") !== "true" &&
                /^[0-9]$/.test(event.key)
              ) {
                event.preventDefault();
                setCustom(event.key);
              }
            }}
          >
            <SelectValue>
              {valueMinutes === null
                ? t("calendarStudio.scheduling.noLimit")
                : undefined}
            </SelectValue>
          </SelectTrigger>
          <SelectPopup
            {...surface}
            ref={popup}
            finalFocus={() => {
              // Restore focus on keyboard dismissal, but never steal it from a
              // field entered while the closing animation was still running.
              if (customRequested.current) return false;
              const doc = trigger.current?.ownerDocument;
              const active = doc?.activeElement;
              return (
                !active ||
                active === doc.body ||
                active === trigger.current ||
                Boolean(popup.current?.contains(active))
              );
            }}
            data-app-theme="design"
            align="end"
            variant="soft"
          >
            {items.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
            <SelectSeparator />
            <SelectItem value={CUSTOM}>{t("calendarStudio.custom")}</SelectItem>
          </SelectPopup>
        </Select>
      )}
    </>
  );
}
