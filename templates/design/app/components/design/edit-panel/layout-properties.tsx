import { useT } from "@agent-native/core/client/i18n";
import {
  IconLayoutGrid,
  IconLink,
  IconLinkOff,
  IconMinus,
  IconPlus,
} from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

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
  availableSizingForElement,
  commitElementSizeToken,
  commitFixedElementSizes,
  commitElementMinMax,
  commitElementSizing,
  commitElementSizingForAxes,
  horizontalToJustify,
  inferElementSizing,
  measuredElementSize,
  isContainerElement,
  marginApplies,
  isParentFlex,
  isParentGrid,
  readElementMinMax,
  resolvedPxSize,
  verticalToAlign,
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
  INSPECTOR_GRID_ACTION_GUTTER_SPAN,
  INSPECTOR_GRID_ACTION_PAIR_SPAN,
  INSPECTOR_GRID_ACTION_SPAN,
  InspectorGrid,
  InspectorGridCell,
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
  if (flow === "normal") return { display: "block" };
  if (flow === "vertical") {
    return { display: "flex", flexDirection: "column", flexWrap: "nowrap" };
  }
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
  return { display: "flex", flexDirection: "row", flexWrap: "nowrap" };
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

export function gridTemplateForTracks(
  count: number,
  sizing: AutoLayoutGridTrackSizing,
  fixedSize: number | undefined,
  authoredTemplate: string | undefined,
): string {
  const safeCount = Math.max(1, Math.round(count));
  if (sizing === "custom" && authoredTemplate) return authoredTemplate;
  if (sizing === "auto") {
    const keyword =
      authoredTemplate
        ?.trim()
        .match(AUTO_REPEAT_TEMPLATE)?.[1]
        ?.toLowerCase() ?? "auto-fit";
    const min = Math.max(0, fixedSize ?? DEFAULT_AUTO_COLUMN_MIN_WIDTH);
    return `repeat(${keyword}, minmax(${min}px, 1fr))`;
  }
  if (sizing === "hug") return `repeat(${safeCount}, max-content)`;
  if (sizing === "fixed") {
    return `repeat(${safeCount}, ${Math.max(0, fixedSize ?? 100)}px)`;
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
  showSizingControls,
}: {
  element: ElementInfo;
  onStyleChange: StyleChangeHandler;
  onStylesChange?: StylesChangeHandler;
  onDisableAutoLayout?: (nodeId: string) => void;
  onApplyLayoutFlow?: ApplyLayoutFlowHandler;
  showSizingControls: boolean;
}) {
  const t = useT();
  const styles = element.computedStyles;
  const marginLabels = marginInspectorLabels(t);
  const marginProperties = marginValuesForStyles(styles, element.inlineStyles);
  const display = (styles.display || "").toLowerCase();
  const isGrid = element.isGridContainer || display.includes("grid");
  const isFlex = element.isFlexContainer || display.includes("flex");
  const displayMode: AutoLayoutMatrixValue["display"] = isGrid
    ? "grid"
    : isFlex
      ? "flex"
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
    clipContent: styles.overflow === "hidden",
    clipContentMixed: isMixedValue(styles.overflow),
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
    spaceBetween: styles.justifyContent === "space-between",
    grid: isGrid ? gridValueForElement(element) : undefined,
  };

  return (
    <div className="space-y-2">
      <AutoLayoutMatrix
        value={autoLayoutValue}
        labels={marginLabels}
        onFlowChange={(flow) => {
          const nodeId = element.sourceId ?? element.pendingNodeId;
          if (flow === "normal" && onDisableAutoLayout && nodeId) {
            onDisableAutoLayout(nodeId);
            return;
          }
          if (flow === "grid" && isGrid) return;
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
          ensureFlex();
          onStyleChange(
            "flexDirection",
            direction === "vertical" ? "column" : "row",
          );
        }}
        onWrapChange={(wrap) => {
          ensureFlex();
          onStyleChange("flexWrap", wrap);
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
          if (displayMode === "grid") {
            onStyleChange(
              "justifyItems",
              horizontalToJustify(alignment.horizontal),
            );
            onStyleChange("alignItems", verticalToAlign(alignment.vertical));
            return;
          }
          if (autoLayoutValue.direction === "vertical") {
            onStyleChange(
              "alignItems",
              horizontalToJustify(alignment.horizontal),
            );
            onStyleChange(
              "justifyContent",
              verticalToAlign(alignment.vertical),
            );
            return;
          }
          onStyleChange(
            "justifyContent",
            horizontalToJustify(alignment.horizontal),
          );
          onStyleChange("alignItems", verticalToAlign(alignment.vertical));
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
        onClipContentChange={(clipContent) =>
          onStyleChange("overflow", clipContent ? "hidden" : "visible")
        }
        clipContentSupported={
          element.primitiveKind === "frame" ||
          element.tagName?.toLowerCase() === "body"
        }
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
        availableChildSizing={availableSizingForElement(element)}
        showSizingControls={showSizingControls}
        onChildSizingChange={(axis, sizing) => {
          commitElementSizing(
            element,
            axis,
            sizing,
            onStyleChange,
            onStylesChange,
            onApplyLayoutFlow,
          );
        }}
        onResizeToFit={() =>
          commitElementSizingForAxes(
            element,
            { horizontal: "hug", vertical: "hug" },
            onStyleChange,
            onStylesChange,
            onApplyLayoutFlow,
          )
        }
        onChildSizeChange={(axis, px, meta) =>
          commitFixedElementSizes(
            element,
            { [axis]: px },
            onStyleChange,
            onStylesChange,
            meta,
          )
        }
        sizeTokenBindings={{
          horizontal: elementSizeTokenBinding(
            element,
            "horizontal",
            (px) =>
              commitFixedElementSizes(
                element,
                { horizontal: px },
                onStyleChange,
                onStylesChange,
              ),
            onStyleChange,
            onStylesChange,
          ),
          vertical: elementSizeTokenBinding(
            element,
            "vertical",
            (px) =>
              commitFixedElementSizes(
                element,
                { vertical: px },
                onStyleChange,
                onStylesChange,
              ),
            onStyleChange,
            onStylesChange,
          ),
        }}
        onChildMinMaxChange={(axis, kind, val, meta) =>
          commitElementMinMax(axis, kind, val, onStyleChange, meta)
        }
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
    <div className="design-sidebar-property-group">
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
    <div className="design-sidebar-property-group">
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

function LayoutAdvancedPopover({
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
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={label}
              className="size-6 rounded-md text-muted-foreground hover:text-foreground"
            >
              <IconLayoutSettings className="size-3.5" />
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
      <PopoverContent
        side="left"
        align="end"
        sideOffset={8}
        data-design-chrome-region="right-panel"
        className="w-72 space-y-3 p-3 !text-[11px]"
      >
        {flexChild ? (
          <FlexChildControls element={element} onStyleChange={onStyleChange} />
        ) : null}
        {gridChild ? (
          <GridChildControls element={element} onStyleChange={onStyleChange} />
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

export function LayoutContextProperties({
  element,
  onStyleChange,
  onStylesChange,
  onDisableAutoLayout,
  onApplyLayoutFlow,
  showContainerSizing = true,
  breakpointOverrideContext,
}: {
  element: ElementInfo;
  onStyleChange: StyleChangeHandler;
  onStylesChange?: StylesChangeHandler;
  onDisableAutoLayout?: (nodeId: string) => void;
  onApplyLayoutFlow?: ApplyLayoutFlowHandler;
  showContainerSizing?: boolean;
  breakpointOverrideContext?: BreakpointOverrideFieldContext;
}) {
  const t = useT();
  const flexChild = isParentFlex(element);
  const gridChild = isParentGrid(element);
  const availableSizing = availableSizingForElement(element);
  const isContainer = isContainerElement(element);
  const aspectLock = useAspectRatioLock(element);
  const marginLabels = marginInspectorLabels(t);
  const marginProperties = marginValuesForStyles(
    element.computedStyles,
    element.inlineStyles,
  );

  const childActions =
    flexChild || gridChild ? (
      <LayoutAdvancedPopover
        element={element}
        onStyleChange={onStyleChange}
        flexChild={flexChild}
        gridChild={gridChild}
      />
    ) : undefined;

  if (!isContainer) {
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
        resolvedWidth != null && resolvedHeight != null && resolvedHeight > 0
          ? resolvedWidth / resolvedHeight
          : undefined,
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
        const nextHeight = deriveLockedAspectSize(
          "width",
          px,
          aspectLock.ratio,
        );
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
        const nextWidth = deriveLockedAspectSize(
          "height",
          px,
          aspectLock.ratio,
        );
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
      <PanelSection
        title={t("editPanel.sections.layout")}
        actions={childActions}
      >
        {/* design-editor single-row-per-axis: [W | value | Fixed/Hug/Fill ▾]
            with the full sizing menu (modes + min/max + variable) per axis,
            plus a chain-link aspect-ratio lock at the FAR RIGHT of the row
            (the constrain-proportions link sits after both W
            and H, not between them). */}
        {line ? (
          <InspectorGrid className="items-start" layout="pair-flow">
            <InspectorGridCell span={INSPECTOR_GRID_ACTION_PAIR_SPAN}>
              <div className="flex min-w-0 flex-col">
                <ScrubStyleInput
                  label="L"
                  ariaLabel={t("editPanel.labels.length")}
                  tooltipLabel={t("editPanel.labels.length")}
                  value={`${line.length}px`}
                  min={0}
                  precision={0}
                  inputClassName="h-6"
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
            </InspectorGridCell>
          </InspectorGrid>
        ) : (
          <InspectorGrid className="items-center" layout="action-pair">
            <InspectorGridCell
              span={INSPECTOR_GRID_ACTION_PAIR_SPAN}
              className="group/field relative"
            >
              <div className="flex min-w-0 flex-col">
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
              </div>
            </InspectorGridCell>
            <InspectorGridCell
              span={INSPECTOR_GRID_ACTION_GUTTER_SPAN}
              ariaHidden
            />
            <InspectorGridCell
              span={INSPECTOR_GRID_ACTION_PAIR_SPAN}
              className="group/field relative"
            >
              <div className="flex min-w-0 flex-col">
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
              </div>
            </InspectorGridCell>
            <InspectorGridCell
              span={INSPECTOR_GRID_ACTION_GUTTER_SPAN}
              ariaHidden
            />
            <InspectorGridCell
              span={INSPECTOR_GRID_ACTION_SPAN}
              className="flex items-center justify-center"
            >
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={
                      aspectLock.locked
                        ? t("editPanel.labels.unlockAspectRatio")
                        : t("editPanel.labels.lockAspectRatio")
                    }
                    aria-pressed={aspectLock.locked}
                    disabled={!canLockAspect}
                    onClick={toggleAspectLock}
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors",
                      "hover:bg-[var(--design-editor-control-bg)] hover:text-foreground",
                      aspectLock.locked &&
                        "text-[var(--design-editor-accent-color)] hover:text-[var(--design-editor-accent-color)]",
                      !canLockAspect && "pointer-events-none opacity-40",
                    )}
                  >
                    {aspectLock.locked ? (
                      <IconLink className="size-3.5" />
                    ) : (
                      <IconLinkOff className="size-3.5" />
                    )}
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  {aspectLock.locked
                    ? t("editPanel.labels.unlockAspectRatio")
                    : t("editPanel.labels.lockAspectRatio")}
                </TooltipContent>
              </Tooltip>
            </InspectorGridCell>
          </InspectorGrid>
        )}
        {marginApplies(element) ? (
          <MarginProperties
            key={elementStableKey(element)}
            value={marginProperties.value}
            mixed={marginProperties.mixed}
            textValues={marginProperties.textValues}
            labels={marginLabels}
            onChange={(margin, meta, changedSides) => {
              const patch = spacingStylesForSides(
                "margin",
                margin,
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
          />
        ) : null}
      </PanelSection>
    );
  }

  const autoLayoutNodeId = element.sourceId ?? element.pendingNodeId;
  const autoLayoutActive =
    element.isFlexContainer ||
    element.isGridContainer ||
    /flex|grid/.test(element.computedStyles.display ?? "");
  const removeAutoLayoutAction =
    autoLayoutActive && onDisableAutoLayout && autoLayoutNodeId ? (
      <SectionIconButton
        label={t("canvasMenu.removeAutoLayout")}
        onClick={() => onDisableAutoLayout(autoLayoutNodeId)}
      >
        <IconMinus className="size-3.5" />
      </SectionIconButton>
    ) : null;

  return (
    <PanelSection
      title={t("editPanel.sections.autoLayout")}
      actions={
        childActions || removeAutoLayoutAction ? (
          <>
            {childActions}
            {removeAutoLayoutAction}
          </>
        ) : undefined
      }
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
        showSizingControls={showContainerSizing}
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
  const styles = element.computedStyles;
  const active = hasLayoutGuide(styles);

  const addGuide = () => {
    const guide = `repeating-linear-gradient(to right, color-mix(in srgb, var(--design-editor-accent-color) 22%, transparent) 0 1px, transparent 1px calc(100% / 12)) ${LAYOUT_GUIDE_MARKER}`;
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
      title={"Layout guide" /* i18n-ignore design inspector label */}
      actions={
        <SectionIconButton
          label={
            active
              ? "Remove layout guide" /* i18n-ignore design inspector action */
              : "Add layout guide" /* i18n-ignore design inspector action */
          }
          onClick={active ? removeGuide : addGuide}
        >
          {active ? (
            <IconMinus className="size-3.5" />
          ) : (
            <IconPlus className="size-3.5" />
          )}
        </SectionIconButton>
      }
    >
      {active ? (
        <InspectorGrid layout="paint-row">
          <InspectorGridCell span={20}>
            <div className="flex h-6 items-center gap-2 rounded-md bg-[var(--design-editor-control-bg)] px-2 !text-[11px] text-muted-foreground">
              <IconLayoutGrid className="size-3.5 shrink-0" />
              <span className="min-w-0 flex-1 truncate text-foreground">
                {"Columns" /* i18n-ignore design inspector label */}
              </span>
              <span className="shrink-0 tabular-nums">12</span>
            </div>
          </InspectorGridCell>
          <InspectorGridCell span={4} ariaHidden />
          <InspectorGridCell span={4} ariaHidden />
        </InspectorGrid>
      ) : null}
    </PanelSection>
  );
}
