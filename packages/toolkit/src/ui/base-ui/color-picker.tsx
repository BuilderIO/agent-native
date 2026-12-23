import {
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  GridIcon,
} from "@radix-ui/react-icons";
import { IconColorPicker } from "@tabler/icons-react";
import * as React from "react";

import { cn } from "../../utils.js";
import { IconButton } from "./button.js";
import { ColorArea, type ColorPhase } from "./color-area.js";
import {
  COLOR_CHANNELS,
  COLOR_FORMATS,
  type ColorFormat,
  type Rgba,
  clamp,
  colorChannels,
  colorFromChannels,
  formatHex,
  formatHexField,
  hsvaToRgba,
  rgbaToHsva,
} from "./color-model.js";
import {
  type ColorNotation,
  type PickerColor,
  displayP3Of,
  formatForValue,
  formatNotation,
  formatSrgbCss,
  gamutFallbacks,
  hueTrackBackground,
  linearFromWideSquare,
  oklchCells,
  oklchOf,
  p3Cells,
  readPickerColor,
  rewriteAlpha,
  wideHueColor,
  wideSquareHsv,
  withOklchCell,
  withP3Cell,
  writeColor,
} from "./color-picker-model.js";
import { ColorSlider } from "./color-slider.js";
import {
  OKLCH_ACHROMATIC_CHROMA,
  type Vec3,
  formatDisplayP3Css,
  formatOklchCss,
  rgbaToLinearSrgb,
} from "./color-spaces.js";
import { Input } from "./input.js";
import { PropertyNumber, type PropertyEdit } from "./layout-properties.js";
import {
  Menu,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "./menu.js";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "./select.js";
import { Tooltip, TooltipPopup, TooltipTrigger } from "./tooltip.js";
import { VisuallyHidden } from "./visually-hidden.js";

const english = {
  area: "Color area",
  saturation: "Saturation",
  brightness: "Brightness",
  hue: "Hue",
  opacity: "Opacity",
  format: "Color format",
  outputFormat: "Color value format",
  hex: "Hex color",
  value: "Color value",
  newColor: "New color",
  previousColor: "Previous color",
  newTooltip: "New",
  previousTooltip: "Previous",
  previousRestoreHint: "Click to restore",
  previousUnavailable: "Nothing to restore",
  copy: "Copy color",
  copied: "Copied",
  eyeDropper: "Pick color",
  eyeDropperUnsupported: "Not supported in this browser",
  invalid: "Enter a valid color.",
  outsideSrgb: (hex: string) =>
    `Outside sRGB. Other screens show it as ${hex}.`,
  outsideP3: (css: string) =>
    `Outside Display P3. P3 screens show it as ${css}.`,
  formats: {
    hex: "Hex",
    rgb: "RGB",
    hsl: "HSL",
    hsb: "HSB",
    p3: "Display P3",
    oklch: "OKLCH",
  } satisfies Record<ColorFormat, string>,
  outputFormats: {} as Partial<Record<ColorFormat, string>>,
  channels: {
    rgb: ["Red", "Green", "Blue"],
    hsl: ["Hue", "Saturation", "Lightness"],
    hsb: ["Hue", "Saturation", "Brightness"],
    p3: ["Red", "Green", "Blue"],
    oklch: ["Lightness", "Chroma", "Hue"],
  } satisfies Partial<Record<ColorFormat, string[]>>,
};
export type ColorPickerLabels = typeof english;

export interface ColorPickerChange {
  phase: ColorPhase;
  /** The color in sRGB: gamut-mapped when it was authored wider. */
  color: Rgba;
  /** The color as unclamped linear-light sRGB. A wide color has components outside 0 to 1. */
  linear: Vec3;
  /** The notation the reported CSS is written in. */
  notation: ColorNotation;
}

/** What an area overlay needs to read the field it is drawn over. */
export interface ColorPickerArea {
  /** The field's hue in degrees. */
  hue: number;
  /** The field spans Display P3, not sRGB. */
  wide: boolean;
  /** The color at a point of the field, as linear-light sRGB. Saturation and brightness run 0 to 1. */
  linearAt: (hue: number, saturation: number, brightness: number) => Vec3;
}

export interface ColorPickerProps extends Omit<
  React.ComponentPropsWithRef<"div">,
  "onChange" | "defaultValue" | "children"
> {
  /** Any CSS color the picker reads: hex, RGB, HSL, HSB, OKLCH or Display P3 notation. */
  value?: string | undefined;
  defaultValue?: string | undefined;
  /**
   * Called with the authored CSS: hex (RGB with alpha when translucent) for Hex,
   * RGB, HSL and HSB, `color(display-p3 …)` for Display P3, `oklch()` for OKLCH.
   * A color already in the notation keeps its digits.
   */
  onValueChange?:
    | ((value: string, details: ColorPickerChange) => void)
    | undefined;
  /** The color shown beneath the new one. Defaults to the value at mount. */
  previousValue?: string | undefined;
  /** The format of the channel fields. Defaults to the notation the value was authored in. */
  format?: ColorFormat | undefined;
  defaultFormat?: ColorFormat | undefined;
  onFormatChange?: ((format: ColorFormat) => void) | undefined;
  /** The formats the select offers, in order. */
  formats?: readonly ColorFormat[] | undefined;
  /** The format of the complete color value field, independent of `format`. */
  outputFormat?: ColorFormat | undefined;
  defaultOutputFormat?: ColorFormat | undefined;
  onOutputFormatChange?: ((format: ColorFormat) => void) | undefined;
  /** The formats the output menu offers. Defaults to `formats`. */
  outputFormats?: readonly ColorFormat[] | undefined;
  /** Shows the eyedropper, disabled where the browser has no EyeDropper API. Defaults to true. */
  eyeDropper?: boolean | undefined;
  disabled?: boolean | undefined;
  /**
   * For a color that goes where only opaque sRGB is read, such as a shader
   * uniform: no opacity, no Display P3 or OKLCH, and no complete-value field.
   */
  opaque?: boolean | undefined;
  /** Drawn above the color area, for a contrast readout. */
  beforeArea?: React.ReactNode | undefined;
  /** Drawn over the color area, for a contrast map. A function gets the field it covers. */
  areaOverlay?:
    | (React.ReactNode | ((area: ColorPickerArea) => React.ReactNode))
    | undefined;
  /** An edit was interrupted: put back what the picker showed before it began. */
  onCancel?: (() => void) | undefined;
  /** Makes the previous color a button that puts it back. */
  onRestorePrevious?: (() => void) | undefined;
  /** The color is a token that cannot be shown: draw it unresolved, never as a color. */
  newUnresolved?: boolean | undefined;
  previousUnresolved?: boolean | undefined;
  /** Escape pressed while a tooltip of the picker held the focus: close what holds the picker. */
  onTooltipEscape?: (() => void) | undefined;
  labels?: Partial<ColorPickerLabels> | undefined;
}

interface EyeDropperApi {
  open(): Promise<{ sRGBHex: string }>;
}

function hasEyeDropper(): boolean {
  return typeof window !== "undefined" && "EyeDropper" in window;
}

async function pickFromScreen(): Promise<string | null> {
  const Dropper = Reflect.get(window, "EyeDropper") as
    | (new () => EyeDropperApi)
    | undefined;
  if (!Dropper) return null;
  try {
    return (await new Dropper().open()).sRGBHex;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError")
      return null;
    throw error;
  }
}

const SRGB_FORMATS: readonly ColorFormat[] = ["hex", "rgb", "hsl", "hsb"];

const fallback: PickerColor = {
  linear: [0, 0, 0],
  alpha: 1,
  wide: null,
  srgb: { r: 0, g: 0, b: 0, a: 1 },
};

function useFormat(
  value: ColorFormat | undefined,
  defaultValue: ColorFormat,
  onChange: ((format: ColorFormat) => void) | undefined,
): [ColorFormat, (format: ColorFormat) => void] {
  const [own, setOwn] = React.useState(defaultValue);
  return [
    value ?? own,
    (next) => {
      if (value === undefined) setOwn(next);
      onChange?.(next);
    },
  ];
}

/**
 * The body of a solid color picker: a saturation and brightness field, hue
 * and opacity sliders, the new and previous color, and a format select with
 * the channel fields for Hex, RGB, HSL, HSB, Display P3 or OKLCH. A second
 * field shows and accepts the complete color in its own output format.
 * Colors outside sRGB stay themselves: Display P3 and OKLCH report the
 * authored CSS and keep its digits. Compose it in a PaintPicker, or in a
 * Popover with your own chrome.
 *
 * @import import { ColorPicker } from "@agent-native/toolkit/ui/base-ui/color-picker";
 */
function ColorPicker({
  value,
  defaultValue,
  onValueChange,
  previousValue,
  format: formatProp,
  defaultFormat,
  onFormatChange,
  formats: formatsProp = COLOR_FORMATS,
  outputFormat: outputProp,
  defaultOutputFormat = "oklch",
  onOutputFormatChange,
  outputFormats: outputFormatsProp,
  eyeDropper = true,
  disabled = false,
  opaque = false,
  beforeArea,
  areaOverlay,
  onCancel,
  onRestorePrevious,
  newUnresolved = false,
  previousUnresolved = false,
  onTooltipEscape,
  labels,
  className,
  ...rest
}: ColorPickerProps) {
  const copy = { ...english, ...labels };
  const formats = opaque
    ? formatsProp.filter((item) => SRGB_FORMATS.includes(item))
    : formatsProp;
  const outputFormats = outputFormatsProp ?? formats;
  const [own, setOwn] = React.useState(
    defaultValue ?? "#000000", // guard:allow-raw-color — the default color of a picker with no value
  );
  const css = value ?? own;
  const color = readPickerColor(css) ?? fallback;
  const [format, setFormat] = useFormat(
    formatProp,
    defaultFormat ?? formatForValue(css, "hex"),
    onFormatChange,
  );
  const [outputFormat, setOutputFormat] = useFormat(
    outputProp,
    defaultOutputFormat,
    onOutputFormatChange,
  );
  const [initialCss] = React.useState(css);
  const previousCss = previousValue ?? initialCss;

  const hue = React.useRef({ srgb: 0, wide: 0, oklch: 0 });
  const [, showHue] = React.useReducer((tick: number) => tick + 1, 0);
  const rgba = color.srgb;
  const rawHsv = rgbaToHsva(rgba, hue.current.srgb);
  const wideHsv = wideSquareHsv(color.linear, hue.current.wide);
  const oklch = oklchOf(color, hue.current.oklch);
  React.useEffect(() => {
    if (rawHsv.s > 0 && rawHsv.v > 0) hue.current.srgb = rawHsv.h;
  }, [rawHsv.h, rawHsv.s, rawHsv.v]);
  React.useEffect(() => {
    if (wideHsv.s > 0 && wideHsv.v > 0) hue.current.wide = wideHsv.h;
  }, [wideHsv.h, wideHsv.s, wideHsv.v]);
  React.useEffect(() => {
    if (oklch.c > OKLCH_ACHROMATIC_CHROMA) hue.current.oklch = oklch.h;
  }, [oklch.c, oklch.h]);

  const wide = formatNotation(format) !== "srgb";
  const alpha = color.alpha;
  const opacity = Math.round(alpha * 100);
  const opaqueRgba = { ...rgba, a: 1 };
  const opaqueHex = formatHex(opaqueRgba);
  const formatCss =
    rewriteAlpha(format, css, alpha, hue.current.oklch) ?? formatSrgbCss(rgba);
  const outputCss =
    rewriteAlpha(outputFormat, css, alpha, hue.current.oklch) ??
    formatSrgbCss(rgba);

  function emit(next: string, phase: ColorPhase) {
    const read = readPickerColor(next);
    if (!read) return;
    if (value === undefined) setOwn(next);
    onValueChange?.(next, {
      phase,
      color: read.srgb,
      linear: read.linear,
      notation: read.wide?.notation ?? "srgb",
    });
  }
  function emitRgba(next: Rgba, phase: ColorPhase) {
    emit(formatSrgbCss(next), phase);
  }
  function emitLinear(linear: Vec3, phase: ColorPhase, as = format) {
    emit(writeColor(as, linear, alpha, hue.current.oklch), phase);
  }
  function emitOpacity(percent: number, phase: ColorPhase) {
    emit(
      rewriteAlpha(
        format,
        css,
        clamp(percent, 0, 100) / 100,
        hue.current.oklch,
      ) ?? formatSrgbCss({ ...rgba, a: clamp(percent, 0, 100) / 100 }),
      phase,
    );
  }
  function changeFormat(next: ColorFormat) {
    if (next === format) return;
    setFormat(next);
    if (formatNotation(next) !== formatNotation(format))
      emitLinear(color.linear, "commit", next);
  }

  const squareHsv = wide
    ? {
        h: wideHsv.h,
        s: Math.round(wideHsv.s * 100),
        v: Math.round(wideHsv.v * 100),
      }
    : { h: rawHsv.h, s: rawHsv.s, v: rawHsv.v };
  const sliderHue = Math.round(
    format === "oklch" ? oklch.h : format === "p3" ? wideHsv.h : rawHsv.h,
  );

  function changeHue(next: number, phase: ColorPhase) {
    const h = next === 360 ? 0 : next;
    if (format === "oklch") {
      hue.current.oklch = h;
      emit(formatOklchCss({ ...oklch, h }, alpha), phase);
    } else if (format === "p3") {
      hue.current.wide = h;
      emitLinear(
        linearFromWideSquare({ h, s: wideHsv.s, v: wideHsv.v }),
        phase,
      );
    } else {
      hue.current.srgb = h;
      emitRgba(hsvaToRgba({ h, s: rawHsv.s, v: rawHsv.v, a: alpha }), phase);
    }
    showHue();
  }

  const channelDefs = COLOR_CHANNELS[format];
  const channelNames = format === "hex" ? [] : copy.channels[format];
  const p3 = displayP3Of(color);

  const editing = React.useRef(false);
  function editChannel(index: number, edit: PropertyEdit<number>) {
    if (edit.phase === "cancel") {
      editing.current = false;
      return onCancel?.();
    }
    const cell = cells.at(index);
    const shown = (n: number) => n.toFixed(cell?.decimals ?? 0);
    if (!editing.current && cell && shown(edit.value) === shown(cell.value))
      return;
    editing.current = edit.phase !== "commit";
    if (format === "p3") {
      return emit(
        formatDisplayP3Css(withP3Cell(p3, index, edit.value), alpha),
        edit.phase,
      );
    }
    if (format === "oklch") {
      const key = oklchCells(oklch).at(index)?.key ?? "l";
      return emit(
        formatOklchCss(withOklchCell(oklch, key, edit.value), alpha),
        edit.phase,
      );
    }
    const def = channelDefs.at(index);
    if (!def) return;
    const next = (
      format === "hsb"
        ? [rawHsv.h, rawHsv.s, rawHsv.v]
        : colorChannels(rgba, format)
    ).slice();
    next[index] = clamp(edit.value, def.min, def.max);
    emitRgba(colorFromChannels(format, next, alpha), edit.phase);
  }
  const cells =
    format === "p3"
      ? p3Cells(p3)
      : format === "oklch"
        ? oklchCells(oklch)
        : channelDefs.map((def, index) => ({
            ...def,
            label: def.key.toUpperCase(),
            value:
              format === "hsb"
                ? ([rawHsv.h, rawHsv.s, rawHsv.v][index] ?? 0)
                : (colorChannels(rgba, format)[index] ?? 0),
          }));

  const [copied, setCopied] = React.useState(false);
  React.useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1200);
    return () => clearTimeout(timer);
  }, [copied]);

  const [hexDraft, setHexDraft] = React.useState<string | null>(null);
  const [valueDraft, setValueDraft] = React.useState<string | null>(null);
  const [invalid, setInvalid] = React.useState<"hex" | "value" | null>(null);
  function commitHex() {
    if (hexDraft === null) return;
    const digits = hexDraft.replace(/^#/, "");
    const read = readPickerColor(`#${digits}`);
    if (!read) return setInvalid("hex");
    setInvalid(null);
    const hasAlpha = digits.length === 4 || digits.length === 8;
    emitRgba({ ...read.srgb, a: hasAlpha ? read.srgb.a : alpha }, "commit");
    setHexDraft(null);
  }
  function commitValue() {
    if (valueDraft === null) return;
    const text = valueDraft.trim();
    const read = readPickerColor(text);
    if (!read) return setInvalid("value");
    setInvalid(null);
    if (text !== outputCss)
      emit(
        /^(?:#|rgba?\()/i.test(text) ? formatSrgbCss(read.srgb) : text,
        "commit",
      );
    setValueDraft(null);
  }
  function textKeys(
    event: React.KeyboardEvent<HTMLInputElement>,
    reset: () => void,
  ) {
    if (event.key === "Enter") {
      event.preventDefault();
      event.currentTarget.blur();
    } else if (event.key === "Escape") {
      setInvalid(null);
      reset();
    }
  }

  const [picking, setPicking] = React.useState(false);
  const canPick = hasEyeDropper();
  const dropper = eyeDropper ? (
    <IconButton
      type="button"
      variant={picking ? "soft" : "ghost"}
      {...(!picking && { color: "gray" as const })}
      disabled={disabled || !canPick}
      aria-label={copy.eyeDropper}
      title={canPick ? copy.eyeDropper : copy.eyeDropperUnsupported}
      onClick={() => {
        setPicking(true);
        void pickFromScreen()
          .then((picked) => {
            const read = picked === null ? null : readPickerColor(picked);
            if (!read) return;
            if (wide) emitLinear(read.linear, "commit");
            else emitRgba({ ...read.srgb, a: alpha }, "commit");
          })
          .finally(() => setPicking(false));
      }}
    >
      <IconColorPicker />
    </IconButton>
  ) : null;

  const formatItems = formats.map((item) => ({
    value: item,
    label: copy.formats[item],
  }));
  const divider = formats.indexOf("hsb");

  const fallbacks = newUnresolved ? null : gamutFallbacks(color.linear);
  const notes = fallbacks
    ? [
        copy.outsideSrgb(fallbacks.srgbHex),
        ...(fallbacks.p3Css ? [copy.outsideP3(fallbacks.p3Css)] : []),
      ]
    : [];
  const tooltipEscape = (open: boolean, details: { reason: string }) => {
    if (!open && details.reason === "escape-key") onTooltipEscape?.();
  };
  const previousInert = disabled || previousUnresolved;

  return (
    <div
      {...rest}
      className={cn("color-picker", className)}
      aria-disabled={disabled || undefined}
    >
      {beforeArea}
      <ColorArea
        className="color-picker-area"
        hue={squareHsv.h}
        {...(wide && { hueColor: wideHueColor(squareHsv.h) })}
        value={{ saturation: squareHsv.s, brightness: squareHsv.v }}
        color={opaqueHex}
        disabled={disabled}
        labels={{
          area: copy.area,
          saturation: copy.saturation,
          brightness: copy.brightness,
        }}
        onCancel={onCancel}
        onValueChange={(next, { phase }) => {
          if (wide)
            emitLinear(
              linearFromWideSquare({
                h: squareHsv.h,
                s: next.saturation / 100,
                v: next.brightness / 100,
              }),
              phase,
            );
          else
            emitRgba(
              hsvaToRgba({
                h: squareHsv.h,
                s: next.saturation,
                v: next.brightness,
                a: alpha,
              }),
              phase,
            );
        }}
      >
        {typeof areaOverlay === "function"
          ? areaOverlay({
              hue: squareHsv.h,
              wide,
              linearAt: (h, saturation, brightness) =>
                wide
                  ? linearFromWideSquare({ h, s: saturation, v: brightness })
                  : rgbaToLinearSrgb(
                      hsvaToRgba({
                        h,
                        s: saturation * 100,
                        v: brightness * 100,
                        a: 1,
                      }),
                    ),
            })
          : areaOverlay}
      </ColorArea>
      <div className="color-picker-colors">
        <div className="color-picker-sliders">
          <ColorSlider
            channel="hue"
            label={copy.hue}
            value={sliderHue}
            disabled={disabled}
            gradient={hueTrackBackground(format)}
            onCancel={onCancel}
            onValueChange={(h, { phase }) => changeHue(h, phase)}
          />
          {!opaque && (
            <ColorSlider
              channel="alpha"
              label={copy.opacity}
              color={
                rewriteAlpha(format, css, 1, hue.current.oklch) ?? opaqueHex
              }
              value={opacity}
              disabled={disabled}
              onCancel={onCancel}
              onValueChange={(next, { phase }) => emitOpacity(next, phase)}
            />
          )}
        </div>
        <div className="color-picker-preview">
          <Tooltip onOpenChange={tooltipEscape}>
            <TooltipTrigger
              render={
                <span
                  role="img"
                  tabIndex={0}
                  aria-label={copy.newColor}
                  className="color-picker-new"
                  data-unresolved={newUnresolved || undefined}
                  style={
                    newUnresolved ? undefined : { backgroundColor: formatCss }
                  }
                />
              }
            />
            <TooltipPopup side="top">
              <div>{copy.newTooltip}</div>
              {notes.map((note) => (
                <div key={note} className="color-picker-note">
                  {note}
                </div>
              ))}
            </TooltipPopup>
          </Tooltip>
          <Tooltip onOpenChange={tooltipEscape}>
            <TooltipTrigger
              render={
                onRestorePrevious ? (
                  <button
                    type="button"
                    aria-label={copy.previousColor}
                    className="color-picker-previous"
                    disabled={previousInert}
                    data-unresolved={previousUnresolved || undefined}
                    style={
                      previousUnresolved
                        ? undefined
                        : { backgroundColor: previousCss }
                    }
                    onClick={onRestorePrevious}
                  />
                ) : (
                  <span
                    role="img"
                    tabIndex={0}
                    aria-label={copy.previousColor}
                    className="color-picker-previous"
                    data-unresolved={previousUnresolved || undefined}
                    style={
                      previousUnresolved
                        ? undefined
                        : { backgroundColor: previousCss }
                    }
                  />
                )
              }
            />
            <TooltipPopup side="bottom">
              <div>{copy.previousTooltip}</div>
              <div className="color-picker-note">
                {previousUnresolved
                  ? copy.previousUnavailable
                  : copy.previousRestoreHint}
              </div>
            </TooltipPopup>
          </Tooltip>
        </div>
      </div>
      <div className="color-picker-values">
        <div className="color-picker-row">
          <Select
            items={formatItems}
            value={format}
            disabled={disabled}
            aria-label={copy.format}
            onValueChange={(next) => {
              if (next) changeFormat(next);
            }}
          >
            <SelectTrigger className="color-picker-field">
              <SelectValue />
            </SelectTrigger>
            <SelectPopup>
              {formatItems.map((item, index) => (
                <React.Fragment key={item.value}>
                  {index === divider + 1 && divider >= 0 && <SelectSeparator />}
                  <SelectItem value={item.value}>{item.label}</SelectItem>
                </React.Fragment>
              ))}
            </SelectPopup>
          </Select>
          {!opaque && (
            <PropertyNumber
              className="color-picker-opacity"
              bare
              label={copy.opacity}
              prefix={<GridIcon />}
              unit="percent"
              min={0}
              max={100}
              step={1}
              disabled={disabled}
              value={opacity}
              onEdit={(edit) => {
                if (edit.phase === "cancel") return onCancel?.();
                emitOpacity(edit.value, edit.phase);
              }}
            />
          )}
          {dropper}
        </div>
        <div
          className="color-picker-row"
          data-channels={format === "hex" ? undefined : channelDefs.length || 3}
        >
          {format === "hex" ? (
            <Input
              className="color-picker-field"
              disabled={disabled}
              aria-label={copy.hex}
              aria-invalid={invalid === "hex" || undefined}
              spellCheck={false}
              value={hexDraft ?? formatHexField(opaqueRgba)}
              onChange={(event) => setHexDraft(event.target.value)}
              onFocus={(event) => event.target.select()}
              onBlur={commitHex}
              onKeyDown={(event) => textKeys(event, () => setHexDraft(null))}
            />
          ) : (
            cells.map((cell, index) => (
              <PropertyNumber
                key={`${format}-${cell.key}`}
                className="color-picker-field"
                bare
                label={channelNames[index] ?? cell.key}
                prefix={cell.label}
                min={cell.min}
                max={cell.max}
                step={cell.step}
                disabled={disabled}
                format={{ maximumFractionDigits: cell.decimals }}
                value={cell.value}
                onEdit={(edit) => editChannel(index, edit)}
              />
            ))
          )}
          <IconButton
            type="button"
            variant="ghost"
            color="gray"
            disabled={disabled}
            aria-label={copied ? copy.copied : copy.copy}
            onClick={() =>
              void navigator.clipboard.writeText(formatCss).then(
                () => setCopied(true),
                () => setCopied(false),
              )
            }
          >
            {copied ? <CheckIcon /> : <CopyIcon />}
          </IconButton>
        </div>
        {!opaque && (
          <div className="color-picker-row">
            <Input
              className="color-picker-field"
              disabled={disabled}
              aria-label={copy.value}
              aria-invalid={invalid === "value" || undefined}
              spellCheck={false}
              value={valueDraft ?? outputCss}
              onChange={(event) => setValueDraft(event.target.value)}
              onBlur={commitValue}
              onKeyDown={(event) => textKeys(event, () => setValueDraft(null))}
            />
            <Menu>
              <MenuTrigger
                render={
                  <IconButton
                    type="button"
                    variant="ghost"
                    color="gray"
                    disabled={disabled}
                    aria-label={copy.outputFormat}
                  />
                }
              >
                <ChevronDownIcon />
              </MenuTrigger>
              <MenuPopup align="end">
                <MenuRadioGroup
                  value={outputFormat}
                  onValueChange={(next) => {
                    const chosen = outputFormats.find((item) => item === next);
                    if (chosen) setOutputFormat(chosen);
                  }}
                >
                  {outputFormats.map((item) => (
                    <MenuRadioItem key={item} value={item} indicator="check">
                      {copy.outputFormats[item] ?? copy.formats[item]}
                    </MenuRadioItem>
                  ))}
                </MenuRadioGroup>
              </MenuPopup>
            </Menu>
          </div>
        )}
      </div>
      <VisuallyHidden role="alert">
        {invalid ? copy.invalid : ""}
      </VisuallyHidden>
    </div>
  );
}

export { ColorPicker };
