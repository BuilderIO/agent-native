import { useT } from "@agent-native/core/client/i18n";
import { parseScrubRelativeExpression } from "@agent-native/toolkit/design-tweaks";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import {
  InspectorGrid,
  InspectorSelectPopup,
} from "@agent-native/toolkit/ui/base-ui/inspector";
import {
  Menu,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import {
  Select,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@agent-native/toolkit/ui/base-ui/select";
import {
  IconBorderCorners,
  IconBorderRadius,
  IconCrop,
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
import {
  Fragment,
  useState,
  type CSSProperties,
  type ReactElement,
} from "react";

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
  authoredBorderRadiusValue,
  authoredStyleValue,
} from "./interaction-state-helpers";
import { PanelSection } from "./panel-primitives";
import { cssLengthNumber, fourValuesEqual } from "./position-helpers";
import { isMixedValue, MIXED_VALUE } from "./selection-helpers";
import type {
  BreakpointOverrideFieldContext,
  StyleChangeHandler,
  StyleChangeMeta,
  StylesChangeHandler,
} from "./style-change-types";
import {
  BLEND_MENU_GROUPS,
  BLEND_MENU_OPTIONS,
  BLEND_MODE_OPTIONS,
  parseNumericValue,
  type BlendMenuValue,
} from "./style-options";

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
  disabled = false,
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
  /** The layer takes no corner radius: the field stays in the grid, disabled. */
  disabled?: boolean;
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
          authored: authoredBorderRadiusValue(element),
          onBind: (cssVar) => writeRadius(`var(${cssVar})`),
          onDetach: (resolved) =>
            resolved ? writeRadius(resolved) : commitRadius(radius),
        }
      : undefined;
  const uniformField = (
    <div className="group/field relative">
      <TokenScrubInput
        label={t("editPanel.labels.cornerRadius")}
        ariaLabel={t("editPanel.labels.cornerRadius")}
        icon={IconBorderRadius}
        value={radius}
        onChange={commitRadius}
        unit={radiusUnit}
        mixed={radiusMixed}
        min={0}
        precision={0}
        disabled={disabled}
        tokenBinding={disabled ? undefined : radiusTokenBinding}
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
      <div className="min-w-0">
        {vectorPointRadius ? (
          <div className="group/field relative">
            <TokenScrubInput
              label={t("editPanel.labels.cornerRadius")}
              ariaLabel={t("editPanel.labels.cornerRadius")}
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
      </div>
    );
  }
  const independentCornersAction = (
    <SectionIconToggle
      label={independentCornersLabel}
      active={!disabled && showIndependentCorners}
      disabled={disabled}
      onClick={() => setShowIndependentCorners(!showIndependentCorners)}
    >
      <IconBorderCorners />
    </SectionIconToggle>
  );
  const independentCornersFields =
    !disabled && showIndependentCorners ? (
      <>
        <div className="min-w-0">
          <TokenScrubInput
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
        </div>
        <div className="min-w-0 col-span-2">
          <TokenScrubInput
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
        </div>
        <div className="min-w-0">
          <TokenScrubInput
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
        </div>
        <div className="min-w-0 col-span-2">
          <TokenScrubInput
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
        </div>
      </>
    ) : null;

  if (parentGrid) {
    return (
      <>
        <div className="min-w-0">{uniformField}</div>
        <div className="flex min-w-0 justify-center">
          {independentCornersAction}
        </div>
        {independentCornersFields}
      </>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <InspectorGrid className="items-center">
        <div className="col-span-2 min-w-0">{uniformField}</div>
        <div className="flex min-w-0 justify-center">
          {independentCornersAction}
        </div>
      </InspectorGrid>
      {independentCornersFields ? (
        <InspectorGrid className="items-center">
          {independentCornersFields}
        </InspectorGrid>
      ) : null}
    </div>
  );
}

type BlendMenuOption = (typeof BLEND_MENU_OPTIONS)[number];

function blendOptionLabel(option: BlendMenuOption, t: ReturnType<typeof useT>) {
  return "labelKey" in option ? t(option.labelKey) : option.label;
}

function blendMenuLabel(value: BlendMenuValue, t: ReturnType<typeof useT>) {
  const option = BLEND_MENU_OPTIONS.find((o) => o.value === value);
  return option ? blendOptionLabel(option, t) : value;
}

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
  const t = useT();
  const [open, setOpen] = useState(false);

  return (
    <Menu open={open} onOpenChange={setOpen}>
      <MenuTrigger render={children(open)} />
      <MenuPopup
        size="sm"
        side="left"
        align="start"
        sideOffset={8}
        collisionPadding={16}
        style={{ "--menu-compact-max-height": "100vb" } as CSSProperties}
      >
        <MenuRadioGroup
          value={selected}
          onValueChange={(value) => onSelect(value as BlendMenuValue)}
        >
          {selected === MIXED_VALUE ? (
            <>
              <MenuRadioItem value={MIXED_VALUE} indicator="check" disabled>
                {MIXED_VALUE}
              </MenuRadioItem>
              <MenuSeparator />
            </>
          ) : null}
          {BLEND_MENU_GROUPS.map((group, index) => (
            <Fragment key={group[0]}>
              {index > 0 ? <MenuSeparator /> : null}
              {group.map((value) => (
                <MenuRadioItem key={value} value={value} indicator="check">
                  {blendMenuLabel(value, t)}
                </MenuRadioItem>
              ))}
            </Fragment>
          ))}
        </MenuRadioGroup>
      </MenuPopup>
    </Menu>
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
  const selectedOption = BLEND_MENU_OPTIONS.find(
    (option) => option.value === selected,
  );
  const selectedLabel = selectedOption
    ? blendOptionLabel(selectedOption, t)
    : MIXED_VALUE;

  return (
    <InspectorGrid className="items-center">
      <div className="col-span-2 min-w-0">
        <Select
          value={selected}
          aria-label={`${blendModeLabel}: ${selectedLabel}`}
          onValueChange={(value) => {
            if (value === null || value === MIXED_VALUE) return;
            onSelect(value as BlendMenuValue);
          }}
        >
          <SelectTrigger className="min-w-0">
            <SelectValue>{selectedLabel}</SelectValue>
          </SelectTrigger>
          <InspectorSelectPopup>
            <SelectGroup>
              {selected === MIXED_VALUE ? (
                <SelectItem value={MIXED_VALUE} disabled>
                  {MIXED_VALUE}
                </SelectItem>
              ) : null}
              {BLEND_MENU_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {blendOptionLabel(option, t)}
                </SelectItem>
              ))}
            </SelectGroup>
          </InspectorSelectPopup>
        </Select>
      </div>
      <div className="flex min-w-0 justify-center">
        <SectionIconButton
          label={t("editPanel.labels.removeBlendMode")}
          onClick={() => onSelect("pass-through")}
        >
          <IconMinus />
        </SectionIconButton>
      </div>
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
            {hidden ? <IconEyeOff /> : <IconEye />}
          </SectionIconToggle>
          {element.primitiveKind === "frame" ||
          element.tagName.toLowerCase() === "body" ? (
            <SectionIconToggle
              label={t("editPanel.labels.clipContent")}
              active={styles.overflow === "hidden"}
              mixed={isMixedValue(styles.overflow)}
              onClick={() =>
                onStyleChange(
                  "overflow",
                  styles.overflow === "hidden" ? "visible" : "hidden",
                )
              }
            >
              <IconCrop />
            </SectionIconToggle>
          ) : null}
          <BlendModeMenu
            selected={blendMenuSelection}
            onSelect={selectBlendMode}
          >
            {(open) => (
              <IconButton
                type="button"
                variant={open ? "soft" : "ghost"}
                {...(open ? {} : { color: "gray" as const })}
                aria-label={t("editPanel.labels.blendMode")}
              >
                {blendMenuSelection === "pass-through" ? (
                  <IconDroplet />
                ) : (
                  <IconDropletFilled />
                )}
              </IconButton>
            )}
          </BlendModeMenu>
        </>
      }
    >
      <InspectorGrid className="items-center">
        <div className="group/field relative min-w-0">
          <TokenScrubInput
            label={t("editPanel.labels.opacity")}
            ariaLabel={t("editPanel.labels.opacity")}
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
        </div>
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
          hideForVectorPoint={vectorPointSelected}
          disabled={!showCornerRadius}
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
