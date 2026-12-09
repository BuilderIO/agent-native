import { useT } from "@agent-native/core/client/i18n";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { InspectorSelectPopup } from "@agent-native/toolkit/ui/base-ui/inspector";
import {
  Menu,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import {
  Popover,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@agent-native/toolkit/ui/base-ui/segmented-control";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@agent-native/toolkit/ui/base-ui/select";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { withCssColorOpacity } from "@shared/color-utils";
import {
  isVectorEndpointStyle,
  isVectorEndpointPrimitiveKind,
  vectorEndpointPairForPrimitive,
  VECTOR_END_ENDPOINT_PROPERTY,
  VECTOR_ENDPOINT_STYLES,
  VECTOR_START_ENDPOINT_PROPERTY,
  type VectorEndpointStyle,
} from "@shared/vector-endpoints";
import {
  IconAdjustmentsHorizontal,
  IconAngle,
  IconArrowsHorizontal,
  IconArrowsLeftRight,
  IconBorderAll,
  IconBorderBottom,
  IconBorderLeft,
  IconBorderRight,
  IconBorderSides,
  IconBorderStyle,
  IconBorderTop,
  IconEye,
  IconEyeOff,
  IconLineDashed,
  IconMinus,
  IconPlus,
} from "@tabler/icons-react";
import { useEffect, useState, type ReactNode } from "react";

import { ScrubInput, type ScrubInputChangeMeta } from "../inspector";
import { parseVarReference } from "../inspector/color-picker-tokens";
import type { DesignPaintType } from "../inspector/DesignColorPicker";
import {
  InspectorControlField,
  InspectorControlPopoverContent,
} from "../inspector/InspectorControlPopover";
import type { ElementInfo } from "../types";
import { isTextElement } from "./element-classification";
import { commitStylePatch, FieldTrailer } from "./field-primitives";
import { SectionIconButton } from "./inspector-controls";
import { ColorInput, FieldLabel, PanelSection } from "./panel-primitives";
import {
  cssColorOrFallback,
  cssLengthNumber,
  readTextStrokeStyle,
  resolveRestoredStrokeStyle,
  resolveTextStrokeColor,
  roundToOneDecimal,
  strokeHiddenByColor,
  strokeIsVisible,
  strokeShowPatch,
  textStrokeAddPatch,
  textStrokeIsVisible,
  vectorStrokeExists,
  vectorStrokeIsVisible,
} from "./position-helpers";
import { isMixedValue, isVectorShapeSelection } from "./selection-helpers";
import {
  dashPatternValue,
  readBorderSideWidths,
  readDashPattern,
  sidePropertyName,
  sideWidthsPatch,
  STROKE_SIDES,
  strokeSidesMode,
  strokeSidesWidth,
  widthsForMode,
  type SideWidths,
  type StrokeSide,
  type StrokeSidesMode,
} from "./stroke-sides";
import type {
  BreakpointOverrideFieldContext,
  StyleChangeHandler,
  StyleChangeMeta,
  StylesChangeHandler,
} from "./style-change-types";
import { STROKE_POSITION_OPTIONS } from "./style-options";
import { vectorEndpointInspectorIdentity } from "./vector-endpoint-inspector";

const SOLID_ONLY_PAINT_TYPES: DesignPaintType[] = ["solid"];
const CSS_BORDER_PAINT_TYPES: DesignPaintType[] = ["solid", "linear"];
const VECTOR_STROKE_PAINT_TYPES: DesignPaintType[] = [
  "solid",
  "linear",
  "radial",
];

// guard:allow-raw-color — authored strokes need a concrete CSS color fallback.
const DEFAULT_STROKE_COLOR = "#000000";

type StrokeLayerKind = "border" | "outline";
type StrokePosition = "inside" | "outside" | "center";

const STROKE_ROW_CLASS =
  "grid grid-cols-[repeat(2,minmax(0,1fr))_calc(var(--control-height-3)*2+var(--space-1))] items-center gap-2";

const STROKE_SIDE_ICONS: Record<
  Exclude<StrokeSidesMode, "custom">,
  typeof IconBorderAll
> = {
  all: IconBorderAll,
  top: IconBorderTop,
  bottom: IconBorderBottom,
  left: IconBorderLeft,
  right: IconBorderRight,
};

function StrokeColorRow({
  color,
  visible,
  onToggleVisible,
  onRemove,
  trailer,
}: {
  color: ReactNode;
  visible: boolean;
  onToggleVisible: () => void;
  onRemove: () => void;
  trailer?: ReactNode;
}) {
  const t = useT();
  return (
    <div className={STROKE_ROW_CLASS}>
      <div className="col-span-2 min-w-0">{color}</div>
      <div className="flex items-center justify-end gap-1">
        <SectionIconButton
          label={
            visible
              ? t("editPanel.labels.hideLayer")
              : t("editPanel.labels.showLayer")
          }
          onClick={onToggleVisible}
        >
          {visible ? <IconEye /> : <IconEyeOff />}
        </SectionIconButton>
        <SectionIconButton
          label={t("editPanel.labels.removeLayer")}
          onClick={onRemove}
        >
          <IconMinus />
        </SectionIconButton>
        {trailer}
      </div>
    </div>
  );
}

function StrokeSettingsRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <InspectorControlField label={label}>{children}</InspectorControlField>
  );
}

/** A sharp corner drawn with the real join. */
function StrokeJoinIcon({ join }: { join: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M3 13L8 4L13 13"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinejoin={join as "miter" | "round" | "bevel"}
        strokeMiterlimit="10"
      />
    </svg>
  );
}

function StrokeSettingsPopover({
  children,
  labelKey = "settings",
}: {
  children: ReactNode;
  labelKey?: "settings" | "outlineSettings";
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const label = t(`editPanel.strokeSettings.${labelKey}`);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <IconButton
                  type="button"
                  variant="ghost"
                  color="gray"
                  aria-label={label}
                />
              }
            />
          }
        >
          <IconAdjustmentsHorizontal />
        </TooltipTrigger>
        <TooltipPopup>{label}</TooltipPopup>
      </Tooltip>
      <InspectorControlPopoverContent
        title={label}
        onClose={() => setOpen(false)}
        align="end"
      >
        {children}
      </InspectorControlPopoverContent>
    </Popover>
  );
}

function StrokeSidesMenu({
  mode,
  onPick,
}: {
  mode: StrokeSidesMode;
  onPick: (mode: StrokeSidesMode) => void;
}) {
  const t = useT();
  const label = t("editPanel.strokeSettings.sides");
  const Icon = mode === "custom" ? IconBorderSides : STROKE_SIDE_ICONS[mode];
  const options: { value: StrokeSidesMode; label: string }[] = [
    { value: "all", label: t("editPanel.labels.allSides") },
    { value: "top", label: t("editPanel.strokeSettings.top") },
    { value: "bottom", label: t("editPanel.strokeSettings.bottom") },
    { value: "left", label: t("editPanel.strokeSettings.left") },
    { value: "right", label: t("editPanel.strokeSettings.right") },
  ];
  return (
    <Menu>
      <Tooltip>
        <TooltipTrigger
          render={
            <MenuTrigger
              render={
                <IconButton
                  type="button"
                  variant="ghost"
                  color="gray"
                  aria-label={label}
                />
              }
            />
          }
        >
          <Icon />
        </TooltipTrigger>
        <TooltipPopup>{label}</TooltipPopup>
      </Tooltip>
      <MenuPopup size="sm" align="end">
        <MenuRadioGroup
          value={mode}
          onValueChange={(next) => onPick(next as StrokeSidesMode)}
        >
          {options.map((option) => (
            <MenuRadioItem
              key={option.value}
              value={option.value}
              indicator="check"
            >
              {option.label}
            </MenuRadioItem>
          ))}
          <MenuSeparator />
          <MenuRadioItem value="custom" indicator="check">
            {t("editPanel.strokeSettings.custom")}
          </MenuRadioItem>
        </MenuRadioGroup>
      </MenuPopup>
    </Menu>
  );
}

function StrokeStyleSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useT();
  const options = ["solid", "dashed", "dotted", "double"].map((style) => ({
    value: style,
    label: t(`editPanel.borderStyleOptions.${style}`),
  }));
  return (
    <StrokeSettingsRow label={t("editPanel.labels.style")}>
      <Select
        value={value}
        items={options}
        onValueChange={(next) => next && onChange(next)}
        aria-label={t("editPanel.labels.style")}
      >
        <SelectTrigger className="w-full min-w-0">
          <SelectValue />
        </SelectTrigger>
        <InspectorSelectPopup>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </InspectorSelectPopup>
      </Select>
    </StrokeSettingsRow>
  );
}

const BOX_LINE_STYLES = [
  "solid",
  "dashed",
  "dotted",
  "double",
  "groove",
  "ridge",
  "inset",
  "outset",
] as const;

const SIDE_PROPERTY_SUFFIX: Record<StrokeSide, string> = {
  top: "Top",
  right: "Right",
  bottom: "Bottom",
  left: "Left",
};

function BoxLineStyleSelect({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  const t = useT();
  const options = BOX_LINE_STYLES.map((style) => ({
    value: style,
    label: t(`editPanel.borderStyleOptions.${style}`),
  }));
  return (
    <Select
      value={value === "none" || value === "hidden" ? "solid" : value}
      items={options}
      onValueChange={(next) => next && onChange(next)}
      aria-label={label}
    >
      <SelectTrigger className="w-full min-w-0">
        <SelectValue />
      </SelectTrigger>
      <InspectorSelectPopup>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </InspectorSelectPopup>
    </Select>
  );
}

/**
 * One native CSS box line. A border joins the box model, can be set per side,
 * and has no alignment; an outline is drawn outside layout and has an offset.
 */
function BoxLineControl({
  kind,
  visible,
  color,
  gradient,
  supportsGradient,
  width,
  sideWidths,
  styleValue,
  outlineOffset,
  onStyleChange,
  onStylesChange,
  onRemove,
  element,
  breakpointOverrideContext,
}: {
  kind: StrokeLayerKind;
  visible: boolean;
  color: string;
  gradient?: string;
  supportsGradient?: boolean;
  width: string;
  sideWidths?: SideWidths;
  styleValue: string;
  outlineOffset?: string;
  onStyleChange: StyleChangeHandler;
  onStylesChange?: StylesChangeHandler;
  onRemove: () => void;
  element: ElementInfo;
  breakpointOverrideContext?: BreakpointOverrideFieldContext;
}) {
  const t = useT();
  const prefix = kind === "border" ? "border" : "outline";
  const styles = element.computedStyles;
  const widths =
    kind === "border" && sideWidths
      ? sideWidths
      : widthsForMode("all", cssLengthNumber(width));
  const derivedSidesMode = strokeSidesMode(widths);
  const [customSides, setCustomSides] = useState(false);
  const sidesMode = customSides ? "custom" : derivedSidesMode;
  const weight = strokeSidesWidth(widths);

  const pickSides = (next: StrokeSidesMode) => {
    if (next === "custom") {
      setCustomSides(true);
      return;
    }
    setCustomSides(false);
    commitStylePatch(
      sideWidthsPatch(widthsForMode(next, weight || 1)),
      onStyleChange,
      onStylesChange,
    );
  };

  const editWeight = (value: number, meta?: StyleChangeMeta) => {
    const next = Math.max(0, roundToOneDecimal(value));
    if (kind === "border" && sidesMode !== "all" && sidesMode !== "custom") {
      commitStylePatch(
        sideWidthsPatch(widthsForMode(sidesMode, next)),
        onStyleChange,
        onStylesChange,
        meta,
      );
      return;
    }
    onStyleChange(`${prefix}Width`, `${next}px`, meta);
  };

  const boundToken = parseVarReference(
    element.inlineStyles?.[`${prefix}Color`] ?? "",
  )?.name;
  const widthLabel = t("editPanel.labels.width");

  return (
    <>
      <StrokeColorRow
        color={
          <ColorInput
            label=""
            value={gradient || cssColorOrFallback(color, DEFAULT_STROKE_COLOR)}
            onChange={(value, meta) => {
              commitStylePatch(
                { [`${prefix}Color`]: value },
                onStyleChange,
                onStylesChange,
                meta,
              );
            }}
            singlePaint={Boolean(supportsGradient || gradient)}
            supportsLayeredFills={Boolean(supportsGradient || gradient)}
            onSolidToGradientChange={(patch) =>
              onStyleChange(`${prefix}Color`, patch.backgroundImage)
            }
            supportedPaintTypes={
              supportsGradient ? CSS_BORDER_PAINT_TYPES : SOLID_ONLY_PAINT_TYPES
            }
            bindTokens
            {...(boundToken && { boundToken })}
          />
        }
        visible={visible}
        onToggleVisible={() => {
          if (kind === "border" && gradient) {
            onStyleChange(`${prefix}Color`, visible ? "transparent" : gradient);
            return;
          }
          if (visible) {
            onStyleChange(
              `${prefix}Color`,
              withCssColorOpacity(color, 0) ?? "transparent",
            );
            return;
          }
          commitStylePatch(
            strokeShowPatch(prefix, color, width, styleValue),
            onStyleChange,
            onStylesChange,
          );
        }}
        onRemove={onRemove}
        trailer={
          kind === "border" ? (
            <FieldTrailer
              element={element}
              overrideProperty="border-color"
              breakpointOverrideContext={breakpointOverrideContext}
            />
          ) : null
        }
      />
      <div className={STROKE_ROW_CLASS}>
        <div className="group/field relative min-w-0">
          <ScrubInput
            label={widthLabel}
            ariaLabel={widthLabel}
            icon={IconBorderStyle}
            value={weight}
            mixed={
              sidesMode === "custom" &&
              !STROKE_SIDES.every((side) => widths[side] === widths.top)
            }
            onChange={editWeight}
            unit="px"
            min={0}
            precision={1}
            className="w-full"
          />
          {kind === "border" ? (
            <FieldTrailer
              element={element}
              overrideProperty="border-width"
              breakpointOverrideContext={breakpointOverrideContext}
              className="absolute -top-2 right-0"
            />
          ) : null}
        </div>
        {kind === "border" ? (
          <BoxLineStyleSelect
            label={t("editPanel.labels.style")}
            value={styleValue}
            onChange={(next) => onStyleChange("borderStyle", next)}
          />
        ) : (
          <ScrubInput
            label={t("editPanel.labels.offset")}
            ariaLabel={t("editPanel.labels.offset")}
            icon={IconArrowsHorizontal}
            value={cssLengthNumber(outlineOffset, 0)}
            onChange={(value, meta) =>
              onStyleChange(
                "outlineOffset",
                `${roundToOneDecimal(value)}px`,
                meta,
              )
            }
            unit="px"
            precision={1}
            className="w-full"
          />
        )}
        <div className="flex items-center justify-end gap-1">
          {kind === "border" ? (
            <StrokeSidesMenu mode={sidesMode} onPick={pickSides} />
          ) : (
            <StrokeSettingsPopover labelKey="outlineSettings">
              <StrokeStyleSelect
                value={styleValue === "none" ? "solid" : styleValue}
                onChange={(next) => onStyleChange("outlineStyle", next)}
              />
            </StrokeSettingsPopover>
          )}
        </div>
      </div>
      {kind === "border" && sidesMode === "custom"
        ? STROKE_SIDES.map((side) => {
            const SideIcon = STROKE_SIDE_ICONS[side];
            const sideLabel = t(`editPanel.strokeSettings.${side}`);
            const suffix = SIDE_PROPERTY_SUFFIX[side];
            const sideColor =
              styles[`border${suffix}Color`] || styles.borderColor || color;
            const sideStyle =
              styles[`border${suffix}Style`] || styles.borderStyle || "solid";
            return (
              <div key={side} className="flex flex-col gap-1">
                <FieldLabel>{sideLabel}</FieldLabel>
                <ColorInput
                  label=""
                  value={cssColorOrFallback(sideColor, DEFAULT_STROKE_COLOR)}
                  onChange={(value, meta) =>
                    commitStylePatch(
                      { [`border${suffix}Color`]: value },
                      onStyleChange,
                      onStylesChange,
                      meta,
                    )
                  }
                  supportedPaintTypes={SOLID_ONLY_PAINT_TYPES}
                  bindTokens
                />
                <div className={STROKE_ROW_CLASS}>
                  <ScrubInput
                    label={sideLabel}
                    ariaLabel={`${sideLabel} ${widthLabel}`}
                    icon={SideIcon}
                    value={widths[side]}
                    onChange={(value, meta) =>
                      onStyleChange(
                        sidePropertyName(side),
                        `${Math.max(0, roundToOneDecimal(value))}px`,
                        meta,
                      )
                    }
                    unit="px"
                    min={0}
                    precision={1}
                    className="w-full"
                  />
                  <BoxLineStyleSelect
                    label={`${sideLabel} ${t("editPanel.labels.style")}`}
                    value={sideStyle}
                    onChange={(next) =>
                      onStyleChange(`border${suffix}Style`, next)
                    }
                  />
                </div>
              </div>
            );
          })
        : null}
    </>
  );
}

function definedStyles(
  entries: Record<string, string | undefined>,
): Record<string, string> {
  const patch: Record<string, string> = {};
  for (const [property, value] of Object.entries(entries)) {
    if (value !== undefined) patch[property] = value;
  }
  return patch;
}

/** A native CSS border: width, style and color per side, no alignment. */
export function addBorderPatch(
  styles: Record<string, string>,
): Record<string, string> {
  const existingBorderColor = styles.borderColor || styles.color;
  return {
    borderWidth: "1px",
    borderStyle: resolveRestoredStrokeStyle(styles.borderStyle),
    borderColor: cssColorOrFallback(
      withCssColorOpacity(existingBorderColor || "", 100) ??
        existingBorderColor,
      DEFAULT_STROKE_COLOR,
    ),
  };
}

/** A native CSS outline: drawn outside layout, so it never moves the box. */
export function addOutlinePatch(
  styles: Record<string, string>,
): Record<string, string> {
  return {
    outlineWidth: "1px",
    outlineStyle: resolveRestoredStrokeStyle(styles.outlineStyle),
    outlineColor: cssColorOrFallback(
      styles.outlineColor || styles.borderColor,
      DEFAULT_STROKE_COLOR,
    ),
    outlineOffset: styles.outlineOffset || "0px",
  };
}

const MIXED_CONTENT_HINT =
  "Click + to replace mixed content"; /* i18n-ignore mixed-content helper text */

type BoxLineSectionProps = {
  element: ElementInfo;
  onStyleChange: StyleChangeHandler;
  onStylesChange?: StylesChangeHandler;
  breakpointOverrideContext?: BreakpointOverrideFieldContext;
};

export function BorderProperties({
  element,
  onStyleChange,
  onStylesChange,
  breakpointOverrideContext,
}: BoxLineSectionProps) {
  const t = useT();
  const styles = element.computedStyles;
  const { widths: borderSideWidths } = readBorderSideWidths(styles);
  const borderWidthPx = `${strokeSidesWidth(borderSideWidths)}px`;
  const borderVisible =
    strokeIsVisible(borderWidthPx, styles.borderStyle) &&
    !strokeHiddenByColor(styles.borderColor);
  const isMixed = [
    styles.borderWidth,
    styles.borderStyle,
    styles.borderColor,
  ].some(isMixedValue);
  const inlineStyles = element.inlineStyles ?? {};
  const borderGradient = inlineStyles["--an-css-border-gradient"];
  const hasAuthoredSideBorder = Object.keys(inlineStyles).some((property) =>
    /^border(?:Top|Right|Bottom|Left)(?:Width|Style|Color)?$/.test(property),
  );
  const canEditBorderGradient =
    element.tagName?.toLowerCase() === "div" &&
    element.classes.length === 0 &&
    (!element.primitiveKind || element.primitiveKind === "rectangle") &&
    Boolean(
      inlineStyles.border ||
      (inlineStyles.borderWidth &&
        inlineStyles.borderStyle &&
        inlineStyles.borderColor),
    ) &&
    !hasAuthoredSideBorder &&
    [
      styles.borderTopWidth ?? styles.borderWidth,
      styles.borderRightWidth ?? styles.borderWidth,
      styles.borderBottomWidth ?? styles.borderWidth,
      styles.borderLeftWidth ?? styles.borderWidth,
    ].every((width) => width === styles.borderWidth) &&
    [
      styles.borderTopStyle ?? styles.borderStyle,
      styles.borderRightStyle ?? styles.borderStyle,
      styles.borderBottomStyle ?? styles.borderStyle,
      styles.borderLeftStyle ?? styles.borderStyle,
    ].every((style) => style === "solid") &&
    [
      styles.borderTopColor,
      styles.borderRightColor,
      styles.borderBottomColor,
      styles.borderLeftColor,
    ].every((color) => !color || color === styles.borderColor) &&
    [
      styles.borderTopLeftRadius,
      styles.borderTopRightRadius,
      styles.borderBottomRightRadius,
      styles.borderBottomLeftRadius,
    ].every((radius) => !radius || cssLengthNumber(radius) === 0);
  const cssBorderGradientVisible =
    Boolean(borderGradient) && inlineStyles.borderImageSource !== "none";
  const borderExists = strokeIsVisible(borderWidthPx, styles.borderStyle);
  const addBorder = () =>
    commitStylePatch(
      isMixed
        ? {
            borderWidth: "1px",
            borderStyle: "solid",
            borderColor: DEFAULT_STROKE_COLOR,
          }
        : addBorderPatch(styles),
      onStyleChange,
      onStylesChange,
    );

  return (
    <PanelSection
      title={t("editPanel.sections.border")}
      onEmptyTitleClick={addBorder}
      emptyTitleActionLabel={t("editPanel.labels.addBorder")}
      actions={
        <SectionIconButton
          label={t("editPanel.labels.addBorder")}
          onClick={addBorder}
        >
          <IconPlus />
        </SectionIconButton>
      }
    >
      {isMixed ? (
        <Text as="p" color="gray">
          {MIXED_CONTENT_HINT}
        </Text>
      ) : borderExists ? (
        <BoxLineControl
          kind="border"
          visible={borderVisible || cssBorderGradientVisible}
          color={
            inlineStyles["--an-css-border-solid-color"] ||
            styles.borderColor ||
            DEFAULT_STROKE_COLOR
          }
          gradient={borderGradient}
          supportsGradient={canEditBorderGradient}
          width={borderWidthPx}
          sideWidths={borderSideWidths}
          styleValue={styles.borderStyle || "none"}
          onStyleChange={onStyleChange}
          onStylesChange={onStylesChange}
          onRemove={() =>
            commitStylePatch(
              { borderWidth: "0px", borderStyle: "none" },
              onStyleChange,
              onStylesChange,
            )
          }
          element={element}
          breakpointOverrideContext={breakpointOverrideContext}
        />
      ) : null}
    </PanelSection>
  );
}

export function OutlineProperties({
  element,
  onStyleChange,
  onStylesChange,
  breakpointOverrideContext,
}: BoxLineSectionProps) {
  const t = useT();
  const styles = element.computedStyles;
  const outlineVisible =
    strokeIsVisible(styles.outlineWidth, styles.outlineStyle) &&
    !strokeHiddenByColor(styles.outlineColor);
  const isMixed = [
    styles.outlineWidth,
    styles.outlineStyle,
    styles.outlineColor,
    styles.outlineOffset,
  ].some(isMixedValue);
  const outlineExists = strokeIsVisible(
    styles.outlineWidth,
    styles.outlineStyle,
  );
  const addOutline = () =>
    commitStylePatch(
      isMixed
        ? {
            outlineWidth: "1px",
            outlineStyle: "solid",
            outlineColor: DEFAULT_STROKE_COLOR,
            outlineOffset: "0px",
          }
        : addOutlinePatch(styles),
      onStyleChange,
      onStylesChange,
    );

  return (
    <PanelSection
      title={t("editPanel.sections.outline")}
      onEmptyTitleClick={addOutline}
      emptyTitleActionLabel={t("editPanel.labels.addOutline")}
      actions={
        <SectionIconButton
          label={t("editPanel.labels.addOutline")}
          onClick={addOutline}
        >
          <IconPlus />
        </SectionIconButton>
      }
    >
      {isMixed ? (
        <Text as="p" color="gray">
          {MIXED_CONTENT_HINT}
        </Text>
      ) : outlineExists ? (
        <BoxLineControl
          kind="outline"
          visible={outlineVisible}
          color={styles.outlineColor || DEFAULT_STROKE_COLOR}
          width={styles.outlineWidth || "0px"}
          styleValue={styles.outlineStyle || "solid"}
          outlineOffset={styles.outlineOffset || "0px"}
          onStyleChange={onStyleChange}
          onStylesChange={onStylesChange}
          onRemove={() =>
            commitStylePatch(
              { outlineWidth: "0px", outlineStyle: "none" },
              onStyleChange,
              onStylesChange,
            )
          }
          element={element}
          breakpointOverrideContext={breakpointOverrideContext}
        />
      ) : null}
    </PanelSection>
  );
}

/** Text keeps its glyph stroke and SVG its geometry stroke; every other element gets Border and Outline. */
export function StrokeProperties({
  element,
  onStyleChange,
  onStylesChange,
  breakpointOverrideContext,
}: BoxLineSectionProps) {
  if (isTextElement(element)) {
    return (
      <TextStrokeProperties
        element={element}
        onStyleChange={onStyleChange}
        onStylesChange={onStylesChange}
      />
    );
  }
  if (isVectorShapeSelection(element)) {
    return (
      <VectorStrokeProperties
        element={element}
        onStyleChange={onStyleChange}
        onStylesChange={onStylesChange}
        breakpointOverrideContext={breakpointOverrideContext}
      />
    );
  }
  return (
    <>
      <BorderProperties
        element={element}
        onStyleChange={onStyleChange}
        onStylesChange={onStylesChange}
        breakpointOverrideContext={breakpointOverrideContext}
      />
      <OutlineProperties
        element={element}
        onStyleChange={onStyleChange}
        onStylesChange={onStylesChange}
        breakpointOverrideContext={breakpointOverrideContext}
      />
    </>
  );
}

function TextStrokeProperties({
  element,
  onStyleChange,
  onStylesChange,
}: {
  element: ElementInfo;
  onStyleChange: StyleChangeHandler;
  onStylesChange?: StylesChangeHandler;
}) {
  const t = useT();
  const styles = element.computedStyles;
  const { width, color } = readTextStrokeStyle(styles);
  const isMixed = [
    styles.webkitTextStrokeWidth,
    styles.webkitTextStrokeColor,
    styles["-webkit-text-stroke"],
    styles.WebkitTextStroke,
  ].some(isMixedValue);
  const strokeExists = cssLengthNumber(width) > 0;
  const visible = textStrokeIsVisible(width, color);
  const addStroke = () => {
    commitStylePatch(textStrokeAddPatch(color), onStyleChange, onStylesChange);
  };

  return (
    <PanelSection
      title={t("editPanel.sections.stroke")}
      onEmptyTitleClick={addStroke}
      emptyTitleActionLabel={t("editPanel.labels.addStroke")}
      actions={
        <SectionIconButton
          label={t("editPanel.labels.addStroke")}
          onClick={addStroke}
        >
          <IconPlus />
        </SectionIconButton>
      }
    >
      {isMixed ? (
        <Text as="p" color="gray">
          {
            "Click + to replace mixed content" /* i18n-ignore mixed-content helper text */
          }
        </Text>
      ) : strokeExists ? (
        <>
          <StrokeColorRow
            color={
              <ColorInput
                label=""
                value={resolveTextStrokeColor(color)}
                onChange={(value, meta) =>
                  onStyleChange("-webkit-text-stroke-color", value, meta)
                }
                supportedPaintTypes={SOLID_ONLY_PAINT_TYPES}
              />
            }
            visible={visible}
            onToggleVisible={() => {
              if (visible) {
                onStyleChange(
                  "-webkit-text-stroke-color",
                  withCssColorOpacity(color, 0) ?? "transparent",
                );
                return;
              }
              const restoredColor =
                withCssColorOpacity(color, 100) ?? DEFAULT_STROKE_COLOR;
              commitStylePatch(
                {
                  "-webkit-text-stroke-color": restoredColor,
                  "-webkit-text-stroke-width": width === "0px" ? "1px" : width,
                },
                onStyleChange,
                onStylesChange,
              );
            }}
            onRemove={() => {
              commitStylePatch(
                {
                  "-webkit-text-stroke-width": "0px",
                  "-webkit-text-stroke-color": "transparent",
                },
                onStyleChange,
                onStylesChange,
              );
            }}
          />
          <div className={STROKE_ROW_CLASS}>
            <ScrubInput
              label={t("editPanel.labels.weight")}
              ariaLabel={t("editPanel.labels.weight")}
              icon={IconBorderStyle}
              value={cssLengthNumber(width)}
              onChange={(value, meta) => {
                const nextWidth = `${Math.max(0, roundToOneDecimal(value))}px`;
                onStyleChange("-webkit-text-stroke-width", nextWidth, meta);
              }}
              unit="px"
              min={0}
              precision={1}
              className="w-full"
            />
          </div>
        </>
      ) : null}
    </PanelSection>
  );
}

function VectorEndpointControls({
  element,
  styles,
  onStyleChange,
  onStylesChange,
}: {
  element: ElementInfo;
  styles: Record<string, string>;
  onStyleChange: StyleChangeHandler;
  onStylesChange?: StylesChangeHandler;
}) {
  const t = useT();
  const startStyle = styles[VECTOR_START_ENDPOINT_PROPERTY];
  const endStyle = styles[VECTOR_END_ENDPOINT_PROPERTY];
  const endpoints = vectorEndpointPairForPrimitive(
    element.primitiveKind,
    startStyle,
    endStyle,
  );
  const endpointIdentity = vectorEndpointInspectorIdentity(element);
  const [localEndpointState, setLocalEndpointState] = useState(() => ({
    identity: endpointIdentity,
    endpoints,
  }));
  useEffect(() => {
    setLocalEndpointState((current) => {
      if (current.identity !== endpointIdentity) {
        return { identity: endpointIdentity, endpoints };
      }
      if (
        !isVectorEndpointStyle(startStyle) &&
        !isVectorEndpointStyle(endStyle)
      ) {
        return current;
      }
      const nextEndpoints = {
        startPoint: isVectorEndpointStyle(startStyle)
          ? startStyle
          : current.endpoints.startPoint,
        endPoint: isVectorEndpointStyle(endStyle)
          ? endStyle
          : current.endpoints.endPoint,
      };
      if (
        nextEndpoints.startPoint === current.endpoints.startPoint &&
        nextEndpoints.endPoint === current.endpoints.endPoint
      ) {
        return current;
      }
      return { identity: endpointIdentity, endpoints: nextEndpoints };
    });
  }, [
    endpointIdentity,
    endpoints.endPoint,
    endpoints.startPoint,
    endStyle,
    startStyle,
  ]);
  const currentEndpoints =
    localEndpointState.identity === endpointIdentity
      ? localEndpointState.endpoints
      : endpoints;
  const endpointLabels: Record<VectorEndpointStyle, string> = {
    none: t("designEditor.vectorEndpoints.options.none"),
    round: t("designEditor.vectorEndpoints.options.round"),
    square: t("designEditor.vectorEndpoints.options.square"),
    line: t("designEditor.vectorEndpoints.options.line"),
    triangle: t("designEditor.vectorEndpoints.options.triangle"),
    "reversed-triangle": t(
      "designEditor.vectorEndpoints.options.reversedTriangle",
    ),
    circle: t("designEditor.vectorEndpoints.options.circle"),
    diamond: t("designEditor.vectorEndpoints.options.diamond"),
  };
  const updateEndpoint = (property: string, value: string): void => {
    if (!isVectorEndpointStyle(value)) return;
    setLocalEndpointState((current) => ({
      identity: endpointIdentity,
      endpoints: {
        ...current.endpoints,
        ...(property === VECTOR_START_ENDPOINT_PROPERTY
          ? { startPoint: value }
          : { endPoint: value }),
      },
    }));
    onStyleChange(property, value);
  };
  const swapEndpoints = () => {
    const patch = {
      [VECTOR_START_ENDPOINT_PROPERTY]: currentEndpoints.endPoint,
      [VECTOR_END_ENDPOINT_PROPERTY]: currentEndpoints.startPoint,
    };
    setLocalEndpointState({
      identity: endpointIdentity,
      endpoints: {
        startPoint: currentEndpoints.endPoint,
        endPoint: currentEndpoints.startPoint,
      },
    });
    if (onStylesChange) onStylesChange(patch);
    else {
      onStyleChange(VECTOR_START_ENDPOINT_PROPERTY, currentEndpoints.endPoint);
      onStyleChange(VECTOR_END_ENDPOINT_PROPERTY, currentEndpoints.startPoint);
    }
  };

  const select = (side: "start" | "end", value: VectorEndpointStyle) => (
    <Select
      value={value}
      items={VECTOR_ENDPOINT_STYLES.map((option) => ({
        value: option,
        label: endpointLabels[option],
      }))}
      onValueChange={(next) =>
        next &&
        updateEndpoint(
          side === "start"
            ? VECTOR_START_ENDPOINT_PROPERTY
            : VECTOR_END_ENDPOINT_PROPERTY,
          next,
        )
      }
      aria-label={
        side === "start"
          ? t("designEditor.vectorEndpoints.startPoint")
          : t("designEditor.vectorEndpoints.endPoint")
      }
    >
      <SelectTrigger className="min-w-0 flex-1">
        <SelectValue />
      </SelectTrigger>
      <InspectorSelectPopup>
        {VECTOR_ENDPOINT_STYLES.map((option) => (
          <SelectItem key={option} value={option}>
            {endpointLabels[option]}
          </SelectItem>
        ))}
      </InspectorSelectPopup>
    </Select>
  );

  return (
    <>
      <InspectorControlField
        label={t("designEditor.vectorEndpoints.startPoint")}
      >
        {select("start", currentEndpoints.startPoint)}
        <SectionIconButton
          label={t("designEditor.vectorEndpoints.swap")}
          onClick={swapEndpoints}
        >
          <IconArrowsLeftRight />
        </SectionIconButton>
      </InspectorControlField>
      <InspectorControlField label={t("designEditor.vectorEndpoints.endPoint")}>
        {select("end", currentEndpoints.endPoint)}
      </InspectorControlField>
    </>
  );
}

function VectorStrokeSettings({
  styles,
  onStyleChange,
  endpoints,
}: {
  styles: Record<string, string>;
  onStyleChange: StyleChangeHandler;
  endpoints?: ReactNode;
}) {
  const t = useT();
  const pattern = readDashPattern(styles.strokeDasharray);
  const cap = styles.strokeLinecap || "butt";
  const join = styles.strokeLinejoin || "miter";
  const styleOptions = ["solid", "dashed"].map((style) => ({
    value: style,
    label: t(`editPanel.borderStyleOptions.${style}`),
  }));
  const capOptions = ["butt", "round", "square"].map((value) => ({
    value,
    label: t(`editPanel.strokeSettings.${value}`),
  }));
  const capSelect = (
    <StrokeSettingsRow label={t("editPanel.strokeSettings.cap")}>
      <Select
        value={cap}
        items={capOptions}
        aria-label={t("editPanel.strokeSettings.cap")}
        onValueChange={(next) => next && onStyleChange("strokeLinecap", next)}
      >
        <SelectTrigger className="w-full min-w-0">
          <SelectValue />
        </SelectTrigger>
        <InspectorSelectPopup>
          {capOptions.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </InspectorSelectPopup>
      </Select>
    </StrokeSettingsRow>
  );
  const joinSegments = (
    <StrokeSettingsRow label={t("editPanel.strokeSettings.join")}>
      <SegmentedControl
        className="w-full"
        value={join}
        aria-label={t("editPanel.strokeSettings.join")}
        onValueChange={(next) => onStyleChange("strokeLinejoin", next)}
      >
        {["miter", "round", "bevel"].map((value) => {
          const label = t(`editPanel.strokeSettings.${value}`);
          return (
            <Tooltip key={value}>
              <TooltipTrigger
                render={
                  <SegmentedControlItem value={value} aria-label={label} />
                }
              >
                <StrokeJoinIcon join={value} />
              </TooltipTrigger>
              <TooltipPopup>{label}</TooltipPopup>
            </Tooltip>
          );
        })}
      </SegmentedControl>
    </StrokeSettingsRow>
  );
  const lengthField = (
    label: string,
    icon: typeof IconLineDashed,
    value: number,
    onChange: (value: number, meta?: ScrubInputChangeMeta) => void,
    min = 0,
  ) => (
    <StrokeSettingsRow label={label}>
      <ScrubInput
        label={label}
        ariaLabel={label}
        icon={icon}
        value={value}
        onChange={onChange}
        min={min}
        precision={1}
        className="w-full"
      />
    </StrokeSettingsRow>
  );
  return (
    <>
      {endpoints}
      <StrokeSettingsRow label={t("editPanel.labels.style")}>
        <Select
          value={pattern ? "dashed" : "solid"}
          items={styleOptions}
          onValueChange={(next) =>
            next &&
            onStyleChange(
              "strokeDasharray",
              next === "dashed" ? dashPatternValue(4, 4) : "none",
            )
          }
          aria-label={t("editPanel.labels.style")}
        >
          <SelectTrigger className="w-full min-w-0">
            <SelectValue />
          </SelectTrigger>
          <InspectorSelectPopup>
            {styleOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </InspectorSelectPopup>
        </Select>
      </StrokeSettingsRow>
      {pattern ? (
        <>
          {lengthField(
            t("editPanel.strokeSettings.dash"),
            IconLineDashed,
            pattern.dash,
            (value, meta) =>
              onStyleChange(
                "strokeDasharray",
                dashPatternValue(
                  Math.max(0, roundToOneDecimal(value)),
                  pattern.gap,
                ),
                meta,
              ),
          )}
          {lengthField(
            t("editPanel.strokeSettings.gap"),
            IconArrowsHorizontal,
            pattern.gap,
            (value, meta) =>
              onStyleChange(
                "strokeDasharray",
                dashPatternValue(
                  pattern.dash,
                  Math.max(0, roundToOneDecimal(value)),
                ),
                meta,
              ),
          )}
        </>
      ) : null}
      {pattern
        ? lengthField(
            t("editPanel.strokeSettings.dashOffset"),
            IconArrowsHorizontal,
            cssLengthNumber(styles.strokeDashoffset, 0),
            (value, meta) =>
              onStyleChange(
                "strokeDashoffset",
                String(roundToOneDecimal(value)),
                meta,
              ),
            -100000,
          )
        : null}
      {capSelect}
      {joinSegments}
      {join === "miter"
        ? lengthField(
            t("editPanel.strokeSettings.miterLimit"),
            IconAngle,
            cssLengthNumber(styles.strokeMiterlimit, 4),
            (value, meta) =>
              onStyleChange(
                "strokeMiterlimit",
                String(Math.max(1, roundToOneDecimal(value))),
                meta,
              ),
            1,
          )
        : null}
    </>
  );
}

function VectorStrokeProperties({
  element,
  onStyleChange,
  onStylesChange,
  breakpointOverrideContext,
}: {
  element: ElementInfo;
  onStyleChange: StyleChangeHandler;
  onStylesChange?: StylesChangeHandler;
  breakpointOverrideContext?: BreakpointOverrideFieldContext;
}) {
  const t = useT();
  const styles = element.computedStyles;
  const stroke = styles.stroke || "none";
  const strokeGradient =
    element.inlineStyles?.["--an-vector-stroke-gradient"] ||
    styles["--an-vector-stroke-gradient"];
  const width = styles.strokeWidth || "0px";
  const isMixed = [styles.stroke, styles.strokeWidth, strokeGradient].some(
    isMixedValue,
  );
  const strokeExists = vectorStrokeExists(stroke);
  const visible = strokeGradient
    ? cssLengthNumber(width) > 0 && stroke !== "transparent"
    : vectorStrokeIsVisible(stroke, width);
  const canAlignStroke =
    element.vectorStrokeCanAlign ??
    styles["--an-vector-stroke-can-align"] === "true";
  const positionOptions = STROKE_POSITION_OPTIONS.map((option) => ({
    value: option.value,
    label: t(`editPanel.labels.${option.key}`),
  }));
  const position: StrokePosition = STROKE_POSITION_OPTIONS.some(
    (option) => option.value === styles["--an-vector-stroke-position"],
  )
    ? (styles["--an-vector-stroke-position"] as StrokePosition)
    : "center";
  // A closed path has no start or end; the path kind is the only one that can be closed.
  const supportsEndpointControls =
    element.tagName?.toLowerCase() === "svg" &&
    isVectorEndpointPrimitiveKind(element.primitiveKind) &&
    !(element.primitiveKind === "path" && canAlignStroke) &&
    // Marker choices require a structural SVG rewrite. Keep them out of a
    // responsive scope until the marker DOM can be scoped with the value.
    breakpointOverrideContext?.activeWidthPx == null;
  const addStroke = () => {
    commitStylePatch(
      {
        stroke: isMixedValue(stroke)
          ? DEFAULT_STROKE_COLOR
          : cssColorOrFallback(stroke, DEFAULT_STROKE_COLOR),
        strokeWidth: cssLengthNumber(width) > 0 ? width : "1px",
      },
      onStyleChange,
      onStylesChange,
    );
  };

  return (
    <PanelSection
      title={t("editPanel.sections.stroke")}
      onEmptyTitleClick={addStroke}
      emptyTitleActionLabel={t("editPanel.labels.addStroke")}
      actions={
        <SectionIconButton
          label={t("editPanel.labels.addStroke")}
          onClick={addStroke}
        >
          <IconPlus />
        </SectionIconButton>
      }
    >
      {isMixed ? (
        <Text as="p" color="gray">
          {
            "Click + to replace mixed content" /* i18n-ignore mixed-content helper text */
          }
        </Text>
      ) : strokeExists ? (
        <>
          <StrokeColorRow
            color={
              <ColorInput
                label=""
                value={
                  strokeGradient ||
                  cssColorOrFallback(stroke, DEFAULT_STROKE_COLOR)
                }
                onChange={(value, meta) => onStyleChange("stroke", value, meta)}
                supportsLayeredFills
                singlePaint
                {...(strokeGradient && { backgroundImage: strokeGradient })}
                onBackgroundImageChange={(value) =>
                  onStyleChange("stroke", value)
                }
                onSolidToGradientChange={(patch) =>
                  onStyleChange("stroke", patch.backgroundImage)
                }
                supportedPaintTypes={VECTOR_STROKE_PAINT_TYPES}
              />
            }
            visible={visible}
            onToggleVisible={() => {
              if (strokeGradient) {
                onStyleChange(
                  "stroke",
                  visible ? "transparent" : strokeGradient,
                );
                return;
              }
              if (visible) {
                onStyleChange(
                  "stroke",
                  withCssColorOpacity(stroke, 0) ?? "transparent",
                );
                return;
              }
              commitStylePatch(
                {
                  stroke:
                    withCssColorOpacity(stroke, 100) ?? DEFAULT_STROKE_COLOR,
                  strokeWidth: cssLengthNumber(width) > 0 ? width : "1px",
                },
                onStyleChange,
                onStylesChange,
              );
            }}
            onRemove={() => onStyleChange("stroke", "none")}
          />
          <div className={STROKE_ROW_CLASS}>
            <ScrubInput
              label={t("editPanel.labels.weight")}
              ariaLabel={t("editPanel.labels.weight")}
              icon={IconBorderStyle}
              value={cssLengthNumber(width)}
              onChange={(value, meta) =>
                onStyleChange(
                  "strokeWidth",
                  `${Math.max(0, roundToOneDecimal(value))}px`,
                  meta,
                )
              }
              unit="px"
              min={0}
              precision={1}
              className="w-full"
            />
            <Select
              value={canAlignStroke ? position : "center"}
              disabled={!canAlignStroke}
              items={positionOptions}
              aria-label={t("editPanel.labels.position")}
              onValueChange={(next) => {
                if (
                  next === null ||
                  !STROKE_POSITION_OPTIONS.some((o) => o.value === next)
                )
                  return;
                const patch = definedStyles({
                  stroke: cssColorOrFallback(stroke, DEFAULT_STROKE_COLOR),
                  strokeWidth: width === "0px" ? "1px" : width,
                  strokeOpacity: styles.strokeOpacity,
                  strokeDasharray: styles.strokeDasharray,
                  strokeDashoffset: styles.strokeDashoffset,
                  strokeLinecap: styles.strokeLinecap,
                  strokeLinejoin: styles.strokeLinejoin,
                  strokeMiterlimit: styles.strokeMiterlimit,
                  opacity: styles.vectorOpacity,
                  transform: styles.vectorTransform,
                  transformOrigin: styles.vectorTransformOrigin,
                  transformBox: styles.vectorTransformBox,
                  "--an-vector-stroke-position": next,
                });
                if (onStylesChange) onStylesChange(patch);
                else
                  Object.entries(patch).forEach(([property, value]) =>
                    onStyleChange(property, value),
                  );
              }}
            >
              <SelectTrigger className="w-full min-w-0">
                <SelectValue />
              </SelectTrigger>
              <InspectorSelectPopup>
                {positionOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </InspectorSelectPopup>
            </Select>
            <div className="flex items-center justify-end gap-1">
              <StrokeSettingsPopover>
                <VectorStrokeSettings
                  styles={styles}
                  onStyleChange={onStyleChange}
                  endpoints={
                    supportsEndpointControls ? (
                      <VectorEndpointControls
                        element={element}
                        styles={styles}
                        onStyleChange={onStyleChange}
                        onStylesChange={onStylesChange}
                      />
                    ) : null
                  }
                />
              </StrokeSettingsPopover>
            </div>
          </div>
        </>
      ) : null}
    </PanelSection>
  );
}
