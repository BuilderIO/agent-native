import { useT } from "@agent-native/core/client/i18n";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { Input, InputSlot } from "@agent-native/toolkit/ui/base-ui/input";
import {
  PropertyNumber,
  type PropertyNumberExpressions,
} from "@agent-native/toolkit/ui/base-ui/layout-properties";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import {
  Popover,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { CubeIcon, TransformIcon } from "@radix-ui/react-icons";
import type { Transform3DParts } from "@shared/canvas-math";
import { parseCssColor, withCssColorOpacity } from "@shared/color-utils";
import {
  IconBackground,
  IconBlur,
  IconChevronDown,
  IconCrosshair,
  IconDroplet,
  IconEye,
  IconEyeOff,
  IconMinus,
  IconPlus,
  IconSquare,
  IconSun,
} from "@tabler/icons-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

import type { RenderNestedColorPicker } from "../inspector/color-picker-nested";
import {
  DesignColorPicker,
  inferPaintType,
} from "../inspector/DesignColorPicker";
import {
  InspectorControlField,
  InspectorControlPopoverContent,
} from "../inspector/InspectorControlPopover";
import {
  hasSelectedNativeEffects,
  NativeShaderEffectSection,
} from "../inspector/NativeShaderPanel";
import {
  SavedGlslEffectRow,
  useHasSavedGlslEffect,
} from "../inspector/saved-glsl-shader";
import type { ShaderEditorContext } from "../shader-source-coordination";
import type { ElementInfo } from "../types";
import { isTextElement } from "./element-classification";
import { elementStableKey } from "./element-identity";
import { FieldTrailer } from "./field-primitives";
import { splitCssLayers } from "./fill-gradient-helpers";
import {
  RowDragHandle,
  SectionIconButton,
  useRowDragReorder,
} from "./inspector-controls";
import { authoredStyleValue } from "./interaction-state-helpers";
import { ColorInput, PanelSection } from "./panel-primitives";
import {
  colorHasVisibleAlpha,
  compactCssValue,
  cssColorOrFallback,
  roundToOneDecimal,
} from "./position-helpers";
import { isMixedValue } from "./selection-helpers";
import type {
  StyleChangeHandler,
  StyleChangeMeta,
  StylesChangeHandler,
} from "./style-change-types";
import {
  readTransform3D,
  removeTransform3D,
  writeTransform3D,
  ZERO_TRANSFORM_3D,
} from "./transform-3d";

export interface ShadowLayer {
  id: string;
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: string;
  inset: boolean;
}

// guard:allow-raw-color — authored shadows need a concrete CSS color fallback.
const DEFAULT_DROP_SHADOW_COLOR = "rgba(0, 0, 0, 0.25)";

export function defaultDropShadowLayer(index: number): ShadowLayer {
  return {
    id: `shadow-${index}`,
    x: 0,
    y: 4,
    blur: 12,
    spread: 0,
    color: DEFAULT_DROP_SHADOW_COLOR,
    inset: false,
  };
}

export function parseShadowLayers(value: string | undefined): ShadowLayer[] {
  return splitCssLayers(value || "")
    .filter((layer) => layer && layer !== "none")
    .map((layer, index) => parseShadowLayer(layer, index));
}

function parseShadowLayer(layer: string, index: number): ShadowLayer {
  const tokens = splitCssTokens(layer);
  const inset = tokens.includes("inset");
  const colorToken =
    tokens.find((token) => parseCssColor(token) || token === "transparent") ??
    tokens.find((token) => token !== "inset" && !/^[-+]?[\d.]/.test(token)) ??
    DEFAULT_DROP_SHADOW_COLOR;
  const numericTokens = tokens
    .filter((token) => token !== "inset" && token !== colorToken)
    .map((token) => parseFloat(token))
    .filter((value) => Number.isFinite(value));

  return {
    id: `shadow-${index}`,
    x: numericTokens[0] ?? 0,
    y: numericTokens[1] ?? 4,
    blur: numericTokens[2] ?? 12,
    spread: numericTokens[3] ?? 0,
    color: colorToken,
    inset,
  };
}

function splitCssTokens(value: string): string[] {
  const tokens: string[] = [];
  let start = 0;
  let depth = 0;
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if (char === "(") depth += 1;
    if (char === ")") depth = Math.max(0, depth - 1);
    if (/\s/.test(char) && depth === 0) {
      const token = value.slice(start, index).trim();
      if (token) tokens.push(token);
      start = index + 1;
    }
  }
  const finalToken = value.slice(start).trim();
  if (finalToken) tokens.push(finalToken);
  return tokens;
}

export function serializeShadowLayers(layers: ShadowLayer[]) {
  if (!layers.length) return "none";
  return layers
    .map((layer) =>
      [
        layer.inset ? "inset" : "",
        `${roundToOneDecimal(layer.x)}px`,
        `${roundToOneDecimal(layer.y)}px`,
        `${Math.max(0, roundToOneDecimal(layer.blur))}px`,
        `${roundToOneDecimal(layer.spread)}px`,
        layer.color,
      ]
        .filter(Boolean)
        .join(" "),
    )
    .join(", ");
}

export function serializeTextShadowLayers(layers: ShadowLayer[]) {
  const visible = layers.filter((layer) => !layer.inset);
  if (!visible.length) return "none";
  return visible
    .map((layer) =>
      [
        `${roundToOneDecimal(layer.x)}px`,
        `${roundToOneDecimal(layer.y)}px`,
        `${Math.max(0, roundToOneDecimal(layer.blur))}px`,
        layer.color,
      ].join(" "),
    )
    .join(", ");
}

export function readBlurFilter(value: string | undefined): number {
  const match = value?.match(/blur\((-?(?:\d+(?:\.\d+)?|\.\d+))px\)/);
  return match ? Math.max(0, Number(match[1])) : 0;
}

function hasBlurFilter(value: string | undefined): boolean {
  return /blur\(/.test(value || "");
}

export function setBlurFilterValue(
  value: string | undefined,
  blur: number,
): string {
  const blurFn = `blur(${Math.max(0, roundToOneDecimal(blur))}px)`;
  const existing = isMixedValue(value) ? "" : compactCssValue(value, "");
  return existing.includes("blur(")
    ? existing.replace(/blur\([^)]*\)/, blurFn)
    : existing && existing !== "none"
      ? `${existing} ${blurFn}`
      : blurFn;
}

export function removeBlurFilterValue(value: string | undefined): string {
  const existing = compactCssValue(value, "");
  if (!existing || existing === "none") return "none";
  const remaining = existing
    .replace(/blur\([^)]*\)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return remaining || "none";
}

export function remapIndexedShadowStash(
  stash: Record<string, string>,
  elementKey: string,
  nextLayers: readonly Pick<ShadowLayer, "id">[],
): Record<string, string> {
  const prefix = `${elementKey}:shadow:`;
  const moved = nextLayers.flatMap((layer, index) => {
    const value = stash[`${prefix}${layer.id}`];
    return value === undefined ? [] : [[`${prefix}shadow-${index}`, value]];
  });
  if (!Object.keys(stash).some((key) => key.startsWith(prefix))) return stash;
  const next = Object.fromEntries(
    Object.entries(stash).filter(([key]) => !key.startsWith(prefix)),
  );
  for (const [key, value] of moved) next[key] = value;
  const stashEntries = Object.entries(stash);
  if (
    stashEntries.length === Object.keys(next).length &&
    stashEntries.every(([key, value]) => next[key] === value)
  ) {
    return stash;
  }
  return next;
}

function shadowColorWithOpacity(color: string, opacity: number): string {
  return (
    withCssColorOpacity(color, opacity) ??
    // guard:allow-raw-color — a shadow with no readable color falls back to concrete transparent black.
    (opacity <= 0 ? "rgba(0, 0, 0, 0)" : color)
  );
}

export function effectsSelectionIsMixed(styles: {
  boxShadow?: string;
  filter?: string;
  backdropFilter?: string;
  webkitBackdropFilter?: string;
}): boolean {
  return [
    styles.boxShadow,
    styles.filter,
    styles.backdropFilter,
    styles.webkitBackdropFilter,
  ].some(isMixedValue);
}

export function EffectPopoverRow({
  title,
  popoverTitle = title,
  icon,
  visible,
  onToggleVisibility,
  onRemove,
  dragHandleLabel,
  dropIndicator,
  rowProps,
  handleProps,
  trailer,
  titleAccessory,
  headerActions,
  footer,
  children,
}: {
  title: string;
  /** The popover's heading, when it names the kind rather than the row. */
  popoverTitle?: string;
  icon: ReactNode;
  visible: boolean;
  onToggleVisibility: () => void;
  onRemove: () => void;
  dragHandleLabel?: string;
  dropIndicator?: "before" | "after" | null;
  rowProps?: ReturnType<ReturnType<typeof useRowDragReorder>["getRowProps"]>;
  handleProps?: ReturnType<
    ReturnType<typeof useRowDragReorder>["getHandleProps"]
  >;
  trailer?: ReactNode;
  titleAccessory?: ReactNode;
  headerActions?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div
        {...rowProps}
        className="group relative grid grid-cols-[minmax(0,1fr)_var(--control-height-3)_var(--control-height-3)] items-center gap-1"
      >
        {handleProps ? (
          <div className="absolute -start-4 flex h-6 items-center">
            <RowDragHandle
              label={dragHandleLabel ?? t("editPanel.labels.reorderLayer")}
              dropIndicator={dropIndicator}
              {...handleProps}
            />
          </div>
        ) : null}
        <div className="min-w-0">
          {/* The field only names the effect and opens its settings; it never
          takes a caret or focus, so keyboard users reach it through the icon. */}
          <Input
            variant="surface"
            readOnly
            tabIndex={-1}
            aria-label={title}
            value={title}
            className="[&_.input-control]:cursor-default [&_.input-control]:select-none [&_.input-control]:caret-transparent"
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => setOpen(true)}
          >
            <InputSlot>
              <PopoverTrigger
                render={
                  <IconButton
                    type="button"
                    variant="ghost"
                    color="gray"
                    size="sm"
                    aria-label={title}
                  />
                }
              >
                {icon}
              </PopoverTrigger>
            </InputSlot>
          </Input>
        </div>
        <SectionIconButton
          label={
            visible
              ? t("editPanel.labels.hideLayer")
              : t("editPanel.labels.showLayer")
          }
          onClick={onToggleVisibility}
        >
          {visible ? <IconEye /> : <IconEyeOff />}
        </SectionIconButton>
        <SectionIconButton
          label={t("editPanel.labels.removeLayer")}
          onClick={onRemove}
        >
          <IconMinus />
        </SectionIconButton>
        {trailer ? (
          <div className="absolute inset-y-0 end-14 z-10 flex w-2 items-center justify-center">
            {trailer}
          </div>
        ) : null}
      </div>
      <InspectorControlPopoverContent
        title={popoverTitle}
        icon={icon}
        titleAccessory={titleAccessory}
        headerActions={headerActions}
        onClose={() => setOpen(false)}
        footer={footer}
      >
        {children}
      </InspectorControlPopoverContent>
    </Popover>
  );
}

export function EffectNumber({
  label,
  prefix,
  value,
  min,
  expressions,
  disabled,
  placeholder,
  onChange,
}: {
  label: string;
  prefix?: ReactNode;
  value: number | null;
  min?: number | undefined;
  expressions?: PropertyNumberExpressions;
  disabled?: boolean;
  placeholder?: string;
  onChange: (value: number, meta: StyleChangeMeta) => void;
}) {
  const pendingRef = useRef<number | null>(null);
  const closingRef = useRef(false);
  useLayoutEffect(
    () => () => {
      closingRef.current = true;
    },
    [],
  );
  return (
    <PropertyNumber
      label={label}
      prefix={prefix}
      value={value}
      min={min}
      step={1}
      {...(expressions && { expressions })}
      {...(disabled !== undefined && { disabled })}
      {...(placeholder !== undefined && { placeholder })}
      onEdit={(edit) => {
        if (edit.phase === "preview") {
          pendingRef.current = edit.value;
          onChange(edit.value, { phase: "preview" });
          return;
        }
        const pending = pendingRef.current;
        pendingRef.current = null;
        if (edit.phase === "commit") {
          onChange(edit.value, { phase: "commit" });
        } else if (closingRef.current && pending !== null) {
          onChange(pending, { phase: "commit" });
        } else if (value !== null) {
          onChange(value, { phase: "cancel" });
        }
      }}
    />
  );
}

export function BlurControl({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number, meta: StyleChangeMeta) => void;
}) {
  return (
    <InspectorControlField label={label}>
      <EffectNumber
        label={`${label} value`}
        value={value}
        min={0}
        onChange={onChange}
      />
    </InspectorControlField>
  );
}

export function ShadowNumberControl({
  label,
  ariaLabel,
  value,
  min,
  onChange,
}: {
  label: ReactNode;
  ariaLabel: string;
  value: number;
  min?: number;
  onChange: (value: number, meta: StyleChangeMeta) => void;
}) {
  return (
    <EffectNumber
      label={`${ariaLabel} value`}
      prefix={label}
      value={value}
      min={min}
      onChange={onChange}
    />
  );
}

function ShadowEffectRow({
  layer,
  index,
  isTextShadow,
  onChange,
  onRemove,
  onToggleVisibility,
  dragHandleLabel,
  dropIndicator,
  rowProps,
  handleProps,
  element,
}: {
  layer: ShadowLayer;
  index: number;
  isTextShadow: boolean;
  onChange: (patch: Partial<ShadowLayer>, meta?: StyleChangeMeta) => void;
  onRemove: () => void;
  onToggleVisibility: () => void;
  dragHandleLabel: string;
  dropIndicator?: "before" | "after" | null;
  rowProps: ReturnType<ReturnType<typeof useRowDragReorder>["getRowProps"]>;
  handleProps: ReturnType<
    ReturnType<typeof useRowDragReorder>["getHandleProps"]
  >;
  element?: ElementInfo;
}) {
  const t = useT();
  const effectType = layer.inset
    ? t("editPanel.labels.innerShadow")
    : t("editPanel.labels.dropShadow");
  const title = index === 0 ? effectType : `${effectType} ${index + 1}`;
  return (
    <EffectPopoverRow
      title={title}
      icon={<IconSquare />}
      visible={colorHasVisibleAlpha(layer.color)}
      onToggleVisibility={onToggleVisibility}
      dragHandleLabel={dragHandleLabel}
      dropIndicator={dropIndicator}
      rowProps={rowProps}
      handleProps={handleProps}
      onRemove={onRemove}
      titleAccessory={
        !isTextShadow && (
          <Menu>
            <MenuTrigger
              render={
                <IconButton
                  type="button"
                  variant="ghost"
                  color="gray"
                  size="sm"
                  aria-label={
                    "Change shadow type" /* i18n-copy-ignore: Existing i18n-ignore label moved unchanged. */
                  }
                />
              }
            >
              <IconChevronDown />
            </MenuTrigger>
            <MenuPopup size="sm" align="start">
              <MenuItem onClick={() => onChange({ inset: false })}>
                {t("editPanel.labels.dropShadow")}
              </MenuItem>
              <MenuItem onClick={() => onChange({ inset: true })}>
                {t("editPanel.labels.innerShadow")}
              </MenuItem>
            </MenuPopup>
          </Menu>
        )
      }
      headerActions={
        <span
          className="flex size-6 items-center justify-center text-fg-muted"
          aria-hidden
        >
          <IconDroplet />
        </span>
      }
      trailer={
        index === 0 && element ? (
          <FieldTrailer element={element} overrideProperty="box-shadow" />
        ) : undefined
      }
    >
      <div className="flex min-w-0 flex-col gap-2">
        <InspectorControlField label={t("editPanel.labels.position")}>
          <div className="flex min-w-0 flex-col gap-2">
            <ShadowNumberControl
              label="X"
              ariaLabel="X"
              value={layer.x}
              onChange={(value, meta) => onChange({ x: value }, meta)}
            />
            <ShadowNumberControl
              label="Y"
              ariaLabel="Y"
              value={layer.y}
              onChange={(value, meta) => onChange({ y: value }, meta)}
            />
          </div>
        </InspectorControlField>
      </div>
      <InspectorControlField label={t("editPanel.labels.blur")}>
        <ShadowNumberControl
          label={<IconBlur />}
          ariaLabel={t("editPanel.labels.blur")}
          value={layer.blur}
          min={0}
          onChange={(value, meta) => onChange({ blur: value }, meta)}
        />
      </InspectorControlField>
      {!isTextShadow && (
        <InspectorControlField label={t("editPanel.labels.spread")}>
          <ShadowNumberControl
            label={<IconSun />}
            ariaLabel={t("editPanel.labels.spread")}
            value={layer.spread}
            onChange={(value, meta) => onChange({ spread: value }, meta)}
          />
        </InspectorControlField>
      )}
      <InspectorControlField label={t("editPanel.labels.color")}>
        <ColorInput
          label={t("editPanel.labels.color")}
          value={cssColorOrFallback(layer.color, DEFAULT_DROP_SHADOW_COLOR)}
          onChange={(value, meta) => onChange({ color: value }, meta)}
          bindTokens
        />
      </InspectorControlField>
    </EffectPopoverRow>
  );
}

const ORIGIN_OPTIONS = [
  ["0% 0%", "topLeft"],
  ["50% 0%", "topCenter"],
  ["100% 0%", "topRight"],
  ["0% 50%", "middleLeft"],
  ["50% 50%", "center"],
  ["100% 50%", "middleRight"],
  ["0% 100%", "bottomLeft"],
  ["50% 100%", "bottomCenter"],
  ["100% 100%", "bottomRight"],
] as const;

const DEGREE_EXPRESSIONS: PropertyNumberExpressions = {
  unit: "deg",
  displayUnit: "°",
  precision: 1,
};

function Transform3DPreview({ parts }: { parts: Transform3DParts }) {
  const perspective =
    parts.perspective > 0 ? `perspective(${parts.perspective}px) ` : "";
  return (
    <div className="relative flex h-36 items-center justify-center overflow-hidden rounded-lg bg-fill-neutral">
      <div
        className="size-14 rounded-lg border border-line bg-surface-raised"
        style={{
          transform: `${perspective}rotateX(${parts.rotateX}deg) rotateY(${parts.rotateY}deg) rotateZ(${parts.rotateZ}deg)`,
        }}
      />
      <span className="absolute size-1.5 rounded-full bg-fill-brand" />
    </div>
  );
}

function Transform3DEffectRow({
  parts,
  disabled,
  visible,
  onChange,
  onOriginChange,
  onToggleVisibility,
  onRemove,
}: {
  parts: Transform3DParts;
  disabled: boolean;
  visible: boolean;
  onChange: (patch: Partial<Transform3DParts>, meta: StyleChangeMeta) => void;
  onOriginChange: (origin: string) => void;
  onToggleVisibility: () => void;
  onRemove: () => void;
}) {
  const t = useT();
  const title = t("editPanel.labels.transform3d");
  const axes = [
    ["rotateX", "X", t("editPanel.labels.rotation")],
    ["rotateY", "Y", ""],
    ["rotateZ", "Z", ""],
  ] as const;
  return (
    <EffectPopoverRow
      title={title}
      icon={<CubeIcon />}
      visible={visible}
      onToggleVisibility={onToggleVisibility}
      onRemove={onRemove}
      headerActions={
        <Menu>
          <MenuTrigger
            render={
              <IconButton
                type="button"
                variant="ghost"
                color="gray"
                aria-label={t("editPanel.labels.transformOrigin")}
                disabled={disabled}
              />
            }
          >
            <IconCrosshair />
          </MenuTrigger>
          <MenuPopup size="sm" align="end">
            {ORIGIN_OPTIONS.map(([origin, key]) => (
              <MenuItem key={origin} onClick={() => onOriginChange(origin)}>
                {t(`editPanel.scale.${key}`)}
              </MenuItem>
            ))}
          </MenuPopup>
        </Menu>
      }
    >
      {disabled ? (
        <Text as="p" color="gray">
          {t("editPanel.labels.customTransform")}
        </Text>
      ) : null}
      <Transform3DPreview parts={parts} />
      {axes.map(([key, axis, label]) => (
        <InspectorControlField key={key} label={label}>
          <EffectNumber
            label={`${t("editPanel.labels.rotation")} ${axis}`}
            prefix={axis}
            value={parts[key]}
            expressions={DEGREE_EXPRESSIONS}
            onChange={(value, meta) => onChange({ [key]: value }, meta)}
          />
        </InspectorControlField>
      ))}
      <InspectorControlField label={t("editPanel.labels.depth")}>
        <EffectNumber
          label={t("editPanel.labels.depth")}
          prefix={<TransformIcon />}
          value={parts.perspective}
          min={0}
          expressions={{ unit: "px", precision: 0 }}
          onChange={(value, meta) =>
            onChange({ perspective: Math.max(0, value) }, meta)
          }
        />
      </InspectorControlField>
    </EffectPopoverRow>
  );
}

export function EffectsProperties({
  element,
  onStyleChange,
  onStylesChange,
  shaderContext,
}: {
  element: ElementInfo;
  onStyleChange: StyleChangeHandler;
  onStylesChange?: StylesChangeHandler;
  shaderContext?: ShaderEditorContext;
}) {
  const t = useT();
  const [shaderPickerOpen, setShaderPickerOpen] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const openShaderPickerAfterMenuCloseRef = useRef(false);
  const renderShaderColorPicker: RenderNestedColorPicker = (request) => (
    <DesignColorPicker
      open
      anchorElement={request.anchor}
      onOpenChange={(open) => {
        if (!open) request.onClose();
      }}
      value={request.css}
      paintType={
        request.supportedPaintTypes ? inferPaintType(request.css, 100) : "solid"
      }
      supportedPaintTypes={request.supportedPaintTypes ?? ["solid"]}
      maxGradientStops={request.maxGradientStops}
      showReverseStops={request.showReverseStops}
      onChange={request.onChange}
      onChangeComplete={request.onCommit}
      side="left"
      restoreOnEscape
      opaqueSrgb={request.opaqueSrgb}
      disabled={request.disabled}
    />
  );
  const styles = element.computedStyles;
  const backdropFilterValue =
    styles.backdropFilter || styles.webkitBackdropFilter;
  const effectsAreMixed = effectsSelectionIsMixed({
    boxShadow: styles.boxShadow,
    filter: styles.filter,
    backdropFilter: styles.backdropFilter,
    webkitBackdropFilter: styles.webkitBackdropFilter,
  });
  const blurValue = readBlurFilter(styles.filter);
  const filterHasBlur = !effectsAreMixed && hasBlurFilter(styles.filter);
  const backdropFilterHasBlur =
    !effectsAreMixed && hasBlurFilter(backdropFilterValue);
  const backdropBlurValue = readBlurFilter(backdropFilterValue);
  const [hiddenEffectStash, setHiddenEffectStash] = useState<
    Record<string, string>
  >({});
  const effectStashKey = elementStableKey(element);
  const layerBlurStashKey = `${effectStashKey}:filter:blur`;
  const backdropBlurStashKey = `${effectStashKey}:backdrop-filter:blur`;
  const shadowTargetsText = isTextElement(element);
  const shadowLayers = effectsAreMixed
    ? []
    : parseShadowLayers(
        shadowTargetsText ? styles.textShadow : styles.boxShadow,
      );
  const setShadowLayers = (layers: ShadowLayer[], meta?: StyleChangeMeta) => {
    setHiddenEffectStash((stash) =>
      remapIndexedShadowStash(stash, effectStashKey, layers),
    );
    if (shadowTargetsText) {
      const textShadow = serializeTextShadowLayers(layers);
      if (onStylesChange) onStylesChange({ textShadow }, meta);
      else onStyleChange("textShadow", textShadow, meta);
      return;
    }
    const boxShadow = serializeShadowLayers(layers);
    if (onStylesChange) onStylesChange({ boxShadow }, meta);
    else onStyleChange("boxShadow", boxShadow, meta);
  };
  const addDropShadow = () =>
    setShadowLayers([
      ...shadowLayers,
      defaultDropShadowLayer(shadowLayers.length),
    ]);
  const addLayerBlur = () =>
    onStyleChange("filter", setBlurFilterValue(styles.filter, 4));
  const addBackgroundBlur = () =>
    onStyleChange("backdropFilter", setBlurFilterValue(backdropFilterValue, 8));
  const reorderShadowLayers = (from: number, to: number) => {
    const next = [...shadowLayers];
    const [moved] = next.splice(from, 1);
    if (!moved) return;
    next.splice(to, 0, moved);
    setShadowLayers(next);
  };
  const shadowDrag = useRowDragReorder(
    shadowLayers.length,
    reorderShadowLayers,
  );
  const transformMixed = isMixedValue(styles.transform);
  const transformValue = transformMixed
    ? undefined
    : (authoredStyleValue(element, "transform") ?? styles.transform);
  const transformReading = readTransform3D(transformValue);
  const transform3DStashKey = `${effectStashKey}:transform3d`;
  const transform3DStashed = new Map(Object.entries(hiddenEffectStash)).get(
    transform3DStashKey,
  );
  const [addedTransform3DKey, setAddedTransform3DKey] = useState<string | null>(
    null,
  );
  const transform3DAdded =
    (!transformMixed &&
      (transformReading.kind === "parts"
        ? transformReading.active
        : transformReading.has3d)) ||
    addedTransform3DKey === effectStashKey ||
    transform3DStashed !== undefined;
  const transform3DParts =
    transformReading.kind === "parts"
      ? transformReading.parts
      : ZERO_TRANSFORM_3D;
  const setTransform3D = (
    patch: Partial<Transform3DParts>,
    meta?: StyleChangeMeta,
  ) => {
    const next = writeTransform3D(transformValue, {
      ...transform3DParts,
      ...patch,
    });
    if (next !== null) onStyleChange("transform", next, meta);
  };
  const addTransform3D = () => setAddedTransform3DKey(effectStashKey);
  const toggleTransform3DVisibility = () => {
    const stashed = transform3DStashed;
    if (stashed === undefined) {
      setHiddenEffectStash((prev) => ({
        ...prev,
        [transform3DStashKey]: JSON.stringify(transform3DParts),
      }));
      const next = removeTransform3D(transformValue);
      if (next !== null) onStyleChange("transform", next);
      return;
    }
    setHiddenEffectStash((prev) => {
      const next = { ...prev };
      delete next[transform3DStashKey];
      return next;
    });
    const restored = JSON.parse(stashed) as Transform3DParts;
    const next = writeTransform3D(transformValue, {
      ...restored,
      rotateZ: transform3DParts.rotateZ,
    });
    if (next !== null) onStyleChange("transform", next);
  };
  const removeTransform3DEffect = () => {
    setAddedTransform3DKey(null);
    setHiddenEffectStash((prev) => {
      const next = { ...prev };
      delete next[transform3DStashKey];
      return next;
    });
    const next = removeTransform3D(transformValue);
    if (next !== null) onStyleChange("transform", next);
  };
  const hasShaderEffect = useHasSavedGlslEffect(shaderContext);
  const hasNativeEffect = hasSelectedNativeEffects(
    shaderContext?.content,
    shaderContext?.nodeId,
    shaderContext?.selector,
  );
  const hasEffectsContent =
    effectsAreMixed ||
    shadowLayers.length > 0 ||
    filterHasBlur ||
    backdropFilterHasBlur ||
    transform3DAdded ||
    hasShaderEffect ||
    hasNativeEffect ||
    shaderPickerOpen;

  return (
    <PanelSection
      title={t("editPanel.sections.effects")}
      actions={
        <>
          <Menu
            open={addMenuOpen}
            onOpenChange={(open) => {
              if (open) openShaderPickerAfterMenuCloseRef.current = false;
              setAddMenuOpen(open);
            }}
          >
            <Tooltip>
              <TooltipTrigger
                render={
                  <MenuTrigger
                    render={
                      <IconButton
                        type="button"
                        variant="ghost"
                        color="gray"
                        aria-label={t("editPanel.labels.addEffect")}
                      />
                    }
                  />
                }
              >
                <IconPlus />
              </TooltipTrigger>
              <TooltipPopup>{t("editPanel.labels.addEffect")}</TooltipPopup>
            </Tooltip>
            <MenuPopup
              size="sm"
              align="end"
              finalFocus={() => {
                if (!openShaderPickerAfterMenuCloseRef.current) return true;
                openShaderPickerAfterMenuCloseRef.current = false;
                setShaderPickerOpen(true);
                return false;
              }}
            >
              <MenuItem onClick={addDropShadow}>
                {t("editPanel.labels.dropShadow")}
              </MenuItem>
              <MenuItem onClick={addLayerBlur}>
                {t("editPanel.labels.layerBlur")}
              </MenuItem>
              <MenuItem onClick={addBackgroundBlur}>
                {"Background blur" /* i18n-ignore design effect type */}
              </MenuItem>
              <MenuItem
                disabled={
                  transformMixed ||
                  transformReading.kind === "custom" ||
                  transform3DAdded
                }
                onClick={addTransform3D}
              >
                {t("editPanel.labels.transform3d")}
              </MenuItem>
              {shaderContext?.nodeId ? (
                <MenuItem
                  onClick={() => {
                    openShaderPickerAfterMenuCloseRef.current = true;
                  }}
                >
                  {t("editPanel.labels.shaderEffectType")}…
                </MenuItem>
              ) : null}
            </MenuPopup>
          </Menu>
        </>
      }
    >
      {hasEffectsContent ? (
        <>
          {effectsAreMixed ? (
            <Text as="p" color="gray">
              {
                "Click + to replace mixed content" /* i18n-ignore mixed-content helper text */
              }
            </Text>
          ) : (
            <>
              {shadowLayers.length ? (
                <div className="flex flex-col gap-1.5">
                  {shadowLayers.map((layer, index) => (
                    <ShadowEffectRow
                      key={layer.id}
                      layer={layer}
                      index={index}
                      isTextShadow={shadowTargetsText}
                      dragHandleLabel={t("editPanel.labels.reorderLayer")}
                      dropIndicator={
                        shadowDrag.dragIndex != null &&
                        shadowDrag.overIndex === index
                          ? shadowDrag.overIndex > shadowDrag.dragIndex
                            ? "after"
                            : "before"
                          : null
                      }
                      rowProps={shadowDrag.getRowProps(index)}
                      handleProps={shadowDrag.getHandleProps(index)}
                      onChange={(patch, meta) => {
                        const next = shadowLayers.map((candidate) =>
                          candidate.id === layer.id
                            ? { ...candidate, ...patch }
                            : candidate,
                        );
                        setShadowLayers(next, meta);
                      }}
                      onToggleVisibility={() => {
                        const visible = colorHasVisibleAlpha(layer.color);
                        const shadowStashKey = `${effectStashKey}:shadow:${layer.id}`;
                        if (visible) {
                          setHiddenEffectStash((prev) => ({
                            ...prev,
                            [shadowStashKey]: layer.color,
                          }));
                          const next = shadowLayers.map((candidate) =>
                            candidate.id === layer.id
                              ? {
                                  ...candidate,
                                  color: shadowColorWithOpacity(
                                    candidate.color,
                                    0,
                                  ),
                                }
                              : candidate,
                          );
                          setShadowLayers(next);
                          return;
                        }

                        const restored =
                          hiddenEffectStash[shadowStashKey] ??
                          shadowColorWithOpacity(layer.color, 25);
                        setHiddenEffectStash((prev) => {
                          const next = { ...prev };
                          delete next[shadowStashKey];
                          return next;
                        });
                        const next = shadowLayers.map((candidate) =>
                          candidate.id === layer.id
                            ? { ...candidate, color: restored }
                            : candidate,
                        );
                        setShadowLayers(next);
                      }}
                      onRemove={() =>
                        setShadowLayers(
                          shadowLayers.filter(
                            (candidate) => candidate.id !== layer.id,
                          ),
                        )
                      }
                      element={element}
                    />
                  ))}
                </div>
              ) : null}
              {filterHasBlur ? (
                <EffectPopoverRow
                  title={t("editPanel.labels.layerBlur")}
                  icon={<IconBlur />}
                  visible={blurValue > 0}
                  onToggleVisibility={() => {
                    if (blurValue > 0) {
                      setHiddenEffectStash((prev) => ({
                        ...prev,
                        [layerBlurStashKey]: String(blurValue),
                      }));
                      onStyleChange(
                        "filter",
                        setBlurFilterValue(styles.filter, 0),
                      );
                      return;
                    }
                    const restored = Number(
                      hiddenEffectStash[layerBlurStashKey],
                    );
                    const nextBlur =
                      Number.isFinite(restored) && restored > 0 ? restored : 4;
                    setHiddenEffectStash((prev) => {
                      const next = { ...prev };
                      delete next[layerBlurStashKey];
                      return next;
                    });
                    onStyleChange(
                      "filter",
                      setBlurFilterValue(styles.filter, nextBlur),
                    );
                  }}
                  onRemove={() =>
                    onStyleChange(
                      "filter",
                      removeBlurFilterValue(styles.filter),
                    )
                  }
                >
                  <BlurControl
                    label={t("editPanel.labels.blur")}
                    value={blurValue}
                    onChange={(value, meta) =>
                      onStyleChange(
                        "filter",
                        setBlurFilterValue(styles.filter, value),
                        meta,
                      )
                    }
                  />
                </EffectPopoverRow>
              ) : null}
              {backdropFilterHasBlur ? (
                <EffectPopoverRow
                  title={"Background blur" /* i18n-ignore design effect type */}
                  icon={<IconBackground />}
                  visible={backdropBlurValue > 0}
                  onToggleVisibility={() => {
                    if (backdropBlurValue > 0) {
                      setHiddenEffectStash((prev) => ({
                        ...prev,
                        [backdropBlurStashKey]: String(backdropBlurValue),
                      }));
                      onStyleChange(
                        "backdropFilter",
                        setBlurFilterValue(backdropFilterValue, 0),
                      );
                      return;
                    }
                    const restored = Number(
                      hiddenEffectStash[backdropBlurStashKey],
                    );
                    const nextBlur =
                      Number.isFinite(restored) && restored > 0 ? restored : 8;
                    setHiddenEffectStash((prev) => {
                      const next = { ...prev };
                      delete next[backdropBlurStashKey];
                      return next;
                    });
                    onStyleChange(
                      "backdropFilter",
                      setBlurFilterValue(backdropFilterValue, nextBlur),
                    );
                  }}
                  onRemove={() =>
                    onStyleChange(
                      "backdropFilter",
                      removeBlurFilterValue(backdropFilterValue),
                    )
                  }
                >
                  <BlurControl
                    label={t("editPanel.labels.blur")}
                    value={backdropBlurValue}
                    onChange={(value, meta) =>
                      onStyleChange(
                        "backdropFilter",
                        setBlurFilterValue(backdropFilterValue, value),
                        meta,
                      )
                    }
                  />
                </EffectPopoverRow>
              ) : null}
              {transform3DAdded ? (
                <Transform3DEffectRow
                  parts={transform3DParts}
                  disabled={transformReading.kind === "custom"}
                  visible={transform3DStashed === undefined}
                  onChange={setTransform3D}
                  onOriginChange={(origin) =>
                    onStyleChange("transformOrigin", origin)
                  }
                  onToggleVisibility={toggleTransform3DVisibility}
                  onRemove={removeTransform3DEffect}
                />
              ) : null}
            </>
          )}
          {shaderContext?.nodeId ? (
            <>
              <SavedGlslEffectRow context={shaderContext} />
              <NativeShaderEffectSection
                context={shaderContext}
                pickerOpen={shaderPickerOpen}
                onPickerOpenChange={setShaderPickerOpen}
                renderColorPicker={renderShaderColorPicker}
              />
            </>
          ) : null}
        </>
      ) : null}
    </PanelSection>
  );
}
