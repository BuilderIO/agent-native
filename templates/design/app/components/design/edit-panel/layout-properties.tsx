import { useT } from "@agent-native/core/client/i18n";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { Input, InputSlot } from "@agent-native/toolkit/ui/base-ui/input";
import {
  InspectorField,
  InspectorGrid,
} from "@agent-native/toolkit/ui/base-ui/inspector";
import {
  Popover,
  PopoverPopup,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { sizingStylePatch } from "@shared/layout-model";
import {
  IconLayoutGrid,
  IconLink,
  IconLinkOff,
  IconMinus,
  IconPlus,
} from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import {
  AutoLayoutMatrix,
  MarginProperties,
  SizingField,
  type AutoLayoutFlow,
  type AutoLayoutGridTrackSizing,
  type AutoLayoutGridValue,
  type AutoLayoutMargin,
  type AutoLayoutMarginTextValues,
  type AutoLayoutMatrixLabels,
  type AutoLayoutMatrixValue,
  type AutoLayoutSidesMixed,
  type AutoLayoutSizingAxis,
  type ScrubInputChangeMeta,
} from "../inspector";
import { DEFAULT_AUTO_COLUMN_MIN_WIDTH } from "../inspector/AutoLayoutMatrix";
import { IconLayoutSettings } from "../inspector/design-icons";
import type { TokenFieldBinding } from "../inspector/TokenScrubInput";
import type { ElementInfo } from "../types";
import {
  autoLayoutAlignmentFromStyles,
  autoLayoutAlignmentStyles,
  autoLayoutDirectionStyles,
  flowIsReversed,
  availableSizingForElement,
  commitElementSizeToken,
  commitFixedElementSizes,
  commitElementMinMax,
  commitElementSizing,
  inferElementSizing,
  measuredElementSize,
  isContainerElement,
  marginApplies,
  isParentFlex,
  isParentGrid,
  readElementMinMax,
  resolvedPxSize,
} from "./element-classification";
import {
  deriveLockedAspectSize,
  elementStableKey,
  useAspectRatioLock,
} from "./element-identity";
import { FieldTrailer, ScrubStyleInput } from "./field-primitives";
import { joinCssLayers, splitCssLayers } from "./fill-gradient-helpers";
import { SectionIconButton } from "./inspector-controls";
import { authoredStyleValue } from "./interaction-state-helpers";
import { lineGeometryForElement, lineLengthSizes } from "./line-geometry";
import {
  PanelSection,
  PropInput,
  PropSelect,
  SubsectionLabel,
} from "./panel-primitives";
import { compactCssValue } from "./position-helpers";
import { isMixedValue } from "./selection-helpers";
import type {
  BreakpointOverrideFieldContext,
  ApplyLayoutFlowHandler,
  StyleChangeHandler,
  StylesChangeHandler,
} from "./style-change-types";
import {
  ALIGN_SELF_OPTIONS,
  optionValue,
  parseNumericValue,
} from "./style-options";

function elementSizeTokenBinding(
  element: ElementInfo,
  axis: AutoLayoutSizingAxis,
  commitPx: (px: number) => void,
  onStyleChange: StyleChangeHandler,
  onStylesChange?: StylesChangeHandler,
  lockedPairPx?: (px: number) => number | undefined,
): Omit<TokenFieldBinding, "extraGroups"> {
  const property = axis === "horizontal" ? "width" : "height";
  return {
    accepts: axis === "horizontal" ? ["container", "spacing"] : ["spacing"],
    authored: authoredStyleValue(element, property),
    onBind: (cssVar, resolved) => {
      const tokenPx = resolvedPxSize(resolved);
      const px = tokenPx ?? measuredElementSize(element, axis);
      if (px === null) return;
      commitElementSizeToken(
        element,
        axis,
        `var(${cssVar})`,
        px,
        onStyleChange,
        onStylesChange,
        tokenPx === null ? undefined : lockedPairPx?.(tokenPx),
      );
    },
    onDetach: (resolved) => {
      const resolvedPx = resolved ? resolvedPxSize(resolved) : null;
      const measured = measuredElementSize(element, axis);
      if (resolved && resolvedPx === null && measured !== null) {
        commitElementSizeToken(
          element,
          axis,
          resolved,
          measured,
          onStyleChange,
          onStylesChange,
        );
        return;
      }
      const px = resolvedPx ?? measured;
      if (px !== null) commitPx(px);
    },
  };
}

const FLOW_SETTINGS_STYLES = [
  "justifyContent",
  "alignItems",
  "alignContent",
  "justifyItems",
  "gridAutoFlow",
  "gridTemplateColumns",
  "gridTemplateRows",
] as const;

export function justifyContentForGapMode(
  gapMode: "auto" | "fixed",
  lastPackedJustify: string,
): string {
  return gapMode === "auto" ? "space-between" : lastPackedJustify;
}

export function autoLayoutStylesForFlow(
  flow: AutoLayoutFlow,
  currentStyles: Record<string, string> = {},
  isExistingGrid = false,
): Record<string, string> {
  if (flow === "freeform" || flow === "block") return { display: "block" };
  if (flow === "grid") {
    if (isExistingGrid) return {};
    const authoredColumns = currentStyles.gridTemplateColumns;
    const authoredRows = currentStyles.gridTemplateRows;
    return {
      display: "grid",
      gridTemplateColumns:
        authoredColumns && authoredColumns !== "none"
          ? authoredColumns
          : "repeat(2, minmax(0, 1fr))",
      gridTemplateRows:
        authoredRows && authoredRows !== "none"
          ? authoredRows
          : "repeat(1, max-content)",
      gridAutoFlow: "row",
    };
  }
  return {
    display: "flex",
    flexDirection: String(currentStyles.flexDirection).includes("column")
      ? "column"
      : "row",
    flexWrap: currentStyles.flexWrap === "wrap" ? "wrap" : "nowrap",
  };
}

function splitGridTracks(template: string): string[] {
  const tracks: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < template.length; index += 1) {
    const character = template[index];
    if (character === "(") depth += 1;
    if (character === ")") depth = Math.max(0, depth - 1);
    if (/\s/.test(character) && depth === 0) {
      const track = template.slice(start, index).trim();
      if (track) tracks.push(track);
      start = index + 1;
    }
  }
  const last = template.slice(start).trim();
  if (last) tracks.push(last);
  return tracks;
}

const AUTO_REPEAT_TEMPLATE =
  /^repeat\(\s*(auto-fit|auto-fill)\s*,\s*minmax\(\s*(\d+(?:\.\d+)?)px\s*,\s*1fr\s*\)\s*\)$/i;

export function parseGridTemplate(template: string): {
  count: number;
  sizing: AutoLayoutGridTrackSizing;
  fixedSize?: number;
} {
  const normalized = template.trim();
  const autoRepeat = normalized.match(AUTO_REPEAT_TEMPLATE);
  if (autoRepeat) {
    return { count: 1, sizing: "auto", fixedSize: Number(autoRepeat[2]) };
  }
  const repeat = normalized.match(/^repeat\(\s*(\d+)\s*,\s*(.+)\)$/i);
  const count = repeat
    ? Math.max(1, Number.parseInt(repeat[1], 10))
    : Math.max(1, splitGridTracks(normalized).length);
  const tracks = repeat ? [repeat[2].trim()] : splitGridTracks(normalized);
  const first = tracks[0] || "";
  const uniform = tracks.every((track) => track === first);
  if (!uniform) return { count, sizing: "custom" };
  if (/^(?:minmax\(\s*0(?:px)?\s*,\s*)?1fr\)?$/i.test(first)) {
    return { count, sizing: "fill" };
  }
  if (/^(?:max-content|min-content|auto)$/i.test(first)) {
    return { count, sizing: "hug" };
  }
  const fixed = first.match(/^(-?\d+(?:\.\d+)?)px$/i);
  if (fixed) {
    return { count, sizing: "fixed", fixedSize: Number(fixed[1]) };
  }
  return { count, sizing: "custom" };
}

function finiteOr(value: number | undefined, fallback: number): number {
  return Math.max(
    0,
    value !== undefined && Number.isFinite(value) ? value : fallback,
  );
}

export function gridTemplateForTracks(
  count: number,
  sizing: AutoLayoutGridTrackSizing,
  fixedSize: number | undefined,
  authoredTemplate: string | undefined,
): string {
  const safeCount = Number.isFinite(count) ? Math.max(1, Math.round(count)) : 1;
  if (sizing === "custom" && authoredTemplate) return authoredTemplate;
  if (sizing === "auto") {
    const keyword =
      authoredTemplate
        ?.trim()
        .match(AUTO_REPEAT_TEMPLATE)?.[1]
        ?.toLowerCase() ?? "auto-fit";
    const min = finiteOr(fixedSize, DEFAULT_AUTO_COLUMN_MIN_WIDTH);
    return `repeat(${keyword}, minmax(${min}px, 1fr))`;
  }
  if (sizing === "hug") return `repeat(${safeCount}, max-content)`;
  if (sizing === "fixed") {
    return `repeat(${safeCount}, ${finiteOr(fixedSize, 100)}px)`;
  }
  return `repeat(${safeCount}, minmax(0, 1fr))`;
}

export function gridTemplatePatchForChange(
  previous: AutoLayoutGridValue | undefined,
  next: AutoLayoutGridValue,
): Partial<Record<"gridTemplateColumns" | "gridTemplateRows", string>> {
  const patch: Partial<
    Record<"gridTemplateColumns" | "gridTemplateRows", string>
  > = {};
  const changed = (axis: "column" | "row") =>
    !previous ||
    previous[axis === "column" ? "columns" : "rows"] !==
      next[axis === "column" ? "columns" : "rows"] ||
    previous[`${axis}Sizing`] !== next[`${axis}Sizing`] ||
    previous[`${axis}Size`] !== next[`${axis}Size`];
  const skipAxis = (axis: "column" | "row") => {
    if (previous?.[axis === "column" ? "columnsMixed" : "rowsMixed"]) {
      return true;
    }
    const countKey = axis === "column" ? "columns" : "rows";
    return (
      previous?.[`${axis}Sizing`] === "custom" &&
      next[`${axis}Sizing`] === "custom" &&
      previous?.[countKey] !== next[countKey]
    );
  };
  if (changed("column") && !skipAxis("column")) {
    const columnSizing =
      next.columnSizing === "auto" &&
      previous?.columnSizing === "auto" &&
      previous.columns !== next.columns
        ? "fill"
        : next.columnSizing;
    patch.gridTemplateColumns = gridTemplateForTracks(
      next.columns,
      columnSizing,
      next.columnSize,
      (columnSizing === "custom" && previous?.columns === next.columns) ||
        columnSizing === "auto"
        ? next.columnTemplate
        : undefined,
    );
  }
  if (changed("row") && !skipAxis("row")) {
    patch.gridTemplateRows = gridTemplateForTracks(
      next.rows,
      next.rowSizing,
      next.rowSize,
      next.rowSizing === "custom" && previous?.rows === next.rows
        ? next.rowTemplate
        : undefined,
    );
  }
  return patch;
}

function elementIsGrid(element: ElementInfo): boolean {
  const display = (element.computedStyles.display || "").toLowerCase();
  return (
    element.isGridContainer === true ||
    display === "grid" ||
    display === "inline-grid"
  );
}

function gridAxisValue(
  element: ElementInfo,
  property: "gridTemplateColumns" | "gridTemplateRows",
): ReturnType<typeof parseGridTemplate> & {
  template: string;
  unknown?: boolean;
  mixed?: boolean;
} {
  const authored = element.inlineStyles?.[property] || "";
  const computed = element.computedStyles[property] || "";
  if (isMixedValue(authored)) {
    const count =
      !isMixedValue(computed) && computed
        ? parseGridTemplate(computed).count
        : 1;
    return {
      count,
      sizing: "custom",
      template: "",
      unknown: true,
      mixed: true,
    };
  }
  if (authored) {
    const parsed = parseGridTemplate(authored);
    if (parsed.sizing === "auto" && computed && !isMixedValue(computed)) {
      const visibleTracks = splitGridTracks(computed.trim()).filter(
        (track) => !/^0(?:px)?$/.test(track),
      );
      if (visibleTracks.length > 0) parsed.count = visibleTracks.length;
    }
    return { ...parsed, template: authored };
  }
  if (isMixedValue(computed)) {
    return {
      count: 1,
      sizing: "custom",
      template: "",
      unknown: true,
      mixed: true,
    };
  }
  const count = computed ? parseGridTemplate(computed).count : 1;
  if (elementIsGrid(element)) {
    return { count, sizing: "custom", template: "", unknown: true };
  }
  return { count, sizing: "fill", template: "" };
}

export function gridValueForElement(element: ElementInfo): AutoLayoutGridValue {
  const columns = gridAxisValue(element, "gridTemplateColumns");
  const rows = gridAxisValue(element, "gridTemplateRows");
  return {
    columns: columns.count,
    rows: rows.count,
    columnSizing: columns.sizing,
    rowSizing: rows.sizing,
    columnSize: columns.fixedSize,
    rowSize: rows.fixedSize,
    columnSizingUnknown: columns.unknown,
    rowSizingUnknown: rows.unknown,
    columnTemplate: columns.template,
    rowTemplate: rows.template,
    columnGap: parseNumericValue(element.computedStyles.columnGap || "0"),
    rowGap: parseNumericValue(element.computedStyles.rowGap || "0"),
    columnsMixed: columns.mixed,
    rowsMixed: rows.mixed,
    columnGapMixed: isMixedValue(element.computedStyles.columnGap),
    rowGapMixed: isMixedValue(element.computedStyles.rowGap),
  };
}

function marginValuesForStyles(
  styles: Record<string, string>,
  inlineStyles?: Record<string, string>,
) {
  const marginValue = (property: string) => {
    const authored = inlineStyles?.[property];
    return (
      (isMixedValue(authored) || authored?.trim().toLowerCase() === "auto"
        ? authored
        : styles[property]) || "0"
    );
  };
  const raw = {
    top: marginValue("marginTop"),
    right: marginValue("marginRight"),
    bottom: marginValue("marginBottom"),
    left: marginValue("marginLeft"),
  };
  const value: AutoLayoutMargin = {
    top: parseNumericValue(raw.top),
    right: parseNumericValue(raw.right),
    bottom: parseNumericValue(raw.bottom),
    left: parseNumericValue(raw.left),
  };
  const mixed: AutoLayoutSidesMixed = {
    top: isMixedValue(raw.top),
    right: isMixedValue(raw.right),
    bottom: isMixedValue(raw.bottom),
    left: isMixedValue(raw.left),
  };
  const textValues: AutoLayoutMarginTextValues = {
    top: !mixed.top && raw.top.trim() === "auto" ? "auto" : undefined,
    right: !mixed.right && raw.right.trim() === "auto" ? "auto" : undefined,
    bottom: !mixed.bottom && raw.bottom.trim() === "auto" ? "auto" : undefined,
    left: !mixed.left && raw.left.trim() === "auto" ? "auto" : undefined,
  };
  return { value, mixed, textValues };
}

function spacingStylesForSides(
  kind: "margin" | "padding",
  spacing: AutoLayoutMargin,
  sides: Array<keyof AutoLayoutMargin>,
): Record<string, string> {
  const styles: Record<string, string> = {};
  for (const side of sides) {
    const property = `${kind}${side[0].toUpperCase()}${side.slice(1)}`;
    styles[property] = `${spacing[side]}px`;
  }
  return styles;
}

function marginInspectorLabels(
  t: ReturnType<typeof useT>,
): Partial<AutoLayoutMatrixLabels> {
  return {
    margin: t("editPanel.labels.margin"),
    linkMargin: t("editPanel.labels.linkMarginSides"),
    unlinkMargin: t("editPanel.labels.unlinkMarginSides"),
    marginTop: t("editPanel.labels.marginTop"),
    marginRight: t("editPanel.labels.marginRight"),
    marginBottom: t("editPanel.labels.marginBottom"),
    marginLeft: t("editPanel.labels.marginLeft"),
  };
}

export function gridChangePatch(
  element: ElementInfo,
  previous: AutoLayoutGridValue | undefined,
  next: AutoLayoutGridValue,
): Record<string, string> {
  const isGrid = elementIsGrid(element);
  return {
    ...(isGrid ? {} : { display: "grid" }),
    ...gridTemplatePatchForChange(previous, next),
    ...(isGrid
      ? {}
      : {
          gridAutoFlow: "row",
          columnGap: `${next.columnGap}px`,
          rowGap: `${next.rowGap}px`,
        }),
  };
}

function FlexContainerControls({
  element,
  onStyleChange,
  onStylesChange,
  onDisableAutoLayout,
  onApplyLayoutFlow,
}: {
  element: ElementInfo;
  onStyleChange: StyleChangeHandler;
  onStylesChange?: StylesChangeHandler;
  onDisableAutoLayout?: (nodeId: string) => void;
  onApplyLayoutFlow?: ApplyLayoutFlowHandler;
}) {
  const t = useT();
  const styles = element.computedStyles;
  const marginLabels = marginInspectorLabels(t);
  const marginProperties = marginValuesForStyles(styles, element.inlineStyles);
  const display = (styles.display || "").toLowerCase();
  const isGrid = element.isGridContainer || display.includes("grid");
  const isFlex = element.isFlexContainer || display.includes("flex");
  const childLayouts = element.childLayouts;
  const displayMode: AutoLayoutMatrixValue["display"] = isGrid
    ? "grid"
    : isFlex
      ? "flex"
      : !childLayouts ||
          (!childLayouts.looseText &&
            childLayouts.children.every(
              (child) => child.position === "absolute",
            ))
        ? "freeform"
        : "block";
  const flowMixed =
    !isGrid &&
    [styles.display, styles.flexDirection, styles.flexWrap].some(isMixedValue);
  const flexDirection: AutoLayoutMatrixValue["direction"] =
    styles.flexDirection?.includes("column") ? "vertical" : "horizontal";
  const lastPackedJustifyRef = useRef(
    styles.justifyContent && styles.justifyContent !== "space-between"
      ? styles.justifyContent
      : "flex-start",
  );
  useEffect(() => {
    if (styles.justifyContent && styles.justifyContent !== "space-between") {
      lastPackedJustifyRef.current = styles.justifyContent;
    }
  }, [styles.justifyContent]);
  const mainGapAxis =
    flexDirection === "horizontal" ? "horizontal" : "vertical";
  const mainGapProperty = isMixedValue(styles.flexDirection)
    ? "gap"
    : mainGapAxis === "horizontal"
      ? "columnGap"
      : "rowGap";
  const mainGap = styles[mainGapProperty] || styles.gap || "0";
  const crossGapProperty =
    flexDirection === "horizontal" ? "rowGap" : "columnGap";
  const ensureFlex = () => {
    if (!isFlex) onStyleChange("display", "flex");
  };

  const handleDisplayChange = (nextDisplay: "flex" | "grid" | "block") => {
    if (nextDisplay === "grid") {
      onStyleChange("display", "grid");
      return;
    }
    if (nextDisplay === "flex") {
      ensureFlex();
      return;
    }
    onStyleChange("display", "block");
  };

  const padding = {
    top: parseNumericValue(styles.paddingTop || "0"),
    right: parseNumericValue(styles.paddingRight || "0"),
    bottom: parseNumericValue(styles.paddingBottom || "0"),
    left: parseNumericValue(styles.paddingLeft || "0"),
  };
  const paddingMixed = {
    top: isMixedValue(styles.paddingTop),
    right: isMixedValue(styles.paddingRight),
    bottom: isMixedValue(styles.paddingBottom),
    left: isMixedValue(styles.paddingLeft),
  };
  const paddingAxesSymmetric =
    !Object.values(paddingMixed).some(Boolean) &&
    padding.top === padding.bottom &&
    padding.left === padding.right;
  const [paddingLinked, setPaddingLinked] = useState(paddingAxesSymmetric);

  const autoLayoutValue: AutoLayoutMatrixValue = {
    direction: flexDirection,
    wrap: styles.flexWrap === "wrap" ? "wrap" : "nowrap",
    alignment: autoLayoutAlignmentFromStyles(
      isGrid ? { ...styles, justifyContent: styles.justifyItems } : styles,
      isGrid ? "horizontal" : flexDirection,
      !isGrid && flowIsReversed(styles),
    ),
    alignmentMixed: [
      styles.justifyContent,
      styles.alignItems,
      styles.alignContent,
      ...(isGrid ? [styles.justifyItems] : []),
    ].some(isMixedValue),
    gap: parseNumericValue(mainGap),
    gapMixed: isMixedValue(mainGap),
    gapModeMixed: isMixedValue(styles.justifyContent),
    padding,
    paddingMixed,
    paddingLinked,
    margin: marginApplies(element) ? marginProperties.value : undefined,
    marginMixed: marginProperties.mixed,
    marginTextValues: marginProperties.textValues,
    childSizing: {
      horizontal: inferElementSizing(element, "horizontal"),
      vertical: inferElementSizing(element, "vertical"),
    },
    childMinMax: {
      horizontal: readElementMinMax(element, "horizontal"),
      vertical: readElementMinMax(element, "vertical"),
    },
    resolvedSize: {
      horizontal: measuredElementSize(element, "horizontal"),
      vertical: measuredElementSize(element, "vertical"),
    },
    mixedSize: {
      horizontal: isMixedValue(styles.width),
      vertical: isMixedValue(styles.height),
    },
    display: displayMode,
    flowMixed,
    crossGap: parseNumericValue(styles[crossGapProperty] || styles.gap || "0"),
    crossGapMixed: isMixedValue(styles[crossGapProperty]),
    settings: {
      styles: Object.fromEntries(
        FLOW_SETTINGS_STYLES.map((property) => [property, styles[property]]),
      ),
      mixed: Object.fromEntries(
        FLOW_SETTINGS_STYLES.map((property) => [
          property,
          isMixedValue(styles[property]),
        ]),
      ),
    },
    spaceBetween: styles.justifyContent === "space-between",
    mainAxisFilled: Boolean(
      !isGrid &&
      childLayouts?.children.some(
        (child) => Number.parseFloat(child.flexGrow) > 0,
      ),
    ),
    grid: isGrid ? gridValueForElement(element) : undefined,
  };

  return (
    <div className="space-y-2">
      <AutoLayoutMatrix
        value={autoLayoutValue}
        labels={marginLabels}
        onFlowChange={(flow) => {
          const nodeId = element.sourceId ?? element.pendingNodeId;
          if (flow === "freeform" && onDisableAutoLayout && nodeId) {
            onDisableAutoLayout(nodeId);
            return;
          }
          if (flow === "grid" && isGrid) return;
          if (flow === "flex" && isFlex && !isGrid) return;
          const patch = autoLayoutStylesForFlow(
            flow,
            { ...styles, ...element.inlineStyles },
            isGrid,
          );
          if (
            onApplyLayoutFlow &&
            onApplyLayoutFlow(nodeId ?? null, patch) !== "unsupported"
          ) {
            return;
          }
          if (onStylesChange) {
            onStylesChange(patch);
            return;
          }
          Object.entries(patch).forEach(([property, value]) =>
            onStyleChange(property, value),
          );
        }}
        onDisplayChange={handleDisplayChange}
        onDirectionChange={(direction) => {
          const patch = {
            ...(isFlex ? {} : { display: "flex" }),
            ...autoLayoutDirectionStyles(styles, direction),
          };
          if (onStylesChange) {
            onStylesChange(patch);
            return;
          }
          Object.entries(patch).forEach(([property, value]) =>
            onStyleChange(property, value),
          );
        }}
        onWrapChange={(wrap) => {
          ensureFlex();
          onStyleChange("flexWrap", wrap);
        }}
        onDistributeStretch={() => {
          const container = {
            justifyContent: "space-between",
            alignItems: "stretch",
          };
          const parent = {
            display: "flex",
            flexDirection: flexDirection === "vertical" ? "column" : "row",
          };
          const crossAxis =
            flexDirection === "horizontal" ? "vertical" : "horizontal";
          const childPatches = new Map<string, Record<string, string | null>>();
          for (const child of element.childLayouts?.children ?? []) {
            if (!child.nodeId || child.position === "absolute") continue;
            childPatches.set(
              child.nodeId,
              sizingStylePatch(
                { id: child.nodeId, styles: {} },
                parent,
                crossAxis,
                "fill",
                0,
              ),
            );
          }
          if (
            childPatches.size > 0 &&
            onApplyLayoutFlow?.(
              element.sourceId ?? element.pendingNodeId ?? null,
              container,
              childPatches,
            ) !== "unsupported"
          ) {
            return;
          }
          if (onStylesChange) {
            onStylesChange(container);
            return;
          }
          Object.entries(container).forEach(([property, value]) =>
            onStyleChange(property, value),
          );
        }}
        onSettingsChange={(patch) => {
          if (onStylesChange) {
            onStylesChange(patch);
            return;
          }
          Object.entries(patch).forEach(([property, value]) =>
            onStyleChange(property, value),
          );
        }}
        onGridChange={(nextGrid, meta) => {
          const patch = gridChangePatch(
            element,
            autoLayoutValue.grid,
            nextGrid,
          );
          if (onStylesChange) {
            onStylesChange(patch, meta);
            return;
          }
          Object.entries(patch).forEach(([property, value]) =>
            onStyleChange(property, value, meta),
          );
        }}
        onAlignmentChange={(alignment) => {
          const patch = autoLayoutAlignmentStyles(alignment, {
            display: displayMode === "grid" ? "grid" : "flex",
            direction: autoLayoutValue.direction,
            reversed: flowIsReversed(styles),
          });
          if (onStylesChange) {
            onStylesChange(patch);
            return;
          }
          Object.entries(patch).forEach(([property, value]) =>
            onStyleChange(property, value),
          );
        }}
        onGapChange={(gap, meta, gridGapProperty) =>
          onStyleChange(gridGapProperty ?? mainGapProperty, `${gap}px`, meta)
        }
        onPaddingChange={(nextPadding, meta, changedSides) => {
          const patch = spacingStylesForSides(
            "padding",
            nextPadding,
            changedSides,
          );
          const changeMeta =
            meta &&
            (meta.relativeDelta !== undefined || meta.relativeExpression)
              ? { ...meta, relativeDeltaProperties: Object.keys(patch) }
              : meta;
          if (onStylesChange) {
            onStylesChange(patch, changeMeta);
            return;
          }
          Object.entries(patch).forEach(([property, value]) =>
            onStyleChange(property, value, changeMeta),
          );
        }}
        onPaddingLinkedChange={(linked) => {
          setPaddingLinked(linked);
          // Linking changes the display mode without committing a style edit.
          // Asymmetric values remain intact until the user edits a linked
          // field; eagerly averaging them here would destroy the authored
          // values and create history entries from a display-only action.
        }}
        onMarginChange={(nextMargin, meta, changedSides) => {
          const patch = spacingStylesForSides(
            "margin",
            nextMargin,
            changedSides,
          );
          const changeMeta =
            meta &&
            (meta.relativeDelta !== undefined || meta.relativeExpression)
              ? { ...meta, relativeDeltaProperties: Object.keys(patch) }
              : meta;
          if (onStylesChange) {
            onStylesChange(patch, changeMeta);
            return;
          }
          Object.entries(patch).forEach(([property, value]) =>
            onStyleChange(property, value, changeMeta),
          );
        }}
        onDistribute={
          displayMode === "grid"
            ? undefined
            : (axis) => {
                if (axis === mainGapAxis) {
                  onStyleChange("justifyContent", "space-between");
                } else if (autoLayoutValue.wrap === "wrap") {
                  onStyleChange("alignContent", "space-between");
                }
              }
        }
        onGapModeChange={(gapMode, axis) => {
          if (axis !== mainGapAxis) return;
          ensureFlex();
          onStyleChange(
            "justifyContent",
            justifyContentForGapMode(gapMode, lastPackedJustifyRef.current),
          );
        }}
        showChildLayoutControls
      />
    </div>
  );
}

function FlexChildControls({
  element,
  onStyleChange,
}: {
  element: ElementInfo;
  onStyleChange: StyleChangeHandler;
}) {
  const t = useT();
  const styles = element.computedStyles;
  const alignSelfOptions = ALIGN_SELF_OPTIONS.map((option) => ({
    value: option.value,
    label: t(`editPanel.alignSelfOptions.${option.key}`),
  }));

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <SubsectionLabel>{t("editPanel.layoutContext.child")}</SubsectionLabel>
      <div className="flex flex-col gap-2">
        <PropInput
          label={t("editPanel.labels.flexGrow")}
          value={styles.flexGrow || ""}
          onChange={(v) => onStyleChange("flexGrow", v)}
          placeholder="0"
        />
        <PropInput
          label={t("editPanel.labels.flexShrink")}
          value={styles.flexShrink || ""}
          onChange={(v) => onStyleChange("flexShrink", v)}
          placeholder="1"
        />
        <PropInput
          label={t("editPanel.labels.flexBasis")}
          value={styles.flexBasis || ""}
          onChange={(v) => onStyleChange("flexBasis", v)}
          placeholder="auto"
          defaultUnit="px"
        />
        <PropInput
          label={t("editPanel.labels.order")}
          value={styles.order || ""}
          onChange={(v) => onStyleChange("order", v)}
          placeholder="0"
        />
        <PropSelect
          label={t("editPanel.labels.alignSelf")}
          value={optionValue(ALIGN_SELF_OPTIONS, styles.alignSelf, "auto")}
          onChange={(v) => onStyleChange("alignSelf", v)}
          options={alignSelfOptions}
        />
      </div>
    </div>
  );
}

function GridChildControls({
  element,
  onStyleChange,
}: {
  element: ElementInfo;
  onStyleChange: StyleChangeHandler;
}) {
  const t = useT();
  const styles = element.computedStyles;
  const alignSelfOptions = ALIGN_SELF_OPTIONS.map((option) => ({
    value: option.value,
    label: t(`editPanel.alignSelfOptions.${option.key}`),
  }));

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <SubsectionLabel>
        {t("editPanel.layoutContext.gridChild")}
      </SubsectionLabel>
      <div className="flex flex-col gap-2">
        <PropInput
          label={t("editPanel.labels.gridColumn")}
          value={styles.gridColumn || ""}
          onChange={(v) => onStyleChange("gridColumn", v)}
          placeholder="auto"
        />
        <PropInput
          label={t("editPanel.labels.gridRow")}
          value={styles.gridRow || ""}
          onChange={(v) => onStyleChange("gridRow", v)}
          placeholder="auto"
        />
        <PropSelect
          label={t("editPanel.labels.alignSelf")}
          value={optionValue(ALIGN_SELF_OPTIONS, styles.alignSelf, "auto")}
          onChange={(v) => onStyleChange("alignSelf", v)}
          options={alignSelfOptions}
        />
      </div>
    </div>
  );
}

export function LayoutAdvancedPopover({
  element,
  onStyleChange,
  flexChild,
  gridChild,
}: {
  element: ElementInfo;
  onStyleChange: StyleChangeHandler;
  flexChild: boolean;
  gridChild: boolean;
}) {
  const t = useT();
  const label = t(
    flexChild
      ? "editPanel.layoutContext.flexChild"
      : "editPanel.layoutContext.gridChild",
  );

  return (
    <Popover>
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
          <IconLayoutSettings />
        </TooltipTrigger>
        <TooltipPopup>{label}</TooltipPopup>
      </Tooltip>
      <PopoverPopup
        side="left"
        align="end"
        sideOffset={8}
        data-design-chrome-region="right-panel"
        className="w-72 space-y-3"
      >
        {flexChild ? (
          <FlexChildControls element={element} onStyleChange={onStyleChange} />
        ) : null}
        {gridChild ? (
          <GridChildControls element={element} onStyleChange={onStyleChange} />
        ) : null}
      </PopoverPopup>
    </Popover>
  );
}

export function LayoutSizeRows({
  element,
  onStyleChange,
  onStylesChange,
  onApplyLayoutFlow,
  breakpointOverrideContext,
}: {
  element: ElementInfo;
  onStyleChange: StyleChangeHandler;
  onStylesChange?: StylesChangeHandler | undefined;
  onApplyLayoutFlow?: ApplyLayoutFlowHandler | undefined;
  breakpointOverrideContext?: BreakpointOverrideFieldContext | undefined;
}) {
  const t = useT();
  const availableSizing = availableSizingForElement(element);
  const aspectLock = useAspectRatioLock(element);
  const marginLabels = marginInspectorLabels(t);
  const marginProperties = marginValuesForStyles(
    element.computedStyles,
    element.inlineStyles,
  );
  const line = lineGeometryForElement(element);
  const widthSizing = inferElementSizing(element, "horizontal");
  const heightSizing = inferElementSizing(element, "vertical");
  const resolvedWidth = measuredElementSize(element, "horizontal");
  const resolvedHeight = measuredElementSize(element, "vertical");
  const canLockAspect =
    widthSizing === "fixed" &&
    heightSizing === "fixed" &&
    resolvedWidth != null &&
    resolvedHeight != null;

  const toggleAspectLock = () => {
    if (!canLockAspect) return;
    aspectLock.setLocked(
      !aspectLock.locked,
      resolvedHeight > 0 ? resolvedWidth / resolvedHeight : undefined,
    );
  };

  const lockedPairPx =
    (changed: "width" | "height") =>
    (px: number): number | undefined =>
      aspectLock.locked && canLockAspect && aspectLock.ratio
        ? deriveLockedAspectSize(changed, px, aspectLock.ratio)
        : undefined;
  const commitWidth = (px: number, meta?: ScrubInputChangeMeta) => {
    if (aspectLock.locked && canLockAspect && aspectLock.ratio) {
      const nextHeight = deriveLockedAspectSize("width", px, aspectLock.ratio);
      commitFixedElementSizes(
        element,
        { horizontal: px, vertical: nextHeight },
        onStyleChange,
        onStylesChange,
        meta,
      );
      return;
    }
    commitFixedElementSizes(
      element,
      { horizontal: px },
      onStyleChange,
      onStylesChange,
      meta,
    );
  };
  const commitHeight = (px: number, meta?: ScrubInputChangeMeta) => {
    if (aspectLock.locked && canLockAspect && aspectLock.ratio) {
      const nextWidth = deriveLockedAspectSize("height", px, aspectLock.ratio);
      commitFixedElementSizes(
        element,
        { horizontal: nextWidth, vertical: px },
        onStyleChange,
        onStylesChange,
        meta,
      );
      return;
    }
    commitFixedElementSizes(
      element,
      { vertical: px },
      onStyleChange,
      onStylesChange,
      meta,
    );
  };

  return (
    <>
      {line ? (
        <InspectorGrid className="design-property-inspector-layout design-property-inspector-triplet items-start">
          <div className="min-w-0">
            <div className="flex min-w-0 flex-col">
              <ScrubStyleInput
                label="L"
                ariaLabel={t("editPanel.labels.length")}
                tooltipLabel={t("editPanel.labels.length")}
                value={`${line.length}px`}
                min={0}
                precision={0}
                onChange={(px, meta) =>
                  commitFixedElementSizes(
                    element,
                    lineLengthSizes(line, px),
                    onStyleChange,
                    onStylesChange,
                    meta,
                  )
                }
              />
            </div>
          </div>
        </InspectorGrid>
      ) : (
        <InspectorGrid className="design-property-inspector-layout design-property-inspector-triplet items-center">
          <div className="group/field relative min-w-0">
            <InspectorField>
              <FieldTrailer
                element={element}
                overrideProperty="width"
                breakpointOverrideContext={breakpointOverrideContext}
                className="absolute -top-2 right-0"
              />
              <SizingField
                axis="W"
                sizingAxis="horizontal"
                value={widthSizing}
                resolvedSize={resolvedWidth}
                mixed={isMixedValue(element.computedStyles.width)}
                minMax={readElementMinMax(element, "horizontal")}
                options={availableSizing.horizontal ?? ["fixed"]}
                disabled={false}
                onChange={(mode) =>
                  commitElementSizing(
                    element,
                    "horizontal",
                    mode,
                    onStyleChange,
                    onStylesChange,
                    onApplyLayoutFlow,
                  )
                }
                onSizeChange={commitWidth}
                onMinMaxChange={(axis, kind, val, meta) =>
                  commitElementMinMax(axis, kind, val, onStyleChange, meta)
                }
                tokenBinding={elementSizeTokenBinding(
                  element,
                  "horizontal",
                  commitWidth,
                  onStyleChange,
                  onStylesChange,
                  lockedPairPx("width"),
                )}
              />
            </InspectorField>
          </div>
          <div className="group/field relative min-w-0">
            <InspectorField>
              <FieldTrailer
                element={element}
                overrideProperty="height"
                breakpointOverrideContext={breakpointOverrideContext}
                className="absolute -top-2 right-0"
              />
              <SizingField
                axis="H"
                sizingAxis="vertical"
                value={heightSizing}
                resolvedSize={resolvedHeight}
                mixed={isMixedValue(element.computedStyles.height)}
                minMax={readElementMinMax(element, "vertical")}
                options={availableSizing.vertical ?? ["fixed"]}
                disabled={false}
                onChange={(mode) =>
                  commitElementSizing(
                    element,
                    "vertical",
                    mode,
                    onStyleChange,
                    onStylesChange,
                    onApplyLayoutFlow,
                  )
                }
                onSizeChange={commitHeight}
                onMinMaxChange={(axis, kind, val, meta) =>
                  commitElementMinMax(axis, kind, val, onStyleChange, meta)
                }
                tokenBinding={elementSizeTokenBinding(
                  element,
                  "vertical",
                  commitHeight,
                  onStyleChange,
                  onStylesChange,
                  lockedPairPx("height"),
                )}
              />
            </InspectorField>
          </div>
          <div className="flex min-w-0 items-center justify-end">
            <Tooltip>
              <TooltipTrigger
                render={
                  <IconButton
                    type="button"
                    variant="ghost"
                    color={aspectLock.locked ? "accent" : "gray"}
                    aria-label={
                      aspectLock.locked
                        ? t("editPanel.labels.unlockAspectRatio")
                        : t("editPanel.labels.lockAspectRatio")
                    }
                    aria-pressed={aspectLock.locked}
                    disabled={!canLockAspect}
                    onClick={toggleAspectLock}
                  />
                }
              >
                {aspectLock.locked ? <IconLink /> : <IconLinkOff />}
              </TooltipTrigger>
              <TooltipPopup>
                {aspectLock.locked
                  ? t("editPanel.labels.unlockAspectRatio")
                  : t("editPanel.labels.lockAspectRatio")}
              </TooltipPopup>
            </Tooltip>
          </div>
        </InspectorGrid>
      )}
      {marginApplies(element) ? (
        <MarginProperties
          grid="triplet"
          key={elementStableKey(element)}
          value={marginProperties.value}
          mixed={marginProperties.mixed}
          textValues={marginProperties.textValues}
          labels={marginLabels}
          onChange={(margin, meta, changedSides) => {
            const patch = spacingStylesForSides("margin", margin, changedSides);
            const changeMeta =
              meta &&
              (meta.relativeDelta !== undefined || meta.relativeExpression)
                ? { ...meta, relativeDeltaProperties: Object.keys(patch) }
                : meta;
            if (onStylesChange) {
              onStylesChange(patch, changeMeta);
              return;
            }
            Object.entries(patch).forEach(([property, value]) =>
              onStyleChange(property, value, changeMeta),
            );
          }}
        />
      ) : null}
    </>
  );
}

export function LayoutContextProperties({
  element,
  onStyleChange,
  onStylesChange,
  onDisableAutoLayout,
  onApplyLayoutFlow,
  onAutoLayoutRemoved,
}: {
  element: ElementInfo;
  onStyleChange: StyleChangeHandler;
  onStylesChange?: StylesChangeHandler | undefined;
  onDisableAutoLayout?: ((nodeId: string) => void) | undefined;
  onApplyLayoutFlow?: ApplyLayoutFlowHandler | undefined;
  onAutoLayoutRemoved?: () => void;
}) {
  const t = useT();
  if (!isContainerElement(element)) return null;

  const autoLayoutNodeId = element.sourceId ?? element.pendingNodeId;
  const autoLayoutActive =
    element.isFlexContainer ||
    element.isGridContainer ||
    /flex|grid/.test(element.computedStyles.display ?? "");
  const removeAutoLayoutAction =
    autoLayoutActive && onDisableAutoLayout && autoLayoutNodeId ? (
      <SectionIconButton
        label={t("canvasMenu.removeAutoLayout")}
        onClick={() => {
          onDisableAutoLayout(autoLayoutNodeId);
          onAutoLayoutRemoved?.();
        }}
      >
        <IconMinus />
      </SectionIconButton>
    ) : null;

  return (
    <PanelSection
      title={t("editPanel.sections.autoLayout")}
      actions={removeAutoLayoutAction ?? undefined}
    >
      {/* Selection-stable key so per-selection UI state (paddingLinked, which
          must not silently flip while the user is mid-scrub — see the
          FlexContainerControls comment) resets on selection change instead of
          leaking to the next element — same pattern as CornerRadiusControl /
          ExportSettingsPanel. Deliberately `elementStableKey`, NOT
          `elementIdentityKey`: the latter folds in the rounded bounding rect,
          which changes on every resize. Resizing a frame on canvas is a very
          common action while its Auto layout section is open, and remounting
          on every such tick would silently reset paddingLinked back to
          allPaddingEqual mid-session — the exact class of bug the comment
          below (STEVE TEST BATCH 4 #4) already fixed for the *value*-driven
          case, reintroduced here via the *key*. */}
      <FlexContainerControls
        key={elementStableKey(element)}
        element={element}
        onStyleChange={onStyleChange}
        onStylesChange={onStylesChange}
        onDisableAutoLayout={onDisableAutoLayout}
        onApplyLayoutFlow={onApplyLayoutFlow}
      />
    </PanelSection>
  );
}

const LAYOUT_GUIDE_MARKER = "/* an-layout-guide */";

function hasLayoutGuide(styles: Record<string, string>): boolean {
  return Boolean(styles.backgroundImage?.includes(LAYOUT_GUIDE_MARKER));
}

export function LayoutGuideProperties({
  element,
  onStyleChange,
}: {
  element: ElementInfo;
  onStyleChange: StyleChangeHandler;
}) {
  const t = useT();
  const styles = element.computedStyles;
  const active = hasLayoutGuide(styles);

  const addGuide = () => {
    const guide = `repeating-linear-gradient(to right, color-mix(in srgb, var(--canvas-accent) 22%, transparent) 0 1px, transparent 1px calc(100% / 12)) ${LAYOUT_GUIDE_MARKER}`;
    const existing = compactCssValue(styles.backgroundImage, "");
    onStyleChange(
      "backgroundImage",
      existing ? `${guide}, ${existing}` : guide,
    );
  };

  const removeGuide = () => {
    const layers = splitCssLayers(styles.backgroundImage || "").filter(
      (layer) => !layer.includes(LAYOUT_GUIDE_MARKER),
    );
    onStyleChange(
      "backgroundImage",
      layers.length ? joinCssLayers(layers) : "none",
    );
  };

  return (
    <PanelSection
      title={t("editPanel.labels.layoutGuide")}
      actions={
        <SectionIconButton
          label={
            active
              ? t("editPanel.labels.removeLayoutGuide")
              : t("editPanel.labels.addLayoutGuide")
          }
          onClick={active ? removeGuide : addGuide}
        >
          {active ? <IconMinus /> : <IconPlus />}
        </SectionIconButton>
      }
    >
      {active ? (
        <div className="grid grid-cols-[minmax(0,1fr)_var(--control-height-3)_var(--control-height-3)] items-center gap-1">
          <div className="min-w-0">
            <Input
              readOnly
              aria-label={t("editPanel.labels.layoutGuideColumns")}
              value="12"
            >
              <InputSlot>
                <IconLayoutGrid aria-hidden />
                {t("editPanel.labels.layoutGuideColumns")}
              </InputSlot>
            </Input>
          </div>
        </div>
      ) : null}
    </PanelSection>
  );
}
