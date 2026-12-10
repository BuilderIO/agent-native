import {
  parseScrubRelativeExpression,
  type ScrubInputChangeMeta,
  type ScrubInputProps,
} from "@agent-native/toolkit/design-tweaks";
import {
  PropertyNumber,
  type PropertyEdit,
  type PropertyRelativeEdit,
} from "@agent-native/toolkit/ui/base-ui/layout-properties";
import { cancelActiveNumberFieldScrubs } from "@agent-native/toolkit/ui/base-ui/number-field";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";

export {
  type ScrubInputChangeMeta,
  type ScrubInputProps,
} from "@agent-native/toolkit/design-tweaks";

const SCRUB_FIELD_SELECTOR = ".number-field input[data-design-history-hotkeys]";

export function readVisualScrubInputs() {
  return [
    ...document.querySelectorAll<HTMLInputElement>(SCRUB_FIELD_SELECTOR),
  ].map((input) => ({
    label: input.getAttribute("aria-label") ?? "",
    shown: input.value,
  }));
}

export const cancelActiveScrubInputs = cancelActiveNumberFieldScrubs;

/** Pixel lengths show as bare numbers and angles in degrees as °. */
export function inspectorDisplayUnit(
  unit: string | undefined,
): string | undefined {
  if (unit === "px") return "";
  if (unit === "deg") return "°";
  return unit;
}

export function ScrubInput({
  label,
  value,
  onChange,
  id,
  step = 1,
  unit,
  displayUnit = inspectorDisplayUnit(unit),
  min,
  max,
  precision,
  icon: Icon,
  prefix = Icon ? "icon" : "label",
  disabled = false,
  placeholder,
  mixed = false,
  mixedLabel,
  textValue,
  tokenChip,
  onTextCommit,
  allowRelativeExpressions = true,
  className,
  ariaLabel,
  tooltipLabel,
  steppers = false,
  decrementLabel = "Decrease",
  incrementLabel = "Increase",
  trailing,
  onInputKeyDown,
  onDraftChange,
  inputAriaProps,
  apiRef,
}: ScrubInputProps) {
  const onEdit = (edit: PropertyEdit<number>) => {
    if (edit.phase === "cancel") {
      onChange(value, { source: "scrub", phase: "cancel" });
      return;
    }
    onChange(edit.value, {
      source: edit.source ?? "commit",
      phase: edit.phase,
      ...(edit.altKey ? { altKey: true } : {}),
    });
  };
  const onRelativeEdit = ({
    expression,
    delta,
    altKey,
  }: PropertyRelativeEdit) => {
    if (delta !== undefined) {
      onChange(delta, {
        source: "keyboard",
        phase: "commit",
        relativeDelta: delta,
        ...(altKey ? { altKey: true } : {}),
      });
      return;
    }
    const options = {
      ...(unit !== undefined && { unit }),
      ...(displayUnit !== undefined && { displayUnit }),
      ...(min !== undefined && { min }),
      ...(max !== undefined && { max }),
      ...(precision !== undefined && { precision }),
    };
    onChange(
      parseScrubRelativeExpression(expression, value, options)?.value ?? value,
      {
        source: "commit",
        expression,
        phase: "commit",
        relativeExpression: { expression, ...options },
      },
    );
  };
  const commitMeta = (text: string): ScrubInputChangeMeta => ({
    source: "commit",
    expression: text,
    phase: "commit",
  });
  return (
    <PropertyNumber
      bare
      label={ariaLabel ?? label}
      {...(id !== undefined && { id })}
      {...(className !== undefined && { className })}
      value={mixed ? null : value}
      step={step}
      {...(min !== undefined && { min })}
      {...(max !== undefined && { max })}
      disabled={disabled}
      {...((mixed ? (mixedLabel ?? "Mixed") : placeholder) !== undefined && {
        placeholder: mixed ? (mixedLabel ?? "Mixed") : placeholder,
      })}
      expressions={{
        ...(unit !== undefined && { unit }),
        ...(displayUnit !== undefined && { displayUnit }),
        ...(precision !== undefined && { precision }),
        relativeOperators: allowRelativeExpressions ? "+*/" : "",
      }}
      textValue={mixed ? undefined : textValue}
      tokenChip={mixed ? undefined : tokenChip}
      onEdit={onEdit}
      onRelativeEdit={onRelativeEdit}
      {...(onTextCommit && {
        onTextCommit: (text: string) => onTextCommit(text, commitMeta(text)),
      })}
      {...(onDraftChange && { onDraftChange })}
      onKeyDown={(event) => {
        if (onInputKeyDown?.(event) === true) event.preventDefault();
      }}
      inputProps={{ ...inputAriaProps, "data-design-history-hotkeys": "true" }}
      {...(apiRef && { apiRef })}
      {...(steppers && {
        steppers: { decrement: decrementLabel, increment: incrementLabel },
      })}
      prefix={
        steppers ? undefined : (
          <Tooltip>
            <TooltipTrigger
              render={<span className="inline-flex items-center gap-1" />}
            >
              {Icon ? <Icon aria-hidden={true} /> : null}
              <span className={prefix === "icon" ? "sr-only" : undefined}>
                {label}
              </span>
            </TooltipTrigger>
            <TooltipPopup>{tooltipLabel ?? ariaLabel ?? label}</TooltipPopup>
          </Tooltip>
        )
      }
      suffix={trailing}
    />
  );
}
