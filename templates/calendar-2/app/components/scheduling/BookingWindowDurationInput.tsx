import { IconX } from "@tabler/icons-react";
import { useEffect, useId, useRef, useState } from "react";

import { Button, Input } from "@/components/house/forms";
import { useIsHouseSkin } from "@/components/house/kit";

import {
  parseSchedulingDurationInput,
  type SchedulingDurationUnit,
} from "./booking-window-duration";
import { BookingDurationSelect } from "./BookingDurationSelect";

export type BookingDurationProps = {
  ariaLabel: string;
  allowEmpty?: boolean;
  clearLabel?: string;
  emptyValueLabel: string;
  formatValue: (minutes: number | null) => string;
  inputClassName?: string;
  invalid?: boolean;
  isValid?: (minutes: number | null) => boolean;
  normalizeOnCommit?: boolean;
  onChange: (minutes: number | null) => void;
  onInvalidChange?: (invalid: boolean) => void;
  suggestions: readonly number[];
  valueMinutes: number | null;
  units: readonly SchedulingDurationUnit[];
  defaultUnit: SchedulingDurationUnit;
  placeholder: string;
  visualSuffix?: string;
};

export function BookingWindowDurationInput(props: BookingDurationProps) {
  const house = useIsHouseSkin();
  return house ? (
    <BookingDurationSelect {...props} />
  ) : (
    <ReferenceDurationInput {...props} />
  );
}

function ReferenceDurationInput({
  ariaLabel,
  allowEmpty = true,
  clearLabel,
  emptyValueLabel,
  formatValue,
  inputClassName,
  invalid = false,
  isValid,
  normalizeOnCommit = false,
  onChange,
  onInvalidChange,
  suggestions,
  valueMinutes,
  units,
  defaultUnit,
  placeholder,
  visualSuffix,
}: BookingDurationProps) {
  const listId = `booking-window-options-${useId().replace(/:/g, "")}`;
  const lastValue = useRef(valueMinutes);
  const [text, setText] = useState(() => formatValue(valueMinutes));
  const hasVisualSuffix = Boolean(
    visualSuffix && !invalid && valueMinutes !== null && text,
  );

  useEffect(() => {
    if (lastValue.current === valueMinutes) return;
    lastValue.current = valueMinutes;
    setText(formatValue(valueMinutes));
  }, [formatValue, valueMinutes]);

  const restore = () => {
    setText(formatValue(valueMinutes));
    onInvalidChange?.(false);
  };

  const commit = () => {
    if (onInvalidChange && text === formatValue(valueMinutes)) {
      onInvalidChange(false);
      return;
    }
    const minutes = parseSchedulingDurationInput(
      text,
      units,
      defaultUnit,
      emptyValueLabel,
    );
    if (
      minutes === undefined ||
      (minutes === null && !allowEmpty) ||
      (isValid && !isValid(minutes))
    ) {
      if (onInvalidChange) onInvalidChange(true);
      else restore();
      return;
    }
    onInvalidChange?.(false);
    lastValue.current = minutes;
    if (normalizeOnCommit) setText(formatValue(minutes));
    if (minutes !== valueMinutes) onChange(minutes);
  };

  return (
    <>
      <Input
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        className={inputClassName ?? "scheduling-draft-window-duration-input"}
        list={listId}
        onBlur={commit}
        onChange={(event) => setText(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit();
          }
          if (event.key === "Escape") {
            event.preventDefault();
            restore();
          }
        }}
        placeholder={placeholder}
        type="text"
        value={text}
        data-overlay-suffix={hasVisualSuffix ? "true" : undefined}
      />
      {hasVisualSuffix ? (
        <span
          aria-hidden="true"
          className="scheduling-draft-window-duration-overlay"
        >
          <span className="scheduling-draft-window-duration-overlay-value">
            {text}
          </span>
          <span className="scheduling-draft-window-duration-overlay-suffix">
            {visualSuffix}
          </span>
        </span>
      ) : null}
      {allowEmpty && clearLabel && valueMinutes !== null ? (
        <Button
          aria-label={clearLabel}
          className="scheduling-draft-window-clear"
          onClick={() => {
            onInvalidChange?.(false);
            lastValue.current = null;
            setText(formatValue(null));
            onChange(null);
          }}
          size="icon-xs"
          type="button"
          variant="ghost"
        >
          <IconX size={12} aria-hidden="true" />
        </Button>
      ) : null}
      <datalist id={listId}>
        {suggestions.map((minutes) => (
          <option key={minutes} value={formatValue(minutes)} />
        ))}
      </datalist>
    </>
  );
}
