import { useT } from "@agent-native/core/client/i18n";
import { parseScrubRelativeExpression } from "@agent-native/toolkit/design-tweaks";
import {
  IconBorderCorners,
  IconBorderRadius,
  IconCheck,
  IconChevronDown,
  IconDroplet,
  IconDropletFilled,
  IconEye,
  IconEyeOff,
  IconGridDots,
  IconMinus,
  IconRadiusBottomLeft,
  IconRadiusBottomRight,
  IconRadiusTopLeft,
  IconRadiusTopRight,
} from "@tabler/icons-react";
import { useState, type ReactElement, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import { type ScrubInputChangeMeta } from "../inspector";
import {
  TokenScrubInput,
  type TokenFieldBinding,
} from "../inspector/TokenScrubInput";
import type { ElementInfo } from "../types";
import { elementIdentityKey } from "./element-identity";
import { FieldTrailer } from "./field-primitives";
import { SectionIconButton, SectionIconToggle } from "./inspector-controls";
import {
  INSPECTOR_GRID_ACTION_GUTTER_SPAN,
  INSPECTOR_GRID_ACTION_PAIR_SPAN,
  INSPECTOR_GRID_ACTION_SPAN,
  INSPECTOR_GRID_COLUMNS,
  INSPECTOR_GRID_PAIR_GUTTER_SPAN,
  INSPECTOR_GRID_PAIR_SPAN,
  InspectorGrid,
  InspectorGridCell,
} from "./inspector-grid";
import { authoredStyleValue } from "./interaction-state-helpers";
import { PanelSection } from "./panel-primitives";
import { cssLengthNumber, fourValuesEqual } from "./position-helpers";
import { isMixedValue, MIXED_VALUE } from "./selection-helpers";
import type {
  BreakpointOverrideFieldContext,
  StyleChangeHandler,
  StyleChangeMeta,
  StylesChangeHandler,
} from "./style-change-types";
import { BLEND_MODE_OPTIONS, parseNumericValue } from "./style-options";

function cssRadiusUnit(value: string | undefined): "px" | "%" {
  return /^\s*-?(?:\d+\.?\d*|\.\d+)%/.test(value ?? "") ? "%" : "px";
}

const CORNER_RADIUS_FIELDS = [
  ["topLeft", "borderTopLeftRadius"],
  ["topRight", "borderTopRightRadius"],
  ["bottomRight", "borderBottomRightRadius"],
  ["bottomLeft", "borderBottomLeftRadius"],
] as const;

const CORNER_RADIUS_PROPERTIES = CORNER_RADIUS_FIELDS.map(
  ([, property]) => property as string,
);

export function cornerRadiusChangeMeta(
  meta: ScrubInputChangeMeta | undefined,
): StyleChangeMeta | undefined {
  if (!meta) return meta;
  const { relativeDelta, ...rest } = meta;
  if (typeof relativeDelta === "number" && !meta.relativeExpression) {
    return {
      ...rest,
      relativeExpression: {
        expression: `Mixed+(${relativeDelta})`,
        min: 0,
        precision: 0,
      },
      relativeDeltaProperties: CORNER_RADIUS_PROPERTIES,
    };
  }
  return meta.relativeExpression
    ? { ...meta, relativeDeltaProperties: CORNER_RADIUS_PROPERTIES }
    : meta;
}

export function opacityChangeMeta(
  meta: ScrubInputChangeMeta | undefined,
): StyleChangeMeta | undefined {
  if (!meta) return meta;
  const { relativeDelta, relativeExpression, ...rest } = meta;
  const percentExpression =
    relativeExpression?.expression ??
    (typeof relativeDelta === "number" ? `Mixed+(${relativeDelta})` : null);
  if (percentExpression === null) return meta;
  return {
    ...rest,
    relativeExpression: {
      expression: `(${percentExpression.replace(/\bMixed\b/i, "(Mixed*100)")})/100`,
      min: 0,
      max: 1,
    },
  };
}

export function CornerRadiusControl({
  styles,
  onStyleChange,
  onStylesChange,
  element,
  breakpointOverrideContext,
  parentGrid = false,
  vectorPointRadius,
  hideForVectorPoint,
}: {
  styles: Record<string, string>;
  onStyleChange: StyleChangeHandler;
  onStylesChange?: StylesChangeHandler;
  element?: ElementInfo;
  breakpointOverrideContext?: BreakpointOverrideFieldContext;
  parentGrid?: boolean;
  vectorPointRadius?: {
    value: number;
    max: number;
    onChange: (value: number, meta?: ScrubInputChangeMeta) => void;
  };
  hideForVectorPoint?: boolean;
}) {
  const t = useT();
  const independentCornersLabel = t("editPanel.labels.independentCorners");
  const cornerSources = {
    topLeft: styles.borderTopLeftRadius || styles.borderRadius,
    topRight: styles.borderTopRightRadius || styles.borderRadius,
    bottomRight: styles.borderBottomRightRadius || styles.borderRadius,
    bottomLeft: styles.borderBottomLeftRadius || styles.borderRadius,
  };
  const cornerMixed = {
    topLeft: isMixedValue(cornerSources.topLeft),
    topRight: isMixedValue(cornerSources.topRight),
    bottomRight: isMixedValue(cornerSources.bottomRight),
    bottomLeft: isMixedValue(cornerSources.bottomLeft),
  };
  const corners = {
    topLeft: cornerMixed.topLeft ? 0 : cssLengthNumber(cornerSources.topLeft),
    topRight: cornerMixed.topRight
      ? 0
      : cssLengthNumber(cornerSources.topRight),
    bottomRight: cornerMixed.bottomRight
      ? 0
      : cssLengthNumber(cornerSources.bottomRight),
    bottomLeft: cornerMixed.bottomLeft
      ? 0
      : cssLengthNumber(cornerSources.bottomLeft),
  };
  const cornerUnits = {
    topLeft: cssRadiusUnit(cornerSources.topLeft),
    topRight: cssRadiusUnit(cornerSources.topRight),
    bottomRight: cssRadiusUnit(cornerSources.bottomRight),
    bottomLeft: cssRadiusUnit(cornerSources.bottomLeft),
  };
  const anyCornerMixed =
    cornerMixed.topLeft ||
    cornerMixed.topRight ||
    cornerMixed.bottomRight ||
    cornerMixed.bottomLeft;
  const allCornersMixed =
    cornerMixed.topLeft &&
    cornerMixed.topRight &&
    cornerMixed.bottomRight &&
    cornerMixed.bottomLeft;
  const cornersDiffer = anyCornerMixed
    ? !allCornersMixed
    : !fourValuesEqual([
        corners.topLeft,
        corners.topRight,
        corners.bottomRight,
        corners.bottomLeft,
      ]) || new Set(Object.values(cornerUnits)).size > 1;
  const radiusUnit = cssRadiusUnit(
    cornersDiffer
      ? cornerSources.topLeft
      : styles.borderRadius || cornerSources.topLeft,
  );
  const [showIndependentCorners, setShowIndependentCorners] =
    useState(cornersDiffer);
  const radiusMixed =
    anyCornerMixed || cornersDiffer || isMixedValue(styles.borderRadius);
  const radius = radiusMixed
    ? 0
    : cssLengthNumber(styles.borderRadius || String(corners.topLeft));
  const writeRadius = (next: string, meta?: ScrubInputChangeMeta) => {
    const patch = {
      borderRadius: next,
      borderTopLeftRadius: next,
      borderTopRightRadius: next,
      borderBottomRightRadius: next,
      borderBottomLeftRadius: next,
    };
    const changeMeta = cornerRadiusChangeMeta(meta);
    if (onStylesChange) {
      onStylesChange(patch, changeMeta);
      return;
    }
    Object.entries(patch).forEach(([property, style]) =>
      onStyleChange(property, style, changeMeta),
    );
  };
  const commitRadius = (value: number, meta?: ScrubInputChangeMeta) => {
    const relative = cornerRadiusChangeMeta(meta)?.relativeExpression;
    if (relative && cornersDiffer && !anyCornerMixed) {
      const patch: Record<string, string> = {};
      for (const [corner, property] of CORNER_RADIUS_FIELDS) {
        const next = parseScrubRelativeExpression(
          relative.expression,
          corners[corner],
          { unit: cornerUnits[corner], min: 0, precision: 0 },
        );
        if (!next) return;
        patch[property] = `${next.value}${cornerUnits[corner]}`;
      }
      const phaseMeta = meta?.phase ? { phase: meta.phase } : undefined;
      if (onStylesChange) onStylesChange(patch, phaseMeta);
      else
        Object.entries(patch).forEach(([property, style]) =>
          onStyleChange(property, style, phaseMeta),
        );
      return;
    }
    writeRadius(`${Math.max(0, Math.round(value))}${radiusUnit}`, meta);
  };
  const radiusTokenBinding: TokenFieldBinding | undefined =
    element && !cornersDiffer
      ? {
          accepts: ["radius"],
          authored: authoredStyleValue(element, "borderRadius"),
          onBind: (cssVar) => writeRadius(`var(${cssVar})`),
          onDetach: (resolved) =>
            resolved ? writeRadius(resolved) : commitRadius(radius),
        }
      : undefined;
  const uniformField = (
    <div className="group/field relative">
      <AppearanceScrubField
        label={t("editPanel.labels.cornerRadius")}
        icon={IconBorderRadius}
        value={radius}
        onChange={commitRadius}
        unit={radiusUnit}
        mixed={radiusMixed}
        min={0}
        precision={0}
        tokenBinding={radiusTokenBinding}
      />
      {element ? (
        <FieldTrailer
          element={element}
          overrideProperty="border-radius"
          breakpointOverrideContext={breakpointOverrideContext}
          className="absolute -top-2 right-0"
        />
      ) : null}
    </div>
  );
  if (vectorPointRadius || hideForVectorPoint) {
    return (
      <>
        <InspectorGridCell span={INSPECTOR_GRID_ACTION_PAIR_SPAN}>
          {vectorPointRadius ? (
            <div className="group/field relative">
              <AppearanceScrubField
                label={t("editPanel.labels.cornerRadius")}
                icon={IconBorderRadius}
                value={vectorPointRadius.value}
                onChange={vectorPointRadius.onChange}
                unit="px"
                min={0}
                max={vectorPointRadius.max}
                precision={0}
              />
            </div>
          ) : null}
        </InspectorGridCell>
        <InspectorGridCell
          span={INSPECTOR_GRID_ACTION_GUTTER_SPAN}
          ariaHidden
        />
        <InspectorGridCell span={INSPECTOR_GRID_ACTION_SPAN} ariaHidden />
      </>
    );
  }
  const independentCornersAction = (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn(
            "size-6 rounded-md text-muted-foreground hover:bg-[var(--design-editor-control-bg)] hover:text-foreground",
            showIndependentCorners &&
              "bg-[var(--design-editor-accent-color)]/20 text-[var(--design-editor-accent-color)] hover:bg-[var(--design-editor-accent-color)]/20 hover:text-[var(--design-editor-accent-color)]",
          )}
          aria-label={independentCornersLabel}
          aria-pressed={showIndependentCorners}
          onClick={() => setShowIndependentCorners(!showIndependentCorners)}
        >
          <IconBorderCorners className="size-3.5" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{independentCornersLabel}</TooltipContent>
    </Tooltip>
  );
  const independentCornersFields = showIndependentCorners ? (
    <InspectorGrid className="items-center" layout="pair">
      <InspectorGridCell span={INSPECTOR_GRID_PAIR_SPAN}>
        <AppearanceScrubField
          label={t("editPanel.labels.topLeft")}
          ariaLabel="Top left"
          icon={IconRadiusTopLeft}
          value={corners.topLeft}
          unit={cornerUnits.topLeft}
          onChange={(value, meta) =>
            onStyleChange(
              "borderTopLeftRadius",
              `${Math.max(0, Math.round(value))}${cornerUnits.topLeft}`,
              meta,
            )
          }
          mixed={cornerMixed.topLeft}
          min={0}
          precision={1}
        />
      </InspectorGridCell>
      <InspectorGridCell span={INSPECTOR_GRID_PAIR_GUTTER_SPAN} ariaHidden />
      <InspectorGridCell span={INSPECTOR_GRID_PAIR_SPAN}>
        <AppearanceScrubField
          label={t("editPanel.labels.topRight")}
          ariaLabel="Top right"
          icon={IconRadiusTopRight}
          value={corners.topRight}
          unit={cornerUnits.topRight}
          onChange={(value, meta) =>
            onStyleChange(
              "borderTopRightRadius",
              `${Math.max(0, Math.round(value))}${cornerUnits.topRight}`,
              meta,
            )
          }
          mixed={cornerMixed.topRight}
          min={0}
          precision={1}
        />
      </InspectorGridCell>
      <InspectorGridCell span={INSPECTOR_GRID_PAIR_SPAN}>
        <AppearanceScrubField
          label={t("editPanel.labels.bottomLeft")}
          ariaLabel="Bottom left"
          icon={IconRadiusBottomLeft}
          value={corners.bottomLeft}
          unit={cornerUnits.bottomLeft}
          onChange={(value, meta) =>
            onStyleChange(
              "borderBottomLeftRadius",
              `${Math.max(0, Math.round(value))}${cornerUnits.bottomLeft}`,
              meta,
            )
          }
          mixed={cornerMixed.bottomLeft}
          min={0}
          precision={1}
        />
      </InspectorGridCell>
      <InspectorGridCell span={INSPECTOR_GRID_PAIR_GUTTER_SPAN} ariaHidden />
      <InspectorGridCell span={INSPECTOR_GRID_PAIR_SPAN}>
        <AppearanceScrubField
          label={t("editPanel.labels.bottomRight")}
          ariaLabel="Bottom right"
          icon={IconRadiusBottomRight}
          value={corners.bottomRight}
          unit={cornerUnits.bottomRight}
          onChange={(value, meta) =>
            onStyleChange(
              "borderBottomRightRadius",
              `${Math.max(0, Math.round(value))}${cornerUnits.bottomRight}`,
              meta,
            )
          }
          mixed={cornerMixed.bottomRight}
          min={0}
          precision={1}
        />
      </InspectorGridCell>
    </InspectorGrid>
  ) : null;

  if (parentGrid) {
    return (
      <>
        <InspectorGridCell span={INSPECTOR_GRID_ACTION_PAIR_SPAN}>
          {uniformField}
        </InspectorGridCell>
        <InspectorGridCell
          span={INSPECTOR_GRID_ACTION_GUTTER_SPAN}
          ariaHidden
        />
        <InspectorGridCell
          span={INSPECTOR_GRID_ACTION_SPAN}
          className="flex justify-center"
        >
          {independentCornersAction}
        </InspectorGridCell>
        {independentCornersFields ? (
          <InspectorGridCell span={INSPECTOR_GRID_COLUMNS}>
            {independentCornersFields}
          </InspectorGridCell>
        ) : null}
      </>
    );
  }

  return (
    <div className="space-y-2">
      <InspectorGrid className="items-center" layout="field-action">
        <InspectorGridCell span={24}>{uniformField}</InspectorGridCell>
        <InspectorGridCell span={4} className="flex justify-center">
          {independentCornersAction}
        </InspectorGridCell>
      </InspectorGrid>
      {independentCornersFields}
    </div>
  );
}

export function AppearanceScrubField({
  label,
  ariaLabel,
  icon,
  value,
  onChange,
  mixed = false,
  min,
  max,
  step,
  unit,
  precision,
  disabled = false,
  tokenBinding,
}: {
  label: string;
  ariaLabel?: string;
  tokenBinding?: TokenFieldBinding | undefined;
  icon: (props: { className?: string }) => ReactNode;
  value: number;
  onChange: (value: number, meta?: ScrubInputChangeMeta) => void;
  mixed?: boolean;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  precision?: number;
  disabled?: boolean;
}) {
  return (
    <TokenScrubInput
      tokenBinding={tokenBinding}
      label={label}
      ariaLabel={ariaLabel ?? label}
      icon={icon}
      value={value}
      onChange={onChange}
      mixed={mixed}
      {...(min !== undefined ? { min } : {})}
      {...(max !== undefined ? { max } : {})}
      {...(step !== undefined ? { step } : {})}
      {...(unit !== undefined ? { unit } : {})}
      {...(precision !== undefined ? { precision } : {})}
      disabled={disabled}
      className="w-full min-w-0 gap-0"
      labelClassName="h-6 w-7 justify-center gap-0 rounded-l-md rounded-r-none border border-r-0 border-[var(--design-editor-control-border)] bg-[var(--design-editor-control-bg)] text-muted-foreground [&>span]:sr-only"
      inputClassName="h-6 min-w-0 rounded-l-none rounded-r-md border-[var(--design-editor-control-border)] border-l-0 bg-[var(--design-editor-control-bg)] px-0 text-left shadow-none focus-visible:ring-1 focus-visible:ring-[var(--design-editor-accent-color)]"
    />
  );
}

const BLEND_MENU_OPTIONS = [
  {
    value: "pass-through",
    label: "Pass through", // i18n-ignore design blend mode label
  },
  ...BLEND_MODE_OPTIONS,
] as const;

type BlendMenuValue = (typeof BLEND_MENU_OPTIONS)[number]["value"];
type BlendMenuSelection = BlendMenuValue | typeof MIXED_VALUE;

export function resolveBlendMenuSelection(
  styles: Record<string, string>,
): BlendMenuSelection {
  const blendMode =
    BLEND_MODE_OPTIONS.find((option) => option.value === styles.mixBlendMode)
      ?.value ?? "normal";
  if (
    isMixedValue(styles.mixBlendMode) ||
    (blendMode === "normal" && isMixedValue(styles.isolation))
  ) {
    return MIXED_VALUE;
  }
  return blendMode === "normal" && styles.isolation !== "isolate"
    ? "pass-through"
    : blendMode;
}

function applyBlendMode(
  onStyleChange: StyleChangeHandler,
  value: BlendMenuValue,
) {
  if (value === "pass-through") {
    onStyleChange("mixBlendMode", "normal");
    onStyleChange("isolation", "auto");
    return;
  }
  onStyleChange("mixBlendMode", value);
  if (value === "normal") onStyleChange("isolation", "isolate");
}

function BlendModeMenu({
  selected,
  onSelect,
  children,
}: {
  selected: BlendMenuSelection;
  onSelect: (value: BlendMenuValue) => void;
  children: (open: boolean) => ReactElement;
}) {
  const [open, setOpen] = useState(false);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>{children(open)}</DropdownMenuTrigger>
      <DropdownMenuContent
        side="left"
        align="start"
        sideOffset={8}
        className="z-[100010] w-48 border-[var(--design-editor-control-border)] bg-[var(--design-editor-panel-bg)] text-foreground shadow-2xl"
      >
        {selected === MIXED_VALUE ? (
          <>
            {/* Placeholder state for a mixed selection: the check sits next to
                "Mixed" instead of a wrong concrete mode. Picking any option
                below applies it to every selected object. */}
            <div className="flex h-9 items-center gap-3 rounded-md px-3 text-[13px] text-muted-foreground">
              <span className="flex size-4 shrink-0 items-center justify-center">
                <IconCheck className="size-4" />
              </span>
              <span>{MIXED_VALUE}</span>
            </div>
            <DropdownMenuSeparator />
          </>
        ) : null}
        {BLEND_MENU_OPTIONS.map((option) => (
          <DropdownMenuItem
            key={option.value}
            className="flex cursor-pointer items-center"
            onSelect={() => onSelect(option.value)}
          >
            <span className="flex size-4 shrink-0 items-center justify-center">
              {selected === option.value ? (
                <IconCheck className="size-4" />
              ) : null}
            </span>
            <span>{option.label}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function BlendModeRow({
  selected,
  onSelect,
}: {
  selected: Exclude<BlendMenuSelection, "pass-through">;
  onSelect: (value: BlendMenuValue) => void;
}) {
  const t = useT();
  const blendModeLabel = t("editPanel.labels.blendMode");
  const selectedLabel =
    BLEND_MENU_OPTIONS.find((option) => option.value === selected)?.label ??
    MIXED_VALUE;

  return (
    <InspectorGrid className="items-center" layout="field-action">
      <InspectorGridCell
        span={INSPECTOR_GRID_COLUMNS - INSPECTOR_GRID_ACTION_SPAN}
      >
        <BlendModeMenu selected={selected} onSelect={onSelect}>
          {(open) => (
            <Button
              type="button"
              variant="ghost"
              aria-label={`${blendModeLabel}: ${selectedLabel}`}
              className={cn(
                "h-6 w-full min-w-0 cursor-pointer justify-start gap-1.5 rounded-md border border-[var(--design-editor-control-border)] bg-[var(--design-editor-control-bg)] px-1.5 !text-[11px] font-normal text-foreground shadow-none hover:bg-[var(--design-editor-control-bg)]",
                open && "ring-1 ring-[var(--design-editor-accent-color)]",
              )}
            >
              <IconDroplet className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate text-left">
                {selectedLabel}
              </span>
              <IconChevronDown className="size-3 shrink-0 text-muted-foreground" />
            </Button>
          )}
        </BlendModeMenu>
      </InspectorGridCell>
      <InspectorGridCell
        span={INSPECTOR_GRID_ACTION_SPAN}
        className="flex justify-center"
      >
        <SectionIconButton
          label={t("editPanel.labels.removeBlendMode")}
          onClick={() => onSelect("pass-through")}
        >
          <IconMinus className="size-3.5" />
        </SectionIconButton>
      </InspectorGridCell>
    </InspectorGrid>
  );
}

export function AppearanceProperties({
  element,
  onStyleChange,
  onStylesChange,
  hidden,
  onToggleHidden,
  breakpointOverrideContext,
  vectorPointRadius,
  vectorPointSelected = false,
  showCornerRadius = true,
  onVectorPointRadiusChange,
}: {
  element: ElementInfo;
  onStyleChange: StyleChangeHandler;
  onStylesChange?: StylesChangeHandler;
  hidden: boolean;
  onToggleHidden?: () => void;
  breakpointOverrideContext?: BreakpointOverrideFieldContext;
  vectorPointRadius?: { value: number; max: number } | null;
  vectorPointSelected?: boolean;
  showCornerRadius?: boolean;
  onVectorPointRadiusChange?: (
    value: number,
    meta?: ScrubInputChangeMeta,
  ) => void;
}) {
  const t = useT();
  const styles = element.computedStyles;
  const blendMenuSelection = resolveBlendMenuSelection(styles);
  const selectBlendMode = (value: BlendMenuValue) =>
    applyBlendMode(onStyleChange, value);
  return (
    <PanelSection
      title={t("root.commandAppearance")}
      actions={
        <>
          <SectionIconToggle
            label={
              hidden
                ? "Show" /* i18n-ignore design inspector action */
                : "Hide" /* i18n-ignore design inspector action */
            }
            active={hidden}
            onClick={onToggleHidden}
            disabled={!onToggleHidden}
          >
            {hidden ? (
              <IconEyeOff className="size-3.5" />
            ) : (
              <IconEye className="size-3.5" />
            )}
          </SectionIconToggle>
          <BlendModeMenu
            selected={blendMenuSelection}
            onSelect={selectBlendMode}
          >
            {(open) => (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("editPanel.labels.blendMode")}
                aria-pressed={open}
                className={cn(
                  "size-6 cursor-pointer rounded-md text-muted-foreground hover:text-foreground",
                  open &&
                    "bg-[var(--design-editor-accent-color)]/20 text-[var(--design-editor-accent-color)] hover:text-[var(--design-editor-accent-color)]",
                )}
              >
                {blendMenuSelection === "pass-through" ? (
                  <IconDroplet className="size-3.5" />
                ) : (
                  <IconDropletFilled className="size-3.5" />
                )}
              </Button>
            )}
          </BlendModeMenu>
        </>
      }
    >
      <InspectorGrid className="items-center" layout="action-pair">
        <InspectorGridCell
          span={INSPECTOR_GRID_ACTION_PAIR_SPAN}
          className="group/field relative"
        >
          <AppearanceScrubField
            label={t("editPanel.labels.opacity")}
            icon={IconGridDots}
            value={
              isMixedValue(styles.opacity)
                ? 0
                : parseNumericValue(styles.opacity || "1") * 100
            }
            onChange={(v, meta) =>
              onStyleChange(
                "opacity",
                String(Number((v / 100).toFixed(3))),
                opacityChangeMeta(meta),
              )
            }
            mixed={isMixedValue(styles.opacity)}
            min={0}
            max={100}
            step={1}
            unit="%"
            precision={1}
            tokenBinding={{
              accepts: ["opacity"],
              authored: authoredStyleValue(element, "opacity"),
              onBind: (cssVar) => onStyleChange("opacity", `var(${cssVar})`),
              onDetach: (resolved) =>
                onStyleChange("opacity", resolved ?? (styles.opacity || "1")),
            }}
          />
          <FieldTrailer
            element={element}
            overrideProperty="opacity"
            breakpointOverrideContext={breakpointOverrideContext}
            className="absolute -top-2 right-0"
          />
        </InspectorGridCell>
        <InspectorGridCell
          span={INSPECTOR_GRID_ACTION_GUTTER_SPAN}
          ariaHidden
        />
        {/* Selection-stable key so per-selection UI state (the independent-
            corners toggle, which ratchets open while corners differ) resets on
            selection change instead of leaking to the next element — same
            pattern as ExportSettingsPanel. */}
        <CornerRadiusControl
          key={elementIdentityKey(element)}
          styles={styles}
          onStyleChange={onStyleChange}
          onStylesChange={onStylesChange}
          element={element}
          breakpointOverrideContext={breakpointOverrideContext}
          parentGrid
          vectorPointRadius={
            showCornerRadius && vectorPointRadius && onVectorPointRadiusChange
              ? { ...vectorPointRadius, onChange: onVectorPointRadiusChange }
              : undefined
          }
          hideForVectorPoint={vectorPointSelected || !showCornerRadius}
        />
      </InspectorGrid>
      {blendMenuSelection !== "pass-through" ? (
        <BlendModeRow
          selected={blendMenuSelection}
          onSelect={selectBlendMode}
        />
      ) : null}
    </PanelSection>
  );
}
