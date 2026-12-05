import { IconRotate2, IconSwitchHorizontal } from "@tabler/icons-react";
import * as React from "react";

import { cn } from "../../utils.js";
import { IconButton } from "./button.js";
import { formatHexField } from "./color-model.js";
import {
  formatForValue,
  formatSrgbCss,
  mixPickerColors,
  readPickerColor,
  rewriteAlpha,
} from "./color-picker-model.js";
import { ColorSwatch } from "./color-swatch.js";
import { Input, InputSlot } from "./input.js";
import { InspectorSelectPopup } from "./inspector.js";
import { PaintGradientBar } from "./paint-editor.js";
import type { GradientKind, PaintStop } from "./paint-model.js";
import {
  PaintIconAdd,
  PaintIconAdjust,
  PaintIconRemove,
} from "./paint-picker-icons.js";
import { Popover, PopoverPopup, PopoverTrigger } from "./popover.js";
import { Select, SelectItem, SelectTrigger, SelectValue } from "./select.js";

const english = {
  type: "Gradient type",
  settings: "Gradient settings",
  angle: "Gradient angle",
  reverse: "Reverse stops",
  rotate: "Rotate gradient",
  addStop: "Add stop",
  removeStop: "Remove stop",
  stopPosition: "Stop position",
  stopColor: "Stop color",
  editStopColor: "Edit stop color",
  stopOpacity: "Stop opacity",
  stopLabel: (index: number) => `Stop ${index + 1}`,
  kinds: {
    linear: "Linear",
    radial: "Radial",
    angular: "Angular",
    diamond: "Diamond",
  } satisfies Record<GradientKind, string>,
};
export type GradientPaneLabels = typeof english;

export interface GradientPaneStop {
  id: string;
  /** Any CSS color the color picker reads. */
  color: string;
  /** Percent along the gradient, 0 to 100. */
  position: number;
}

export interface GradientPaneValue {
  kind: GradientKind;
  /** Degrees. Linear and angular gradients only. */
  angle: number;
  stops: GradientPaneStop[];
}

/** A request for the color picker that opens beside the pane for one stop. */
export interface GradientPaneColorRequest {
  /** The stop's row, which the picker sits level with. */
  anchor: HTMLElement;
  css: string;
  /** A change on its way, such as a drag. */
  onChange: (css: string) => void;
  /** A change that is final: a drag ending, a typed value, a restored color. */
  onCommit: (css: string) => void;
  onClose: () => void;
}

export interface GradientPaneProps extends Omit<
  React.ComponentPropsWithRef<"div">,
  "onChange" | "children"
> {
  value: GradientPaneValue;
  onChange: (value: GradientPaneValue) => void;
  /** An edit is final: a drag ended, a value was typed, a stop was added or removed. */
  onCommit?: (() => void) | undefined;
  selectedStopId: string;
  onSelectedStopChange: (id: string) => void;
  /** The kinds the type select offers. It is left out for one or none. */
  kinds?: readonly GradientKind[] | undefined;
  onKindChange?: ((kind: GradientKind) => void) | undefined;
  /** Opens the color picker for a stop's swatch. Without it the swatch only shows the color. */
  renderColorPicker?:
    | ((request: GradientPaneColorRequest) => React.ReactNode)
    | undefined;
  disabled?: boolean | undefined;
  /** Leaves out the type select and the settings: for a list of stops with no direction. */
  stopsOnly?: boolean | undefined;
  /** Stops are ordered colors with synthetic positions, not gradient handles. */
  paletteMode?: boolean | undefined;
  minStops?: number | undefined;
  maxStops?: number | undefined;
  showReverseStops?: boolean | undefined;
  labels?: Partial<GradientPaneLabels> | undefined;
}

let stopCounter = 0;
/** A stop id no other stop in the session has. */
export function newGradientStopId(): string {
  stopCounter += 1;
  return `gstop-${stopCounter}-${Math.random().toString(36).slice(2, 6)}`;
}

/** Restarts the id counter, so a test sees the same ids on every run. */
export function resetGradientStopIds(): void {
  stopCounter = 0;
}

const round = (n: number) => Math.round(n * 100) / 100;
const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));

function sortedStops(stops: GradientPaneStop[]): GradientPaneStop[] {
  return [...stops].sort((a, b) => a.position - b.position);
}

export function parseStopPositionDraft(draft: string): number | null {
  const trimmed = draft.trim();
  if (trimmed === "") return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? clamp(parsed, 0, 100) : null;
}

export function nearestStopId(
  stops: GradientPaneStop[],
  removedPosition: number | undefined,
): string | null {
  if (stops.length === 0) return null;
  if (removedPosition === undefined) return sortedStops(stops)[0]?.id ?? null;
  let best: GradientPaneStop | null = null;
  let bestDistance = Infinity;
  for (const stop of stops) {
    const distance = Math.abs(stop.position - removedPosition);
    if (distance < bestDistance) {
      best = stop;
      bestDistance = distance;
    }
  }
  return best?.id ?? null;
}

function colorAtPosition(stops: GradientPaneStop[], position: number): string {
  const ordered = sortedStops(stops);
  const before = [...ordered].reverse().find((s) => s.position <= position);
  const after = ordered.find((s) => s.position > position);
  if (before && after) {
    const range = after.position - before.position;
    const t = range === 0 ? 0 : (position - before.position) / range;
    return mixPickerColors(before.color, after.color, t) ?? before.color;
  }
  return before?.color ?? after?.color ?? "#000000"; // guard:allow-raw-color — a gradient with no stops starts black
}

/** Where Add stop puts a stop: halfway across the widest gap between two stops. */
export function nextStopPosition(stops: GradientPaneStop[]): number {
  const ordered = sortedStops(stops);
  let widest = { gap: -1, at: 50 };
  for (let index = 0; index < ordered.length - 1; index += 1) {
    const gap =
      (ordered[index + 1]?.position ?? 0) - (ordered[index]?.position ?? 0);
    if (gap > widest.gap)
      widest = { gap, at: (ordered[index]?.position ?? 0) + gap / 2 };
  }
  return round(widest.at);
}

function DraftField({
  label,
  value,
  disabled,
  className,
  variant,
  uppercase = false,
  parse,
  onCommit,
  children,
  type = "text",
  min,
  max,
}: {
  type?: "text" | "number";
  min?: number;
  max?: number;
  label: string;
  value: string;
  disabled: boolean;
  className?: string;
  variant?: "surface" | "ghost";
  uppercase?: boolean;
  parse: (draft: string) => string | null;
  onCommit: (value: string) => void;
  children?: React.ReactNode;
}) {
  const normalize = (text: string) => (uppercase ? text.toUpperCase() : text);
  const [draft, setDraft] = React.useState(value);
  const focused = React.useRef(false);
  const skipBlur = React.useRef(false);
  React.useEffect(() => {
    if (!focused.current) setDraft(value);
  }, [value]);
  function commit() {
    const next = parse(draft);
    if (next === null || normalize(next) === normalize(value)) {
      setDraft(value);
      return;
    }
    setDraft(normalize(next));
    onCommit(next);
  }
  return (
    <Input
      type={type}
      {...(min !== undefined && { min })}
      {...(max !== undefined && { max })}
      {...(variant && { variant })}
      aria-label={label}
      value={draft}
      disabled={disabled}
      spellCheck={false}
      autoComplete="off"
      {...(className && { className })}
      onFocus={(event) => {
        focused.current = true;
        event.currentTarget.select();
      }}
      onChange={(event) => setDraft(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          commit();
          skipBlur.current = true;
          event.currentTarget.blur();
        } else if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          setDraft(value);
          skipBlur.current = true;
          event.currentTarget.blur();
        }
      }}
      onBlur={() => {
        focused.current = false;
        if (skipBlur.current) skipBlur.current = false;
        else commit();
      }}
    >
      {children}
    </Input>
  );
}

function expandHex(draft: string): string {
  const hex = draft.trim().replace(/^#/, "");
  return hex.length === 3 || hex.length === 4
    ? [...hex].map((d) => d + d).join("")
    : hex;
}

function fieldText(css: string): string {
  const color = readPickerColor(css);
  if (!color) return css;
  if (color.wide) return css.trim().replace(/\s+/g, " ");
  return formatHexField({ ...color.srgb, a: 1 });
}

function StopPositionField({
  position,
  label,
  disabled,
  onCommit,
}: {
  position: number;
  label: string;
  disabled: boolean;
  onCommit: (position: number) => void;
}) {
  return (
    <DraftField
      label={label}
      value={String(Math.round(position))}
      disabled={disabled}
      type="number"
      min={0}
      max={100}
      className="gradient-pane-position"
      parse={(draft) => {
        const parsed = parseStopPositionDraft(draft);
        return parsed === null ? null : String(parsed);
      }}
      onCommit={(next) => onCommit(Number(next))}
    >
      <InputSlot side="right" unit>
        %
      </InputSlot>
    </DraftField>
  );
}

function StopRow({
  stop,
  selected,
  canRemove,
  paletteMode,
  disabled,
  copy,
  renderColorPicker,
  onSelect,
  onPosition,
  onColor,
  onColorCommit,
  onRemove,
}: {
  stop: GradientPaneStop;
  selected: boolean;
  canRemove: boolean;
  paletteMode: boolean;
  disabled: boolean;
  copy: GradientPaneLabels;
  renderColorPicker: GradientPaneProps["renderColorPicker"];
  onSelect: () => void;
  onPosition: (position: number) => void;
  onColor: (css: string) => void;
  onColorCommit: (css: string) => void;
  onRemove: () => void;
}) {
  const rowRef = React.useRef<HTMLDivElement>(null);
  const [pickerAnchor, setPickerAnchor] = React.useState<HTMLElement | null>(
    null,
  );
  const color = readPickerColor(stop.color);
  const wide = color?.wide != null;
  return (
    <>
      <div
        ref={rowRef}
        className="gradient-pane-stop"
        data-stop-row
        data-stop-id={stop.id}
        data-selected={selected ? "" : undefined}
        data-palette={paletteMode || undefined}
        tabIndex={-1}
        onPointerDownCapture={onSelect}
        onFocusCapture={onSelect}
      >
        {!paletteMode && (
          <StopPositionField
            position={stop.position}
            label={copy.stopPosition}
            disabled={disabled}
            onCommit={onPosition}
          />
        )}
        <DraftField
          label={copy.stopColor}
          variant="surface"
          value={fieldText(stop.color)}
          disabled={disabled}
          uppercase={!wide}
          className={cn("gradient-pane-color", !wide && "uppercase")}
          parse={(draft) => {
            if (wide) {
              const read = readPickerColor(draft);
              return read ? draft.trim().replace(/\s+/g, " ") : null;
            }
            const hex = expandHex(draft);
            return readPickerColor(`#${hex}`) ? hex : null;
          }}
          onCommit={(committed) => {
            if (wide) return onColorCommit(committed);
            const parsed = readPickerColor(`#${committed}`);
            if (!parsed) return;
            const keepsAlpha = committed.length !== 8;
            onColorCommit(
              formatSrgbCss({
                ...parsed.srgb,
                a: keepsAlpha ? (color?.alpha ?? 1) : parsed.srgb.a,
              }),
            );
          }}
        >
          <InputSlot>
            <IconButton
              type="button"
              variant="ghost"
              color="gray"
              size="sm"
              aria-label={copy.editStopColor}
              disabled={disabled || !renderColorPicker}
              onClick={() => setPickerAnchor(rowRef.current)}
            >
              <ColorSwatch size="sm" value={stop.color} aria-hidden />
            </IconButton>
          </InputSlot>
          <InputSlot side="right">
            <div className="gradient-pane-opacity-slot">
              <DraftField
                label={copy.stopOpacity}
                variant="ghost"
                value={String(Math.round((color?.alpha ?? 1) * 100))}
                disabled={disabled}
                className="gradient-pane-opacity"
                parse={(draft) => {
                  const next = Number.parseFloat(draft.replace(/%$/, ""));
                  return Number.isFinite(next)
                    ? String(Math.round(clamp(next, 0, 100)))
                    : null;
                }}
                onCommit={(committed) => {
                  const next = rewriteAlpha(
                    formatForValue(stop.color, "hex"),
                    stop.color,
                    Number(committed) / 100,
                  );
                  if (next) onColorCommit(next);
                }}
              >
                <InputSlot side="right" unit>
                  %
                </InputSlot>
              </DraftField>
            </div>
          </InputSlot>
        </DraftField>
        <IconButton
          type="button"
          variant="ghost"
          color="gray"
          disabled={disabled || !canRemove}
          aria-label={copy.removeStop}
          onClick={onRemove}
        >
          <PaintIconRemove />
        </IconButton>
      </div>
      {pickerAnchor
        ? renderColorPicker?.({
            anchor: pickerAnchor,
            css: stop.color,
            onChange: onColor,
            onCommit: onColorCommit,
            onClose: () => setPickerAnchor(null),
          })
        : null}
    </>
  );
}

/**
 * The gradient half of a paint picker: the type select with the settings and
 * Add stop beside it, the ramp with a pin per stop, and a row per stop with
 * its position, one color field (swatch, hex, opacity) and Remove. The value
 * is controlled; turning it into CSS is the host's.
 *
 * @import import { GradientPane } from "@agent-native/toolkit/ui/base-ui/gradient-pane";
 */
function GradientPane({
  value,
  onChange,
  onCommit,
  selectedStopId,
  onSelectedStopChange,
  kinds,
  onKindChange,
  renderColorPicker,
  disabled = false,
  stopsOnly = false,
  paletteMode = false,
  minStops = 2,
  maxStops = Number.POSITIVE_INFINITY,
  showReverseStops = true,
  labels,
  className,
  onKeyDown,
  ...rest
}: GradientPaneProps) {
  const copy = { ...english, ...labels };
  const latest = React.useRef({ value, onChange, onCommit });
  latest.current = { value, onChange, onCommit };
  const [angleInput, setAngleInput] = React.useState<string | null>(null);
  const barRef = React.useRef<HTMLDivElement>(null);

  function updateStops(
    map: (stop: GradientPaneStop) => GradientPaneStop,
  ): void {
    const current = latest.current.value;
    latest.current.onChange({ ...current, stops: current.stops.map(map) });
  }
  const updateStopPosition = (id: string, position: number) =>
    updateStops((stop) => (stop.id === id ? { ...stop, position } : stop));
  const updateStopColor = (id: string, color: string) =>
    updateStops((stop) => (stop.id === id ? { ...stop, color } : stop));

  const spread = (stops: GradientPaneStop[]) =>
    paletteMode
      ? stops.map((stop, index) => ({
          ...stop,
          position: (index / Math.max(1, stops.length - 1)) * 100,
        }))
      : stops;

  function addStopAt(position: number) {
    if (value.stops.length >= maxStops) return;
    const newStop: GradientPaneStop = {
      id: newGradientStopId(),
      color: colorAtPosition(value.stops, position),
      position,
    };
    onChange({ ...value, stops: spread([...value.stops, newStop]) });
    onSelectedStopChange(newStop.id);
    onCommit?.();
  }

  const canRemoveStop = value.stops.length > minStops;
  function removeStop(id: string) {
    if (!canRemoveStop) return;
    const removed = value.stops.find((stop) => stop.id === id);
    if (!removed) return;
    const nextStops = spread(value.stops.filter((stop) => stop.id !== id));
    onChange({ ...value, stops: nextStops });
    if (selectedStopId === id)
      onSelectedStopChange(nearestStopId(nextStops, removed.position) ?? "");
    onCommit?.();
  }

  const setAngle = (angle: number) =>
    onChange({ ...value, angle: ((angle % 360) + 360) % 360 });

  const barStops: PaintStop[] = sortedStops(value.stops).map((stop) => ({
    id: stop.id,
    offset: stop.position,
    color: { value: stop.color },
  }));

  const showAngle = value.kind === "linear" || value.kind === "angular";
  const showSettings = !stopsOnly && !paletteMode;
  const kindItems = (kinds ?? []).map((kind) => ({
    value: kind,
    label: copy.kinds[kind],
  }));

  return (
    <div
      {...rest}
      className={cn("gradient-pane", className)}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (disabled || event.defaultPrevented) return;
        if (event.key !== "Backspace" && event.key !== "Delete") return;
        if (!event.currentTarget.contains(event.target as Node)) return;
        if ((event.target as HTMLElement).closest("input, textarea, select"))
          return;
        event.preventDefault();
        removeStop(selectedStopId);
      }}
    >
      <div className="gradient-pane-header">
        <div className="gradient-pane-type">
          {!stopsOnly && kindItems.length > 1 && (
            <Select
              value={value.kind}
              items={kindItems}
              disabled={disabled}
              aria-label={copy.type}
              onValueChange={(next) => {
                if (next !== null) onKindChange?.(next);
              }}
            >
              <SelectTrigger className="gradient-pane-select">
                <SelectValue />
              </SelectTrigger>
              <InspectorSelectPopup>
                {kindItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </InspectorSelectPopup>
            </Select>
          )}
        </div>
        <div className="gradient-pane-actions">
          {showSettings && (
            <Popover>
              <PopoverTrigger
                render={
                  <IconButton
                    type="button"
                    variant="ghost"
                    color="gray"
                    disabled={disabled}
                    aria-label={copy.settings}
                    title={copy.settings}
                  />
                }
              >
                <PaintIconAdjust />
              </PopoverTrigger>
              <PopoverPopup align="end" className="gradient-pane-settings">
                {showAngle && (
                  <Input
                    className="gradient-pane-angle"
                    type="number"
                    min={0}
                    max={360}
                    aria-label={copy.angle}
                    disabled={disabled}
                    value={angleInput ?? Math.round(value.angle)}
                    onChange={(event) => {
                      const next = Number(event.target.value);
                      if (Number.isFinite(next)) {
                        setAngle(next);
                        setAngleInput(
                          String(Math.round(((next % 360) + 360) % 360)),
                        );
                      } else setAngleInput(event.target.value);
                    }}
                    onBlur={() => {
                      const changed = angleInput !== null;
                      setAngleInput(null);
                      if (changed) onCommit?.();
                    }}
                  >
                    <InputSlot side="right">°</InputSlot>
                  </Input>
                )}
                {showReverseStops && (
                  <IconButton
                    type="button"
                    variant="ghost"
                    color="gray"
                    disabled={disabled}
                    aria-label={copy.reverse}
                    title={copy.reverse}
                    onClick={() => {
                      onChange({
                        ...value,
                        stops: value.stops.map((stop) => ({
                          ...stop,
                          position: round(100 - stop.position),
                        })),
                      });
                      onCommit?.();
                    }}
                  >
                    <IconSwitchHorizontal />
                  </IconButton>
                )}
                <IconButton
                  type="button"
                  variant="ghost"
                  color="gray"
                  disabled={disabled || !showAngle}
                  aria-label={copy.rotate}
                  title={copy.rotate}
                  onClick={() => {
                    setAngle(value.angle + 90);
                    onCommit?.();
                  }}
                >
                  <IconRotate2 />
                </IconButton>
              </PopoverPopup>
            </Popover>
          )}
          <IconButton
            type="button"
            variant="ghost"
            color="gray"
            disabled={disabled || value.stops.length >= maxStops}
            aria-label={copy.addStop}
            title={copy.addStop}
            onClick={() =>
              addStopAt(
                paletteMode
                  ? value.stops.length
                    ? 100
                    : 0
                  : nextStopPosition(value.stops),
              )
            }
          >
            <PaintIconAdd />
          </IconButton>
        </div>
      </div>

      <div className="gradient-pane-bar" ref={barRef}>
        <PaintGradientBar
          stops={barStops}
          selectedStopId={selectedStopId}
          onSelectedStopChange={onSelectedStopChange}
          disabled={disabled}
          readOnly={paletteMode}
          minStops={minStops}
          maxStops={maxStops}
          labels={{ stop: copy.stopLabel }}
          createId={newGradientStopId}
          onStopsEdited={() => {
            requestAnimationFrame(() =>
              barRef.current
                ?.querySelector<HTMLInputElement>(
                  ".paint-editor-stop[data-selected] input",
                )
                ?.focus({ preventScroll: true }),
            );
          }}
          onChange={(next, phase) => {
            onChange({
              ...value,
              stops: next.map((stop) => ({
                id: stop.id,
                color: value.stops.some((own) => own.id === stop.id)
                  ? stop.color.value
                  : colorAtPosition(value.stops, stop.offset),
                position: stop.offset,
              })),
            });
            if (phase === "commit") onCommit?.();
          }}
        />
      </div>

      <div className="gradient-pane-stops">
        {sortedStops(value.stops).map((stop) => (
          <StopRow
            key={stop.id}
            stop={stop}
            selected={stop.id === selectedStopId}
            canRemove={canRemoveStop}
            paletteMode={paletteMode}
            disabled={disabled}
            copy={copy}
            renderColorPicker={renderColorPicker}
            onSelect={() => onSelectedStopChange(stop.id)}
            onPosition={(position) => {
              updateStopPosition(stop.id, position);
              onCommit?.();
            }}
            onColor={(css) => updateStopColor(stop.id, css)}
            onColorCommit={(css) => {
              updateStopColor(stop.id, css);
              onCommit?.();
            }}
            onRemove={() => removeStop(stop.id)}
          />
        ))}
      </div>
    </div>
  );
}

export { GradientPane };
