import {
  IconArrowsHorizontal,
  IconArrowsVertical,
  IconGridDots,
  IconLayoutColumns,
  IconLayoutRows,
  IconLink,
  IconLinkOff,
  IconSpacingHorizontal,
  IconTextWrap,
} from "@tabler/icons-react";
import * as React from "react";

import {
  evaluateScrubExpression,
  formatScrubValue,
  getScrubStepFromEvent,
  normalizeScrubNumber,
  parseScrubRelativeExpression,
  type ScrubExpressionOptions,
} from "../../design-tweaks/scrub-input-utils.js";
import { isComposingKey } from "../is-composing-key.js";
import {
  AlignmentPicker,
  type AlignmentPickerProps,
  type AlignmentValue,
} from "./alignment-picker.js";
import { Badge } from "./badge.js";
import { Checkbox } from "./checkbox.js";
import {
  GridSizePicker,
  type GridSizePickerProps,
  type GridSize,
} from "./grid-size-picker.js";
import { InputSlot } from "./input.js";
import { InspectorField, InspectorGrid } from "./inspector.js";
import { Inline } from "./layout.js";
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldIncrement,
  NumberFieldScrubArea,
  type NumberFieldProps,
} from "./number-field.js";
import { observeFieldsetDisabled } from "./observe-fieldset-disabled.js";
import { SegmentedControl, SegmentedControlItem } from "./segmented-control.js";
import { activeElementInRoot } from "./surface-target.js";
import { Text } from "./text.js";
import { Toggle } from "./toggle.js";

/** Evaluate a mixed edit against one original value. Reject the edit if any result is null. */
export function evaluateRelativeEdit(
  expression: string,
  original: number,
  options: ScrubExpressionOptions = {},
  mixedLabel?: string,
) {
  return parseScrubRelativeExpression(
    expression,
    original,
    { ...options, roundTies: "away" },
    mixedLabel,
  );
}

export type PropertyEdit<T> =
  | {
      phase: "preview" | "commit";
      value: T;
      /** With `expressions`: what produced the edit. */
      source?: "scrub" | "keyboard" | "commit";
      altKey?: true;
    }
  | { phase: "cancel" };

/** Typed text read as math: `10+5`, `2*8`, or `+10`, `-5`, `*2`, `/2` against the previous value. */
export interface PropertyNumberExpressions {
  /** The unit typed text may carry and the value is measured in, such as "px", "deg" or "%". */
  unit?: string;
  /** What the field shows after the number. Defaults to `unit`; "" shows a bare number. */
  displayUnit?: string;
  /** Decimals the field shows and commits. Defaults to two. */
  precision?: number;
  /** The characters that begin a relative expression. Defaults to "+-*\/". */
  relativeOperators?: string;
}

/** A relative change to a mixed value, to apply to each thing the field stands for. */
export interface PropertyRelativeEdit {
  /** The change as math on the literal word `Mixed`, such as `Mixed+10` or `Mixed*2`. */
  expression: string;
  /** A keyboard nudge's signed distance. */
  delta?: number;
  altKey?: true;
}

export type PropertyTextCommit =
  | { accepted: true; displayValue: string }
  | { accepted: false };

export interface PropertyNumberApi {
  /** Drops an uncommitted draft and shows the field's value again. */
  resetDraft: () => void;
  /** Commits `text` as if it were typed into the field and Enter pressed. */
  commitText: (text: string) => void;
  focus: () => void;
  blur: () => void;
}

export interface PropertyNumberProps extends Pick<
  NumberFieldProps,
  | "id"
  | "disabled"
  | "readOnly"
  | "min"
  | "max"
  | "step"
  | "unit"
  | "format"
  | "locale"
  | "size"
  | "variant"
  | "className"
> {
  label: string;
  /** null represents a mixed or unspecified value, drawn as the placeholder. */
  value: number | null;
  placeholder?: string;
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  /** Host-owned validation message. Pass null while valid to keep its live region ready. */
  error?: string | null;
  onEdit: (edit: PropertyEdit<number>) => void;
  /** Reads typed text as math, shown with its unit, and takes ArrowUp and ArrowDown itself. */
  expressions?: PropertyNumberExpressions;
  /** Called with a typed relative expression or a keyboard nudge while `value` is null. */
  onRelativeEdit?: (edit: PropertyRelativeEdit) => void;
  /** Text shown in place of the number, such as "Auto"; typing is then read by `onTextCommit`. */
  textValue?: string | undefined;
  /** Marks the value as a bound token: a chip shows the resolved number (or `textValue`
   * without one) until the field is focused or edited. */
  tokenChip?: boolean;
  /** Reads the typed text before it is parsed as a number; with `expressions` only. */
  onTextCommit?: (text: string) => PropertyTextCommit;
  /** Reports rejected math on blur or Enter. Supply a localized `error` to explain it. */
  onInvalidExpression?: (text: string) => void;
  /** Called with the text in the field after each keystroke. */
  onDraftChange?: (text: string) => void;
  /** Runs before the field's own keys; call `preventDefault` to skip them. */
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
  /** Attributes for the input itself, such as the ARIA of a combobox. */
  inputProps?: React.AriaAttributes & {
    role?: React.AriaRole;
    title?: string | undefined;
  } & Record<`data-${string}`, string | undefined>;
  apiRef?: React.MutableRefObject<PropertyNumberApi | null>;
  /** Steppers after the text, named by these labels. */
  steppers?: { decrement: string; increment: string };
  /** Renders the field alone, with no wrapper and no `error` message. */
  bare?: boolean;
}

const RELATIVE_PATTERN = /^\s*([+\-*/])\s*(.*\S)\s*$/;

/** A controlled numeric property. Use the selection's identity as the React key
 * when changing the edit target. A scrub previews its changes and commits once.
 * Typing commits on blur or Enter. Escape discards the current gesture.
 * @import import { PropertyNumber } from "@agent-native/toolkit/ui/base-ui/layout-properties";
 */
export function PropertyNumber({
  label,
  value,
  placeholder,
  prefix,
  suffix,
  error,
  onEdit,
  expressions,
  onRelativeEdit,
  textValue,
  tokenChip = false,
  onTextCommit,
  onInvalidExpression,
  onDraftChange,
  onKeyDown,
  inputProps,
  apiRef,
  steppers,
  bare = false,
  ...props
}: PropertyNumberProps) {
  const fieldId = React.useId();
  const messageId = fieldId + "-error";
  const pending = React.useRef(false);
  const typing = React.useRef(false);
  const [revision, reset] = React.useReducer((n: number) => n + 1, 0);
  const [draftText, setDraft] = React.useState<string | null>(null);
  const [held, setHeld] = React.useState<string | null>(null);
  const [scrubbed, setScrubbed] = React.useState<number | null>(null);
  const [focused, setFocused] = React.useState(false);
  const input = React.useRef<HTMLInputElement>(null);
  const restoreSelection = React.useRef<{
    start: number;
    end: number;
    direction: HTMLInputElement["selectionDirection"];
  } | null>(null);
  const fieldsetObserver = React.useRef<MutationObserver | null>(null);
  const cleanup = React.useRef(onEdit);
  React.useLayoutEffect(() => {
    cleanup.current = onEdit;
  });
  React.useEffect(
    () => () => {
      fieldsetObserver.current?.disconnect();
      if (pending.current) cleanup.current({ phase: "cancel" });
    },
    [],
  );
  React.useLayoutEffect(() => {
    const selection = restoreSelection.current;
    restoreSelection.current = null;
    if (selection && input.current) {
      input.current.focus({ preventScroll: true });
      input.current.setSelectionRange(
        selection.start,
        selection.end,
        selection.direction ?? undefined,
      );
    }
  }, [revision]);
  React.useEffect(() => {
    if (held === null) return;
    const timer = setTimeout(() => setHeld(null), HOLD_COMMITTED_TEXT_MS);
    return () => clearTimeout(timer);
  }, [held]);
  React.useEffect(() => setHeld(null), [value]);
  const math = expressions
    ? {
        roundTies: "away" as const,
        ...(expressions.unit !== undefined && { unit: expressions.unit }),
        ...(expressions.displayUnit !== undefined && {
          displayUnit: expressions.displayUnit,
        }),
        ...(props.min !== undefined && { min: props.min }),
        ...(props.max !== undefined && { max: props.max }),
        ...(expressions.precision !== undefined && {
          precision: expressions.precision,
        }),
      }
    : undefined;
  function show(next: number | null) {
    return next === null || !math ? "" : formatScrubValue(next, math);
  }
  const chip =
    tokenChip &&
    (textValue !== undefined || value !== null) &&
    !focused &&
    draftText === null &&
    scrubbed === null;
  const currentText = math
    ? scrubbed !== null
      ? show(scrubbed)
      : (textValue ?? show(value))
    : undefined;
  function cancel(focus: boolean) {
    setScrubbed(null);
    fieldsetObserver.current?.disconnect();
    if (pending.current || error) onEdit({ phase: "cancel" });
    pending.current = false;
    typing.current = false;
    setDraft(null);
    setHeld(null);
    const field = input.current;
    restoreSelection.current =
      focus && field
        ? {
            start: field.selectionStart ?? 0,
            end: field.selectionEnd ?? 0,
            direction: field.selectionDirection,
          }
        : null;
    reset();
  }
  const cancelCurrent = React.useRef(cancel);
  React.useLayoutEffect(() => {
    cancelCurrent.current = cancel;
    if (
      (props.disabled || props.readOnly) &&
      (typing.current || pending.current)
    ) {
      const field = input.current;
      cancel(
        !props.disabled &&
          field !== null &&
          activeElementInRoot(field) === field,
      );
    }
  });
  function commit(
    next: number,
    source: "keyboard" | "commit",
    altKey: boolean,
  ) {
    pending.current = false;
    setHeld(show(next));
    onEdit({
      phase: "commit",
      value: next,
      source,
      ...(altKey ? { altKey: true } : {}),
    });
  }
  function sourceOf(reason: string): "scrub" | "keyboard" | "commit" {
    return reason === "scrub"
      ? "scrub"
      : reason === "keyboard"
        ? "keyboard"
        : "commit";
  }
  function applyText(delta?: number, altKey = false, typed?: string) {
    if (!math) return;
    const keyboard = delta !== undefined;
    const draft = typed ?? draftText;
    if (draft === null && !keyboard) return;
    const text = draft ?? held;
    const hasDraft = draft !== null && draft !== currentText;
    function clearDraft() {
      typing.current = false;
      setDraft(null);
    }
    if (!keyboard && !hasDraft) return clearDraft();
    if (hasDraft && onTextCommit && !keyboard) {
      clearDraft();
      const result = onTextCommit(draft);
      if (result.accepted) setHeld(result.displayValue);
      return;
    }
    function rejectDraft() {
      if (!keyboard && draft !== null) {
        clearDraft();
        onInvalidExpression?.(draft);
      }
    }
    const operators = expressions?.relativeOperators ?? "+-*/";
    const [, operator, operand] = hasDraft
      ? (RELATIVE_PATTERN.exec(draft) ?? [])
      : [];
    const relative =
      operator &&
      operators.includes(operator) &&
      (value !== null || onRelativeEdit)
        ? `Mixed${operator}${operand}`
        : null;
    if (value === null && onRelativeEdit) {
      const mixed =
        relative ??
        (hasDraft
          ? draft.trim().replace(/^(?:mixed|x)\s*(?=[-+*/])/i, "Mixed")
          : "Mixed");
      if (mixed.startsWith("Mixed")) {
        if (
          hasDraft &&
          (!/^Mixed[-+*/]/.test(mixed) ||
            /\bx\b/i.test(mixed) ||
            !evaluateRelativeEdit(mixed, 0, math))
        )
          return rejectDraft();
        clearDraft();
        onRelativeEdit({
          expression: keyboard ? `${mixed}+(${delta})` : mixed,
          ...(keyboard && !hasDraft ? { delta } : {}),
          ...(altKey ? { altKey: true } : {}),
        });
        return;
      }
    }
    const expression = relative ? `x${operator}${operand}` : text;
    const start =
      expression === null
        ? value
        : evaluateScrubExpression(expression, value, math.unit);
    if (start === null || !Number.isFinite(start + (delta ?? 0)))
      return rejectDraft();
    clearDraft();
    const next = normalizeScrubNumber(start + (delta ?? 0), math);
    const previous = keyboard && !hasDraft ? start : value;
    if (next !== previous)
      commit(next, keyboard ? "keyboard" : "commit", altKey);
    else setHeld(show(next));
  }
  const applyTextRef = React.useRef(applyText);
  applyTextRef.current = applyText;
  React.useImperativeHandle(
    apiRef,
    () => ({
      resetDraft: () => {
        setDraft(null);
        setHeld(null);
        typing.current = false;
      },
      commitText: (text) => applyTextRef.current(undefined, false, text),
      focus: () => input.current?.focus(),
      blur: () => input.current?.blur(),
    }),
    [],
  );
  const baseStep = typeof props.step === "number" ? props.step : 1;
  const field = (
    <NumberField
      key={revision}
      {...props}
      {...(math ? { step: baseStep } : {})}
      {...(math
        ? {
            smallStep: baseStep / 10,
            largeStep: baseStep * 10,
            inputValue: draftText ?? held ?? currentText,
          }
        : {})}
      id={props.id ?? fieldId}
      ref={input}
      aria-label={label}
      {...inputProps}
      aria-invalid={error ? true : inputProps?.["aria-invalid"]}
      aria-describedby={
        error && !bare
          ? [inputProps?.["aria-describedby"], messageId]
              .filter(Boolean)
              .join(" ")
          : inputProps?.["aria-describedby"]
      }
      value={scrubbed ?? value}
      placeholder={placeholder}
      data-token-chip={chip ? "" : undefined}
      onFocus={(event) => {
        setFocused(true);
        const field = event.currentTarget;
        if (math) field.select();
        const win = field.ownerDocument.defaultView;
        if (!win || !field.closest("fieldset")) return;
        fieldsetObserver.current?.disconnect();
        const observer = new win.MutationObserver(() => {
          if ((typing.current || pending.current) && field.matches(":disabled"))
            cancelCurrent.current(false);
        });
        fieldsetObserver.current = observer;
        observeFieldsetDisabled(field, observer);
      }}
      onInput={() => {
        typing.current = true;
      }}
      onChange={(event) => {
        if (!math) return;
        event.preventBaseUIHandler();
        typing.current = true;
        setDraft(event.target.value);
        onDraftChange?.(event.target.value);
      }}
      onPaste={(event) => {
        if (math) event.preventBaseUIHandler();
      }}
      onValueChange={(next, details) => {
        if (next !== null) {
          pending.current = true;
          if (details.reason === "scrub") setScrubbed(next);
          onEdit({
            phase: "preview",
            value: next,
            ...(math ? { source: sourceOf(details.reason) } : {}),
            ...(isAltEvent(details.event) ? { altKey: true as const } : {}),
          });
        }
      }}
      onValueCommitted={(next, details) => {
        if (input.current?.matches(":disabled, [readonly]")) return;
        typing.current = false;
        if (next === null) {
          cancel(false);
          return;
        }
        if (scrubbed !== null) {
          setScrubbed(null);
          setHeld(show(next));
        }
        if (pending.current) {
          pending.current = false;
          onEdit({
            phase: "commit",
            value: next,
            ...(math ? { source: sourceOf(details.reason) } : {}),
            ...(isAltEvent(details.event) ? { altKey: true } : {}),
          });
        }
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (math) event.preventBaseUIHandler();
        if (
          event.defaultPrevented ||
          isComposingKey(event) ||
          event.currentTarget.matches(":disabled, [readonly]")
        )
          return;
        if (
          event.key === "Escape" &&
          (typing.current || pending.current || error)
        ) {
          event.preventDefault();
          event.stopPropagation();
          cancel(true);
        } else if (event.key === "Enter") {
          event.preventDefault();
          event.currentTarget.blur();
        } else if (
          math &&
          (event.key === "ArrowUp" || event.key === "ArrowDown")
        ) {
          event.preventDefault();
          const scale = event.metaKey && !event.shiftKey ? 10 : 1;
          applyText(
            (event.key === "ArrowUp" ? 1 : -1) *
              getScrubStepFromEvent(event, baseStep) *
              scale,
            event.altKey,
          );
        }
      }}
      onBlur={(event) => {
        setFocused(false);
        fieldsetObserver.current?.disconnect();
        if (!event.currentTarget.matches(":disabled, [readonly]")) applyText();
        queueMicrotask(() => {
          if (
            (pending.current || typing.current) &&
            input.current &&
            activeElementInRoot(input.current) !== input.current
          )
            cancel(false);
        });
      }}
    >
      {prefix != null &&
        (math && value === null ? (
          <InputSlot side="left" className="number-field-scrub-area">
            <label htmlFor={props.id ?? fieldId}>{prefix}</label>
          </InputSlot>
        ) : (
          <NumberFieldScrubArea
            pixelSensitivity={1}
            onScrubCancel={() =>
              cancel(
                input.current !== null &&
                  activeElementInRoot(input.current) === input.current,
              )
            }
          >
            {prefix}
          </NumberFieldScrubArea>
        ))}
      {chip && (
        <InputSlot side="left" className="property-token-chip" aria-hidden>
          <Badge
            variant="outline"
            color="gray"
            className="property-token-badge"
          >
            <span>{value !== null && math ? show(value) : textValue}</span>
          </Badge>
        </InputSlot>
      )}
      {suffix != null && <InputSlot side="right">{suffix}</InputSlot>}
      {steppers && <NumberFieldDecrement aria-label={steppers.decrement} />}
      {steppers && <NumberFieldIncrement aria-label={steppers.increment} />}
    </NumberField>
  );
  if (bare) return field;
  return (
    <InspectorField>
      {field}
      {error !== undefined && (
        <Text id={messageId} role="alert" textStyle="label" color="danger">
          {error}
        </Text>
      )}
    </InspectorField>
  );
}

const HOLD_COMMITTED_TEXT_MS = 800;

function isAltEvent(event: Event): boolean {
  return "altKey" in event && event.altKey === true;
}

export type LayoutAxis = "width" | "height";
export interface LayoutDimensionsValue {
  width: number;
  height: number;
  aspectRatio: number | null;
}
export type LayoutResize = { axis: LayoutAxis; value: number };
export interface LayoutSizeLimits {
  min?: number;
  max?: number;
}

function fitsAspectRatio(ratio: number, min: number, max: number) {
  return min === 0 || (ratio >= min / max && ratio <= max / min);
}

/** Whether a frame's dimensions define a usable width-to-height ratio. */
export function canLockAspectRatio(
  width: number,
  height: number,
  limits?: LayoutSizeLimits,
) {
  return (
    width > 0 && height > 0 && canResizeWithAspectRatio(width / height, limits)
  );
}

/** Whether an existing lock permits any size inside the current limits. */
export function canResizeWithAspectRatio(
  ratio: number,
  limits?: LayoutSizeLimits,
) {
  const min = limits?.min ?? 0;
  const max = Math.min(limits?.max ?? Infinity, Number.MAX_VALUE);
  return (
    ratio > 0 &&
    Number.isFinite(ratio) &&
    min >= 0 &&
    min <= max &&
    fitsAspectRatio(ratio, min, max)
  );
}

/** Prepare a dimension edit once, then apply it to each selected frame. */
export function createLayoutResize(
  edit: LayoutResize,
  limits: LayoutSizeLimits = {},
) {
  const min = limits.min ?? 0,
    max = limits.max ?? Infinity;
  if (
    !Number.isFinite(min) ||
    Number.isNaN(max) ||
    min < 0 ||
    min > max ||
    !Number.isFinite(edit.value)
  )
    throw new RangeError("Invalid layout dimension or limits.");
  const finiteMax = Math.min(max, Number.MAX_VALUE);
  const clamp = (size: number) => Math.max(min, Math.min(finiteMax, size));
  const editingWidth = edit.axis === "width";
  const value = clamp(edit.value);
  return <T extends LayoutDimensionsValue>(frame: T): T => {
    const ratio = frame.aspectRatio;
    if (ratio !== null && (!Number.isFinite(ratio) || ratio <= 0))
      throw new RangeError("Aspect ratio must be positive and finite.");
    let width = editingWidth ? value : frame.width;
    let height = editingWidth ? frame.height : value;
    if (ratio !== null) {
      if (!fitsAspectRatio(ratio, min, finiteMax))
        throw new RangeError(
          "The size limits cannot preserve this aspect ratio.",
        );
      if (editingWidth) {
        const projected = width / ratio;
        height = clamp(projected);
        if (height !== projected) width = clamp(height * ratio);
      } else {
        const projected = height * ratio;
        width = clamp(projected);
        if (width !== projected) height = clamp(width / ratio);
      }
    }
    return width === frame.width && height === frame.height
      ? frame
      : { ...frame, width, height };
  };
}

export function resizeLayout<T extends LayoutDimensionsValue>(
  frame: T,
  edit: LayoutResize,
  limits?: LayoutSizeLimits,
): T {
  return createLayoutResize(edit, limits)(frame);
}

const DimensionField = React.memo(function DimensionField({
  axis,
  onEdit,
  ...props
}: Omit<PropertyNumberProps, "onEdit"> & {
  axis: LayoutAxis;
  onEdit: (event: PropertyEdit<LayoutResize>) => void;
}) {
  return (
    <PropertyNumber
      {...props}
      onEdit={(event) =>
        onEdit(
          event.phase === "cancel"
            ? event
            : { phase: event.phase, value: { axis, value: event.value } },
        )
      }
    />
  );
});

/** Width and height can independently be mixed. Use lockDisabled to control lock availability and dimensionsReadOnly to keep incompatible selections inspectable. */
export function LayoutDimensions({
  width,
  height,
  locked,
  onLockChange,
  lockDisabled,
  dimensionsReadOnly,
  onEdit,
  limits,
  labels = {},
  prefixes = {},
  suffixes = {},
  locale,
  children,
}: {
  width: number | null;
  height: number | null;
  locked: boolean | "mixed";
  onLockChange: (locked: boolean) => void;
  lockDisabled?: boolean;
  dimensionsReadOnly?: boolean;
  onEdit: (edit: PropertyEdit<LayoutResize>) => void;
  limits?: LayoutSizeLimits;
  labels?: Partial<Record<LayoutAxis | "lock" | "mixed", string>>;
  prefixes?: Partial<Record<LayoutAxis, React.ReactNode>>;
  suffixes?: Partial<Record<LayoutAxis, React.ReactNode>>;
  locale?: NumberFieldProps["locale"];
  children?: React.ReactNode;
}) {
  return (
    <InspectorGrid>
      {(["width", "height"] as const).map((axis) => (
        <DimensionField
          key={axis}
          axis={axis}
          readOnly={dimensionsReadOnly}
          label={labels[axis] ?? (axis === "width" ? "Width" : "Height")}
          prefix={
            axis in prefixes ? prefixes[axis] : axis === "width" ? "W" : "H"
          }
          suffix={suffixes[axis]}
          locale={locale}
          value={axis === "width" ? width : height}
          placeholder={labels.mixed ?? "Mixed"}
          min={limits?.min ?? 0}
          max={limits?.max}
          onEdit={onEdit}
        />
      ))}
      {children ?? (
        <Toggle
          style={{ justifySelf: "center" }}
          color="gray"
          aria-label={labels.lock ?? "Lock aspect ratio"}
          title={labels.lock ?? "Lock aspect ratio"}
          disabled={
            lockDisabled ??
            (locked !== true &&
              !canLockAspectRatio(
                width ?? 1,
                height ?? 1,
                width !== null && height !== null ? limits : undefined,
              ))
          }
          pressed={locked === true}
          aria-pressed={locked}
          onPressedChange={onLockChange}
        >
          {locked === true ? <IconLink /> : <IconLinkOff />}
        </Toggle>
      )}
    </InspectorGrid>
  );
}

export interface AutoLayoutValue {
  mode: "row" | "column" | "grid";
  alignment: AlignmentValue;
  grid: GridSize;
  gap: number;
  paddingX: number;
  paddingY: number;
  wrap: boolean;
  clip: boolean;
}
const modes = [
  { value: "row", label: "Horizontal", Icon: IconLayoutColumns },
  { value: "column", label: "Vertical", Icon: IconLayoutRows },
  { value: "grid", label: "Grid", Icon: IconGridDots },
] as const;
type LayoutCopy =
  | "row"
  | "column"
  | "grid"
  | "flow"
  | "direction"
  | "align"
  | "matrix"
  | "tracks"
  | "gap"
  | "paddingX"
  | "paddingY"
  | "wrap"
  | "clip";

/** Controlled rows for an enabled automatic layout. Children of the selected document
 * and undo history stay with the host. Patches contain only the edited property.
 * @import import { AutoLayoutControls, LayoutDimensions } from "@agent-native/toolkit/ui/base-ui/layout-properties";
 */
export function AutoLayoutControls({
  value,
  onEdit,
  labels = {},
  spacingLimits,
  getCellLabel,
  gridLabels,
  locale,
}: {
  value: AutoLayoutValue;
  onEdit: (edit: PropertyEdit<Partial<AutoLayoutValue>>) => void;
  labels?: Partial<Record<LayoutCopy, string>>;
  spacingLimits?: LayoutSizeLimits;
  getCellLabel?: AlignmentPickerProps["getCellLabel"];
  gridLabels?: GridSizePickerProps["labels"];
  locale?: NumberFieldProps["locale"];
}) {
  const commit = (patch: Partial<AutoLayoutValue>) =>
    onEdit({ phase: "commit", value: patch });
  function spacing(
    key: "gap" | "paddingX" | "paddingY",
    label: string,
    icon: React.ReactNode,
  ) {
    return (
      <PropertyNumber
        label={labels[key] ?? label}
        value={value[key]}
        min={spacingLimits?.min ?? 0}
        max={spacingLimits?.max}
        prefix={icon}
        locale={locale}
        onEdit={(e) =>
          onEdit(
            e.phase === "cancel"
              ? e
              : { phase: e.phase, value: { [key]: e.value } },
          )
        }
      />
    );
  }
  return (
    <>
      <InspectorGrid className="inspector-layout-flow">
        <InspectorField className="inspector-layout-matrix">
          <span>
            {value.mode === "grid"
              ? (labels.tracks ?? "Grid size")
              : (labels.align ?? "Alignment")}
          </span>
          {value.mode === "grid" ? (
            <GridSizePicker
              style={{ justifySelf: "start" }}
              {...(gridLabels && { labels: gridLabels })}
              value={value.grid}
              onValueChange={(grid) => commit({ grid })}
            />
          ) : (
            <AlignmentPicker
              style={{ justifySelf: "start" }}
              aria-label={labels.matrix ?? "Frame alignment"}
              {...(getCellLabel && { getCellLabel })}
              direction={value.mode}
              value={value.alignment}
              onValueChange={(alignment) => commit({ alignment })}
            />
          )}
        </InspectorField>
        <InspectorField>
          <span>{labels.flow ?? "Flow"}</span>
          <SegmentedControl
            aria-label={labels.direction ?? "Layout direction"}
            value={value.mode}
            onValueChange={(v) => {
              const next = modes.find((m) => m.value === v);
              if (next) commit({ mode: next.value });
            }}
          >
            {modes.map(({ value, label, Icon }) => (
              <SegmentedControlItem
                key={value}
                value={value}
                aria-label={labels[value] ?? label}
                title={labels[value] ?? label}
              >
                <Icon aria-hidden />
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </InspectorField>
        {value.mode !== "grid" && (
          <Toggle
            style={{ justifySelf: "center" }}
            aria-label={labels.wrap ?? "Wrap"}
            title={labels.wrap ?? "Wrap"}
            pressed={value.wrap}
            onPressedChange={(wrap) => commit({ wrap })}
          >
            <IconTextWrap />
          </Toggle>
        )}
        {spacing("gap", "Gap", <IconSpacingHorizontal />)}
      </InspectorGrid>
      <InspectorGrid>
        {spacing("paddingX", "Horizontal padding", <IconArrowsHorizontal />)}
        {spacing("paddingY", "Vertical padding", <IconArrowsVertical />)}
      </InspectorGrid>
      <Inline render={<Text as="label" textStyle="body-small" />} gap={2}>
        <Checkbox
          checked={value.clip}
          onCheckedChange={(clip) => commit({ clip })}
        />
        {labels.clip ?? "Clip content"}
      </Inline>
    </>
  );
}
