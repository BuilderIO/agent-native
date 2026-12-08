import { useT } from "@agent-native/core/client/i18n";
import { AlignmentPicker } from "@agent-native/toolkit/ui/base-ui/alignment-picker";
import { Button, IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import {
  GridSizePicker,
  type GridSize,
} from "@agent-native/toolkit/ui/base-ui/grid-size-picker";
import {
  InspectorField,
  InspectorGrid,
} from "@agent-native/toolkit/ui/base-ui/inspector";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@agent-native/toolkit/ui/base-ui/segmented-control";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import {
  Tooltip,
  TooltipPopup,
  TooltipProvider,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import {
  IconArrowForwardUp,
  IconBorderBottom,
  IconBorderLeft,
  IconBorderRight,
  IconBorderTop,
  IconBoxModel2,
  IconBoxPadding,
  IconCheck,
  IconChevronDown,
} from "@tabler/icons-react";
import {
  Fragment,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useId,
  useState,
} from "react";

import { cn } from "@/lib/utils";

import { SectionIconToggle } from "../edit-panel/inspector-controls";
import { MIXED_VALUE } from "../edit-panel/selection-helpers";
import {
  fromPickerAlignment,
  toPickerAlignment,
  type AlignmentMatrixValue,
  type DistributionAxis,
} from "./AlignmentMatrix";
import {
  FlexSettingsPopover,
  GridFlowMenu,
  GridSettingsPopover,
  type AutoLayoutFlowSettingsValue,
  type FlowSettingsPatch,
} from "./AutoLayoutFlowSettings";
import {
  IconFlowBlock,
  IconFlowFlex,
  IconFlowFreeform,
  IconFlowGrid,
  IconFlowHorizontal,
  IconFlowVertical,
  IconGap,
  IconGapVertical,
  IconPaddingHorizontal,
  IconPaddingVertical,
  IconSizingMax,
  IconSizingMin,
} from "./design-icons";
import { ScrubInput, type ScrubInputChangeMeta } from "./ScrubInput";
import {
  postSpacingPreview,
  type SpacingPreviewKind,
} from "./spacing-canvas-preview";
import {
  TokenMenuItems,
  TokenScrubInput,
  useTokenFieldMenu,
  type TokenFieldBinding,
  type TokenFieldExtraGroup,
} from "./TokenScrubInput";

export type AutoLayoutDirection = "horizontal" | "vertical";
export type AutoLayoutWrap = "nowrap" | "wrap";
export type AutoLayoutSizing = "hug" | "fill" | "fixed";
export type AutoLayoutSizingAxis = "horizontal" | "vertical";
export type AutoLayoutGridTrackSizing =
  | "fill"
  | "hug"
  | "fixed"
  | "auto"
  | "custom";

export { DEFAULT_AUTO_COLUMN_MIN_WIDTH } from "./AutoLayoutFlowSettings";

export interface AutoLayoutGridValue {
  columns: number;
  rows: number;
  columnSizing: AutoLayoutGridTrackSizing;
  rowSizing: AutoLayoutGridTrackSizing;
  columnSize?: number;
  rowSize?: number;
  columnTemplate?: string;
  rowTemplate?: string;
  columnGap: number;
  rowGap: number;
  columnsMixed?: boolean;
  rowsMixed?: boolean;
  columnGapMixed?: boolean;
  rowGapMixed?: boolean;
  columnSizingUnknown?: boolean;
  rowSizingUnknown?: boolean;
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export type AutoLayoutFlow = "freeform" | "flex" | "grid" | "block";
type ResolvedAutoLayoutFlow = AutoLayoutFlow | "mixed";

export interface AutoLayoutPadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export type AutoLayoutMargin = AutoLayoutPadding;
export type AutoLayoutSidesMixed = Partial<
  Record<keyof AutoLayoutPadding, boolean>
>;
export type AutoLayoutMarginTextValues = Partial<
  Record<keyof AutoLayoutPadding, string>
>;

const OPPOSITE_PADDING_SIDE: Record<
  keyof AutoLayoutPadding,
  keyof AutoLayoutPadding
> = {
  top: "bottom",
  right: "left",
  bottom: "top",
  left: "right",
};

type PaddingChangeMeta = {
  source: ScrubInputChangeMeta["source"];
  phase: ScrubInputChangeMeta["phase"];
  altKey?: boolean;
};

export function mirrorPaddingChange(
  padding: AutoLayoutPadding,
  side: keyof AutoLayoutPadding,
  meta?: PaddingChangeMeta,
): AutoLayoutPadding {
  return mirrorSpacingChange(padding, side, meta);
}

export function mirrorMarginChange(
  margin: AutoLayoutMargin,
  side: keyof AutoLayoutPadding,
  meta?: PaddingChangeMeta,
): AutoLayoutMargin {
  return mirrorSpacingChange(margin, side, meta);
}

function mirrorSpacingChange(
  spacing: AutoLayoutPadding,
  side: keyof AutoLayoutPadding,
  meta?: PaddingChangeMeta,
): AutoLayoutPadding {
  if (!meta?.altKey) return spacing;
  return {
    ...spacing,
    [OPPOSITE_PADDING_SIDE[side]]: spacing[side],
  };
}

export interface AutoLayoutMatrixValue {
  direction: AutoLayoutDirection;
  wrap: AutoLayoutWrap;
  alignment: AlignmentMatrixValue;
  alignmentMixed?: boolean;
  gap: number;
  padding: AutoLayoutPadding;
  paddingLinked: boolean;
  margin?: AutoLayoutMargin;
  marginMixed?: AutoLayoutSidesMixed;
  marginTextValues?: AutoLayoutMarginTextValues;
  resolvedSize?: {
    horizontal?: number | null;
    vertical?: number | null;
  };
  mixedSize?: {
    horizontal?: boolean;
    vertical?: boolean;
  };
  gapMixed?: boolean;
  gapModeMixed?: boolean | undefined;
  grid?: AutoLayoutGridValue;
  paddingMixed?: {
    top?: boolean;
    right?: boolean;
    bottom?: boolean;
    left?: boolean;
  };
  childSizing: {
    horizontal: AutoLayoutSizing;
    vertical: AutoLayoutSizing;
  };
  childMinMax?: {
    horizontal?: { min?: number | null; max?: number | null };
    vertical?: { min?: number | null; max?: number | null };
  };
  display?: "flex" | "grid" | "block" | "freeform";
  flowMixed?: boolean;
  crossGap?: number;
  crossGapMixed?: boolean;
  settings?: AutoLayoutFlowSettingsValue;
  spaceBetween?: boolean;
  mainAxisFilled?: boolean;
}

export interface AutoLayoutMatrixLabels {
  title: string;
  alignment: string;
  direction: string;
  horizontal: string;
  vertical: string;
  wrap: string;
  noWrap: string;
  gap: string;
  padding: string;
  linkPadding: string;
  unlinkPadding: string;
  paddingTop: string;
  paddingRight: string;
  paddingBottom: string;
  paddingLeft: string;
  margin: string;
  linkMargin: string;
  unlinkMargin: string;
  marginTop: string;
  marginRight: string;
  marginBottom: string;
  marginLeft: string;
  childSizing: string;
  hug: string;
  fill: string;
  fixed: string;
  fixedWidth: string;
  fixedHeight: string;
  hugContents: string;
  fillContainer: string;
  addMinWidth: string;
  addMaxWidth: string;
  addMinHeight: string;
  addMaxHeight: string;
  minWidth: string;
  maxWidth: string;
  minHeight: string;
  maxHeight: string;
  minWidthShort: string;
  maxWidthShort: string;
  minHeightShort: string;
  maxHeightShort: string;
  setToCurrentWidth: string;
  setToCurrentHeight: string;
  removeMinWidth: string;
  removeMaxWidth: string;
  removeMinHeight: string;
  removeMaxHeight: string;
  applyVariable: string;
  removeConstraint: string;
}

export interface AutoLayoutMatrixProps {
  value: AutoLayoutMatrixValue;
  onDirectionChange: (direction: AutoLayoutDirection) => void;
  onWrapChange: (wrap: AutoLayoutWrap) => void;
  onAlignmentChange: (alignment: AlignmentMatrixValue) => void;
  onGapChange: (
    gap: number,
    meta?: ScrubInputChangeMeta,
    gridGapProperty?: "columnGap" | "rowGap",
  ) => void;
  onGridChange?: (
    grid: AutoLayoutGridValue,
    meta?: ScrubInputChangeMeta,
  ) => void;
  onPaddingChange: (
    padding: AutoLayoutPadding,
    meta: ScrubInputChangeMeta | undefined,
    changedSides: Array<keyof AutoLayoutPadding>,
  ) => void;
  onPaddingLinkedChange: (linked: boolean) => void;
  onMarginChange?: (
    margin: AutoLayoutMargin,
    meta: ScrubInputChangeMeta | undefined,
    changedSides: Array<keyof AutoLayoutMargin>,
  ) => void;
  onDistribute?: (axis: DistributionAxis) => void;
  onGapModeChange?: (mode: "fixed" | "auto", axis: DistributionAxis) => void;
  onFlowChange?: (flow: AutoLayoutFlow) => void;
  onDisplayChange?: (display: "flex" | "grid" | "block") => void;
  onSettingsChange?: (patch: FlowSettingsPatch) => void;
  onDistributeStretch?: () => void;
  showChildLayoutControls?: boolean;
  /** The W/H rows, drawn between Flow and the flow's own controls. */
  sizeRows?: ReactNode;
  labels?: Partial<AutoLayoutMatrixLabels>;
  disabled?: boolean;
  className?: string;
}

export const DEFAULT_AUTO_LAYOUT_LABELS: AutoLayoutMatrixLabels = {
  title: "Auto layout", // i18n-ignore fallback component label
  alignment: "Alignment", // i18n-ignore fallback component label
  direction: "Direction", // i18n-ignore fallback component label
  horizontal: "Horizontal", // i18n-ignore fallback component label
  vertical: "Vertical", // i18n-ignore fallback component label
  wrap: "Wrap", // i18n-ignore fallback component label
  noWrap: "No wrap", // i18n-ignore fallback component label
  gap: "Gap", // i18n-ignore fallback component label
  padding: "Padding", // i18n-ignore fallback component label
  linkPadding: "Link padding", // i18n-ignore fallback component label
  unlinkPadding: "Unlink padding", // i18n-ignore fallback component label
  paddingTop: "Top", // i18n-ignore fallback component label
  paddingRight: "Right", // i18n-ignore fallback component label
  paddingBottom: "Bottom", // i18n-ignore fallback component label
  paddingLeft: "Left", // i18n-ignore fallback component label
  margin: "Margin", // i18n-ignore fallback component label
  linkMargin: "Link margin sides", // i18n-ignore fallback component label
  unlinkMargin: "Unlink margin sides", // i18n-ignore fallback component label
  marginTop: "Top margin", // i18n-ignore fallback component label
  marginRight: "Right margin", // i18n-ignore fallback component label
  marginBottom: "Bottom margin", // i18n-ignore fallback component label
  marginLeft: "Left margin", // i18n-ignore fallback component label
  childSizing: "Child sizing", // i18n-ignore fallback component label
  hug: "Hug", // i18n-ignore fallback component label
  fill: "Fill", // i18n-ignore fallback component label
  fixed: "Fixed", // i18n-ignore fallback component label
  fixedWidth: "Fixed width", // i18n-ignore fallback component label
  fixedHeight: "Fixed height", // i18n-ignore fallback component label
  hugContents: "Hug contents", // i18n-ignore fallback component label
  fillContainer: "Fill container", // i18n-ignore fallback component label
  addMinWidth: "Add min width…", // i18n-ignore fallback component label
  addMaxWidth: "Add max width…", // i18n-ignore fallback component label
  addMinHeight: "Add min height…", // i18n-ignore fallback component label
  addMaxHeight: "Add max height…", // i18n-ignore fallback component label
  minWidth: "Min width", // i18n-ignore fallback component label
  maxWidth: "Max width", // i18n-ignore fallback component label
  minHeight: "Min height", // i18n-ignore fallback component label
  maxHeight: "Max height", // i18n-ignore fallback component label
  minWidthShort: "Min W", // i18n-ignore fallback component label
  maxWidthShort: "Max W", // i18n-ignore fallback component label
  minHeightShort: "Min H", // i18n-ignore fallback component label
  maxHeightShort: "Max H", // i18n-ignore fallback component label
  setToCurrentWidth: "Set to current width", // i18n-ignore fallback component label
  setToCurrentHeight: "Set to current height", // i18n-ignore fallback component label
  removeMinWidth: "Remove min width", // i18n-ignore fallback component label
  removeMaxWidth: "Remove max width", // i18n-ignore fallback component label
  removeMinHeight: "Remove min height", // i18n-ignore fallback component label
  removeMaxHeight: "Remove max height", // i18n-ignore fallback component label
  applyVariable: "Apply variable…", // i18n-ignore fallback component label
  removeConstraint: "Remove", // i18n-ignore fallback component label
};

const CROSS_ALIGN_CSS: Record<string, string> = {
  start: "flex-start",
  end: "flex-end",
};

const SIZING_OPTIONS: AutoLayoutSizing[] = ["hug", "fill", "fixed"];

function getFlowOption(value: AutoLayoutMatrixValue): ResolvedAutoLayoutFlow {
  if (value.flowMixed) return "mixed";
  if (value.display === "freeform") return "freeform";
  if (value.display === "block") return "block";
  if (value.display === "grid") return "grid";
  return "flex";
}

export function AutoLayoutMatrix({
  value,
  onDirectionChange,
  onWrapChange,
  onAlignmentChange,
  onGapChange,
  onGridChange,
  onPaddingChange,
  onPaddingLinkedChange,
  onMarginChange,
  onDistribute,
  onGapModeChange,
  onFlowChange,
  onDisplayChange,
  onSettingsChange,
  onDistributeStretch,
  showChildLayoutControls = true,
  sizeRows,
  labels,
  disabled = false,
  className,
}: AutoLayoutMatrixProps) {
  const copy = { ...DEFAULT_AUTO_LAYOUT_LABELS, ...labels };

  const t = useT();
  const activeFlow = getFlowOption(value);
  const isFreeform = activeFlow === "freeform";
  const isBlock = activeFlow === "block";
  const isGridFlow = activeFlow === "grid";
  const isFlex = activeFlow === "flex";

  const selectFlow = (flow: AutoLayoutFlow) => {
    if (onFlowChange) {
      onFlowChange(flow);
      return;
    }
    onDisplayChange?.(
      flow === "grid" ? "grid" : flow === "flex" ? "flex" : "block",
    );
  };

  const settings = value.settings;
  const settingsPatch = (patch: FlowSettingsPatch) => onSettingsChange?.(patch);
  let settingsAction: ReactNode = null;
  if (onSettingsChange && settings && isFlex) {
    settingsAction = (
      <FlexSettingsPopover
        settings={settings}
        direction={value.direction}
        wrap={value.wrap}
        alignment={value.alignment}
        disabled={disabled}
        onSettingsChange={settingsPatch}
        onDistributionPacked={() =>
          onGapModeChange
            ? onGapModeChange("fixed", value.direction)
            : settingsPatch({ justifyContent: "flex-start" })
        }
        onAlignmentChange={onAlignmentChange}
      />
    );
  } else if (onSettingsChange && settings && isGridFlow && value.grid) {
    const grid = value.grid;
    settingsAction = (
      <GridSettingsPopover
        grid={grid}
        settings={settings}
        disabled={disabled || !onGridChange}
        onSettingsChange={settingsPatch}
        onGridChange={(patch, meta) =>
          onGridChange?.({ ...grid, ...patch }, meta)
        }
      />
    );
  }

  const crossGapProperty =
    value.direction === "horizontal" ? "rowGap" : "columnGap";

  return (
    <TooltipProvider delay={250}>
      <div className={cn("flex flex-col gap-2", className)}>
        {showChildLayoutControls ? (
          <InspectorGrid className="items-center">
            {value.flowMixed ? (
              <div className="min-w-0 col-span-3">
                <Text color="gray">{MIXED_VALUE}</Text>
              </div>
            ) : null}
            <div className="min-w-0 col-span-2">
              <SegmentedControl
                className="w-full"
                data-flow-value={activeFlow}
                aria-label={t("editPanel.flowSettings.flow")}
                value={activeFlow}
                disabled={disabled}
                onValueChange={(next) => selectFlow(next as AutoLayoutFlow)}
              >
                <FlowItem
                  value="freeform"
                  label={t("editPanel.flowSettings.freeform")}
                >
                  <IconFlowFreeform />
                </FlowItem>
                <FlowItem value="flex" label={t("editPanel.flowSettings.flex")}>
                  <IconFlowFlex />
                </FlowItem>
                <FlowItem value="grid" label={t("editPanel.flowSettings.grid")}>
                  <IconFlowGrid />
                </FlowItem>
                <FlowItem
                  value="block"
                  label={t("editPanel.flowSettings.block")}
                >
                  <IconFlowBlock />
                </FlowItem>
              </SegmentedControl>
            </div>
            <div className="flex justify-center">{settingsAction}</div>
          </InspectorGrid>
        ) : null}

        {sizeRows}

        {showChildLayoutControls && isGridFlow && value.grid ? (
          <GridControls
            value={value.grid}
            onChange={onGridChange}
            onGapChange={onGapChange}
            onFlowChange={
              onSettingsChange
                ? (gridAutoFlow) => onSettingsChange({ gridAutoFlow })
                : undefined
            }
            gridAutoFlow={value.settings?.styles.gridAutoFlow}
            gridAutoFlowMixed={Boolean(value.settings?.mixed.gridAutoFlow)}
            disabled={disabled}
          />
        ) : null}

        {showChildLayoutControls && !isFreeform && !isBlock && !isGridFlow ? (
          <InspectorGrid className="items-start">
            <div className="row-span-3 min-w-0">
              <CompactAlignmentMatrix
                value={value.alignment}
                mixed={value.alignmentMixed}
                onChange={onAlignmentChange}
                direction={value.direction}
                disabled={disabled}
                onDistribute={onDistribute}
                spaceBetween={
                  Boolean(value.spaceBetween) && !value.gapModeMixed
                }
                mainAxisFilled={Boolean(value.mainAxisFilled)}
                crossStretch={value.settings?.styles.alignItems === "stretch"}
                onDistributeStretch={onDistributeStretch}
                onFixedGap={
                  onGapModeChange
                    ? () => onGapModeChange("fixed", value.direction)
                    : undefined
                }
                onCrossAlign={
                  onSettingsChange
                    ? (align) =>
                        onSettingsChange({
                          alignItems: CROSS_ALIGN_CSS[align] ?? align,
                        })
                    : undefined
                }
              />
            </div>
            <SegmentedControl
              className="min-w-0"
              aria-label={copy.direction}
              value={value.direction}
              disabled={disabled}
              onValueChange={(next) =>
                onDirectionChange(next as AutoLayoutDirection)
              }
            >
              <FlowItem value="horizontal" label={copy.horizontal}>
                <IconFlowHorizontal />
              </FlowItem>
              <FlowItem value="vertical" label={copy.vertical}>
                <IconFlowVertical />
              </FlowItem>
            </SegmentedControl>
            <div className="flex justify-center">
              <SectionIconToggle
                label={copy.wrap}
                active={value.wrap === "wrap"}
                disabled={disabled}
                onClick={() =>
                  onWrapChange(value.wrap === "wrap" ? "nowrap" : "wrap")
                }
              >
                <IconArrowForwardUp />
              </SectionIconToggle>
            </div>
            <div className="col-start-2 min-w-0">
              <GapField
                value={value.gap}
                mixed={value.gapMixed}
                onGapChange={onGapChange}
                onDistribute={onDistribute}
                onGapModeChange={onGapModeChange}
                label={copy.gap}
                icon={
                  value.direction === "horizontal" ? IconGap : IconGapVertical
                }
                disabled={disabled}
                direction={value.direction}
                gapMode={value.spaceBetween ? "auto" : "fixed"}
                gapModeMixed={value.gapModeMixed}
              />
            </div>
            {value.wrap === "wrap" && value.crossGap !== undefined ? (
              <div className="col-start-2 min-w-0">
                <GapField
                  value={value.crossGap}
                  mixed={value.crossGapMixed}
                  onGapChange={(gap, meta) =>
                    onGapChange(gap, meta, crossGapProperty)
                  }
                  label={
                    value.direction === "horizontal"
                      ? t("editPanel.flowSettings.rowGap")
                      : t("editPanel.flowSettings.columnGap")
                  }
                  icon={
                    value.direction === "horizontal" ? IconGapVertical : IconGap
                  }
                  disabled={disabled}
                  direction={value.direction}
                />
              </div>
            ) : null}
          </InspectorGrid>
        ) : null}

        {showChildLayoutControls && !isFreeform ? (
          <FourSideSpacingProperties
            label={copy.padding}
            value={value.padding}
            mixed={value.paddingMixed}
            linked={value.paddingLinked}
            linkLabel={copy.linkPadding}
            unlinkLabel={copy.unlinkPadding}
            sideLabels={{
              top: copy.paddingTop,
              right: copy.paddingRight,
              bottom: copy.paddingBottom,
              left: copy.paddingLeft,
            }}
            onLinkedChange={onPaddingLinkedChange}
            onChange={onPaddingChange}
            mirrorOppositeOnAlt
            disabled={disabled}
            previewKind="padding"
          />
        ) : null}

        {showChildLayoutControls && !isFreeform && value.margin ? (
          <MarginProperties
            value={value.margin}
            mixed={value.marginMixed}
            textValues={value.marginTextValues}
            labels={copy}
            onChange={(margin, meta, changedSides) =>
              onMarginChange?.(margin, meta, changedSides)
            }
            disabled={disabled}
          />
        ) : null}
      </div>
    </TooltipProvider>
  );
}

function GridControls({
  value,
  onChange,
  onGapChange,
  onFlowChange,
  gridAutoFlow,
  gridAutoFlowMixed,
  disabled,
}: {
  value: AutoLayoutGridValue;
  onChange?:
    | ((value: AutoLayoutGridValue, meta?: ScrubInputChangeMeta) => void)
    | undefined;
  onGapChange: AutoLayoutMatrixProps["onGapChange"];
  onFlowChange?: ((gridAutoFlow: string) => void) | undefined;
  gridAutoFlow?: string | undefined;
  gridAutoFlowMixed: boolean;
  disabled: boolean;
}) {
  const t = useT();
  const locked = disabled || !onChange;
  const update = (
    patch: Partial<AutoLayoutGridValue>,
    meta?: ScrubInputChangeMeta,
  ) => onChange?.({ ...value, ...patch }, meta);

  return (
    <InspectorGrid className="items-start">
      <div className="row-span-3 min-w-0">
        <GridTrackMatrix
          columns={value.columns}
          rows={value.rows}
          mixed={Boolean(value.columnsMixed || value.rowsMixed)}
          disabled={
            locked ||
            Boolean(value.columnSizingUnknown || value.rowSizingUnknown) ||
            value.columnSizing === "custom" ||
            value.rowSizing === "custom"
          }
          onChange={(columns, rows, meta) => update({ columns, rows }, meta)}
        />
      </div>
      <div className="min-w-0">
        <GridGapField
          icon={IconGap}
          label={t("editPanel.flowSettings.columnGap")}
          value={value.columnGap}
          mixed={value.columnGapMixed}
          disabled={disabled}
          onChange={(gap, meta) => onGapChange(gap, meta, "columnGap")}
        />
      </div>
      <div className="flex justify-center">
        {onFlowChange ? (
          <GridFlowMenu
            value={gridAutoFlow}
            mixed={gridAutoFlowMixed}
            disabled={disabled}
            onChange={onFlowChange}
          />
        ) : null}
      </div>
      <div className="col-start-2 min-w-0">
        <GridGapField
          icon={IconGapVertical}
          label={t("editPanel.flowSettings.rowGap")}
          value={value.rowGap}
          mixed={value.rowGapMixed}
          disabled={disabled}
          onChange={(gap, meta) => onGapChange(gap, meta, "rowGap")}
        />
      </div>
    </InspectorGrid>
  );
}

function GridTrackMatrix({
  columns,
  rows,
  mixed,
  disabled,
  onChange,
}: {
  columns: number;
  rows: number;
  mixed: boolean;
  disabled: boolean;
  onChange: (columns: number, rows: number, meta: ScrubInputChangeMeta) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <GridSizePicker
        fill
        disabled={disabled}
        value={{ columns, rows }}
        onValueChange={(next: GridSize) =>
          onChange(
            next.columns,
            typeof next.rows === "number" ? next.rows : rows,
            {
              source: "commit",
              phase: "commit",
            },
          )
        }
      />
      {mixed ? (
        <Text color="gray" data-grid-track-readout>
          {"Mixed"}
        </Text>
      ) : null}
    </div>
  );
}

function GridGapField({
  icon,
  label,
  value,
  mixed,
  disabled,
  onChange,
}: {
  icon: (props: { className?: string }) => ReactNode;
  label: string;
  value: number;
  mixed?: boolean | undefined;
  disabled: boolean;
  onChange: (value: number, meta: ScrubInputChangeMeta) => void;
}) {
  return (
    <ScrubInput
      label={label}
      ariaLabel={label}
      tooltipLabel={label}
      icon={icon}
      prefix="icon"
      value={value}
      mixed={mixed}
      onChange={onChange}
      unit="px"
      min={0}
      step={1}
      precision={0}
      disabled={disabled}
    />
  );
}

function CompactAlignmentMatrix({
  value,
  mixed = false,
  onChange,
  direction,
  disabled,
  onDistribute,
  spaceBetween = false,
  mainAxisFilled = false,
  crossStretch = false,
  onFixedGap,
  onCrossAlign,
  onDistributeStretch,
}: {
  value: AlignmentMatrixValue;
  mixed?: boolean | undefined;
  onChange: (value: AlignmentMatrixValue) => void;
  direction: AutoLayoutDirection;
  disabled: boolean;
  onDistribute?: ((axis: DistributionAxis) => void) | undefined;
  spaceBetween?: boolean;
  mainAxisFilled?: boolean;
  crossStretch?: boolean;
  onFixedGap?: (() => void) | undefined;
  onCrossAlign?: ((align: string) => void) | undefined;
  onDistributeStretch?: (() => void) | undefined;
}) {
  const picked = {
    ...toPickerAlignment(value, direction),
    ...(crossStretch ? { align: "stretch" as const } : {}),
  };
  const mainAxisSpent =
    (spaceBetween && onDistribute != null) || mainAxisFilled;
  return (
    <div className="flex flex-col gap-1">
      {mixed ? <Text color="gray">{MIXED_VALUE}</Text> : null}
      <AlignmentPicker
        fill
        aria-label={"Alignment"}
        data-mixed={mixed ? "" : undefined}
        direction={direction === "horizontal" ? "row" : "column"}
        disabled={disabled}
        getCellLabel={({ row, column }) =>
          `${row === "start" ? "top" : row === "end" ? "bottom" : "middle"} ${column === "start" ? "left" : column === "end" ? "right" : "center"}`
        }
        value={mainAxisSpent ? { ...picked, justify: "space-between" } : picked}
        onValueChange={(next) => {
          if (next.justify === "space-between") {
            if (mainAxisSpent) onCrossAlign?.(next.align);
            else if (onDistributeStretch) onDistributeStretch();
            else onDistribute?.(direction);
            return;
          }
          if (spaceBetween) onFixedGap?.();
          onChange(fromPickerAlignment(next, direction));
        }}
      />
    </div>
  );
}

function FlowItem({
  value,
  label,
  children,
}: {
  value: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={<SegmentedControlItem value={value} aria-label={label} />}
      >
        {children}
      </TooltipTrigger>
      <TooltipPopup>{label}</TooltipPopup>
    </Tooltip>
  );
}

function GapField({
  value,
  mixed = false,
  onGapChange,
  onDistribute,
  onGapModeChange,
  label,
  icon = IconGap,
  disabled,
  direction,
  gapMode = "fixed",
  gapModeMixed = false,
}: {
  value: number;
  mixed?: boolean | undefined;
  onGapChange: (gap: number, meta?: ScrubInputChangeMeta) => void;
  onDistribute?: ((axis: DistributionAxis) => void) | undefined;
  onGapModeChange?:
    | ((mode: "fixed" | "auto", axis: DistributionAxis) => void)
    | undefined;
  label: string;
  icon?: (props: { className?: string }) => ReactNode;
  disabled: boolean;
  direction: AutoLayoutDirection;
  gapMode?: "fixed" | "auto";
  gapModeMixed?: boolean | undefined;
}) {
  const t = useT();
  const auto = gapMode === "auto" && !gapModeMixed && !mixed;
  const handleShortcut = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (
      disabled ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey ||
      event.key.toLowerCase() !== "a"
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (onGapModeChange) {
      onGapModeChange("auto", direction);
    } else {
      onDistribute?.(direction);
    }
  };

  return (
    <div onKeyDown={handleShortcut} className="min-w-0">
      <TokenScrubInput
        tokenBinding={
          onDistribute != null
            ? {
                ...NO_FIELD_TOKENS,
                extraGroups: [
                  {
                    key: "gap-mode",
                    items: [
                      {
                        key: "fixed",
                        label: "Fixed",
                        active: !gapModeMixed && gapMode !== "auto",
                        onSelect: () => onGapModeChange?.("fixed", direction),
                      },
                      {
                        key: "auto",
                        label: "Auto",
                        active: !gapModeMixed && gapMode === "auto",
                        onSelect: () => {
                          if (onGapModeChange) {
                            onGapModeChange("auto", direction);
                            return;
                          }
                          onDistribute(direction);
                        },
                      },
                    ],
                  },
                ],
              }
            : undefined
        }
        label={label}
        ariaLabel={label}
        tooltipLabel={label}
        icon={icon}
        prefix="icon"
        value={value}
        mixed={mixed || auto}
        {...(auto && { mixedLabel: t("editPanel.labels.gridColumnsAuto") })}
        onChange={(next, meta) => {
          if (auto) onGapModeChange?.("fixed", direction);
          onGapChange(next, meta);
        }}
        unit="px"
        min={0}
        step={1}
        precision={1}
        disabled={disabled}
      />
    </div>
  );
}

interface FourSideSpacingPropertiesProps {
  label: string;
  value: AutoLayoutPadding;
  mixed?: AutoLayoutSidesMixed;
  textValues?: AutoLayoutMarginTextValues;
  linked: boolean;
  linkLabel: string;
  unlinkLabel: string;
  sideLabels: Record<keyof AutoLayoutPadding, string>;
  min?: number;
  disabled: boolean;
  onLinkedChange: (linked: boolean) => void;
  onChange: (
    value: AutoLayoutPadding,
    meta: ScrubInputChangeMeta | undefined,
    changedSides: Array<keyof AutoLayoutPadding>,
  ) => void;
  mirrorOppositeOnAlt?: boolean;
  grid?: "action" | "triplet";
  previewKind: SpacingPreviewKind;
}

function FourSideSpacingProperties({
  label,
  value,
  mixed,
  textValues,
  linked,
  linkLabel,
  unlinkLabel,
  sideLabels,
  min = 0,
  disabled,
  onLinkedChange,
  onChange,
  mirrorOppositeOnAlt = false,
  grid = "action",
  previewKind,
}: FourSideSpacingPropertiesProps) {
  const gridClass =
    grid === "triplet"
      ? "design-property-inspector-triplet items-center"
      : "items-center";
  const actionClass =
    grid === "triplet" ? "flex justify-end" : "flex justify-center";
  const horizontalValue = value.left;
  const verticalValue = value.top;
  const horizontalMixed = Boolean(mixed?.left || mixed?.right);
  const verticalMixed = Boolean(mixed?.top || mixed?.bottom);

  const update = (
    side: keyof AutoLayoutPadding,
    next: AutoLayoutPadding,
    meta?: PaddingChangeMeta,
  ) => {
    const changedSides = new Set<keyof AutoLayoutPadding>([side]);
    if (linked || (mirrorOppositeOnAlt && meta?.altKey)) {
      changedSides.add(OPPOSITE_PADDING_SIDE[side]);
    }
    onChange(
      mirrorOppositeOnAlt ? mirrorSpacingChange(next, side, meta) : next,
      meta,
      [...changedSides],
    );
  };

  const captionId = useId();
  return (
    <InspectorField>
      <span id={captionId}>{label}</span>
      <div
        role="group"
        aria-labelledby={captionId}
        className="flex min-w-0 flex-col gap-1"
        onPointerEnter={() => postSpacingPreview(previewKind)}
        onPointerLeave={(event) => {
          if (!event.currentTarget.contains(document.activeElement))
            postSpacingPreview("");
        }}
        onFocus={() => postSpacingPreview(previewKind)}
        onBlur={(event) => {
          if (
            !event.currentTarget.contains(event.relatedTarget) &&
            !event.currentTarget.matches(":hover")
          )
            postSpacingPreview("");
        }}
      >
        {linked ? (
          <InspectorGrid className={gridClass}>
            <div className="min-w-0">
              <SpacingField
                groupLabel={label}
                icon={IconPaddingHorizontal}
                ariaLabel={sideLabels.left + " / " + sideLabels.right}
                value={horizontalValue}
                textValue={textValues?.left}
                mixed={horizontalMixed}
                min={min}
                onChange={(next, meta) =>
                  update("left", { ...value, left: next, right: next }, meta)
                }
                disabled={disabled}
              />
            </div>
            <div className="min-w-0">
              <SpacingField
                groupLabel={label}
                icon={IconPaddingVertical}
                ariaLabel={sideLabels.top + " / " + sideLabels.bottom}
                value={verticalValue}
                textValue={textValues?.top}
                mixed={verticalMixed}
                min={min}
                onChange={(next, meta) =>
                  update("top", { ...value, top: next, bottom: next }, meta)
                }
                disabled={disabled}
              />
            </div>
            <div className={actionClass}>
              <SpacingLinkButton
                linked
                disabled={disabled}
                linkLabel={linkLabel}
                unlinkLabel={unlinkLabel}
                onToggle={() => onLinkedChange(false)}
              />
            </div>
          </InspectorGrid>
        ) : (
          <InspectorGrid className={gridClass}>
            {(
              [
                ["top", IconBorderTop],
                ["right", IconBorderRight],
                ["bottom", IconBorderBottom],
                ["left", IconBorderLeft],
              ] as const
            ).map(([side, icon], index) => (
              <Fragment key={side}>
                <div className="min-w-0">
                  <SpacingField
                    groupLabel={label}
                    icon={icon}
                    ariaLabel={sideLabels[side]}
                    value={value[side]}
                    textValue={textValues?.[side]}
                    mixed={mixed?.[side]}
                    min={min}
                    onChange={(next, meta) =>
                      update(side, { ...value, [side]: next }, meta)
                    }
                    disabled={disabled}
                  />
                </div>
                {index === 1 ? (
                  <div className={actionClass}>
                    <SpacingLinkButton
                      linked={false}
                      disabled={disabled}
                      linkLabel={linkLabel}
                      unlinkLabel={unlinkLabel}
                      onToggle={() => onLinkedChange(true)}
                    />
                  </div>
                ) : null}
              </Fragment>
            ))}
          </InspectorGrid>
        )}
      </div>
    </InspectorField>
  );
}

export function MarginProperties({
  value,
  mixed,
  textValues,
  labels,
  onChange,
  disabled = false,
  grid = "action",
}: {
  grid?: "action" | "triplet";
  value: AutoLayoutMargin;
  mixed?: AutoLayoutSidesMixed;
  textValues?: AutoLayoutMarginTextValues;
  labels?: Partial<AutoLayoutMatrixLabels>;
  onChange: (
    margin: AutoLayoutMargin,
    meta: ScrubInputChangeMeta | undefined,
    changedSides: Array<keyof AutoLayoutMargin>,
  ) => void;
  disabled?: boolean;
}) {
  const copy = { ...DEFAULT_AUTO_LAYOUT_LABELS, ...labels };
  const [linked, setLinked] = useState(() => {
    const sides = ["top", "right", "bottom", "left"] as const;
    if (sides.some((side) => mixed?.[side])) return false;
    const first = textValues?.top ?? String(value.top);
    return sides.every(
      (side) => (textValues?.[side] ?? String(value[side])) === first,
    );
  });

  return (
    <FourSideSpacingProperties
      label={copy.margin}
      value={value}
      mixed={mixed}
      textValues={textValues}
      linked={linked}
      linkLabel={copy.linkMargin}
      unlinkLabel={copy.unlinkMargin}
      sideLabels={{
        top: copy.marginTop,
        right: copy.marginRight,
        bottom: copy.marginBottom,
        left: copy.marginLeft,
      }}
      min={-999}
      disabled={disabled}
      onLinkedChange={setLinked}
      onChange={onChange}
      mirrorOppositeOnAlt
      grid={grid}
      previewKind="margin"
    />
  );
}

function SpacingField({
  icon: Icon,
  ariaLabel,
  groupLabel,
  value,
  textValue,
  mixed = false,
  min = 0,
  onChange,
  disabled,
}: {
  icon: (props: { className?: string }) => ReactNode;
  ariaLabel: string;
  groupLabel: string;
  value: number;
  textValue?: string | undefined;
  mixed?: boolean | undefined;
  min?: number | undefined;
  onChange: (value: number, meta?: ScrubInputChangeMeta) => void;
  disabled: boolean;
}) {
  return (
    <ScrubInput
      label={ariaLabel}
      ariaLabel={ariaLabel}
      tooltipLabel={
        ariaLabel.toLowerCase().includes(groupLabel.toLowerCase())
          ? ariaLabel
          : `${groupLabel} · ${ariaLabel}`
      }
      icon={Icon}
      prefix="icon"
      value={value}
      textValue={textValue}
      mixed={mixed}
      onChange={(next, meta) => onChange(next, meta)}
      unit="px"
      min={min}
      step={1}
      precision={1}
      disabled={disabled}
    />
  );
}

function SpacingLinkButton({
  linked,
  disabled,
  linkLabel,
  unlinkLabel,
  onToggle,
}: {
  linked: boolean;
  disabled: boolean;
  linkLabel: string;
  unlinkLabel: string;
  onToggle: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <IconButton
            type="button"
            variant="ghost"
            color={linked ? "accent" : "gray"}
            disabled={disabled}
            aria-label={linked ? unlinkLabel : linkLabel}
            onClick={onToggle}
          />
        }
      >
        {linked ? <IconBoxPadding /> : <IconBoxModel2 />}
      </TooltipTrigger>
      <TooltipPopup>{linked ? unlinkLabel : linkLabel}</TooltipPopup>
    </Tooltip>
  );
}

interface SizingFieldMinMax {
  min?: number | null;
  max?: number | null;
}

export interface SizingFieldProps {
  axis: string;
  sizingAxis: AutoLayoutSizingAxis;
  value: AutoLayoutSizing;
  resolvedSize?: number | null;
  mixed?: boolean;
  minMax?: SizingFieldMinMax;
  options?: AutoLayoutSizing[];
  autoMode?: { active: boolean; label: string; onSelect: () => void };
  showAdvancedOptions?: boolean;
  labels?: Partial<AutoLayoutMatrixLabels>;
  disabled: boolean;
  onChange: (value: AutoLayoutSizing) => void;
  onSizeChange?: (px: number, meta?: ScrubInputChangeMeta) => void;
  /** Opens this axis's min or max field; render it with SizingConstraintRows. */
  onAddConstraint?: (
    axis: AutoLayoutSizingAxis,
    kind: SizingConstraintKind,
  ) => void;
  onApplyVariable?: (axis: AutoLayoutSizingAxis) => void;
  tokenBinding?: Omit<TokenFieldBinding, "extraGroups">;
}

export function SizingField({
  axis,
  sizingAxis,
  value,
  resolvedSize,
  mixed = false,
  minMax,
  options = SIZING_OPTIONS,
  autoMode,
  showAdvancedOptions = true,
  labels: labelOverrides,
  disabled,
  onChange,
  onSizeChange,
  onAddConstraint,
  onApplyVariable,
  tokenBinding,
}: SizingFieldProps) {
  const labels = { ...DEFAULT_AUTO_LAYOUT_LABELS, ...labelOverrides };
  const tokenMenu = useTokenFieldMenu(tokenBinding);
  const isWidth = sizingAxis === "horizontal";

  const minValue = minMax?.min ?? null;
  const maxValue = minMax?.max ?? null;
  const hasMin = minValue != null;
  const hasMax = maxValue != null;

  const canHug = options.includes("hug");
  const canFill = options.includes("fill");

  const showWord = Boolean(autoMode?.active) || value !== "fixed";
  const modeLabel = autoMode?.active ? autoMode.label : labels[value];
  const sizeText = mixed
    ? "Mixed"
    : resolvedSize == null
      ? ""
      : String(Math.round(resolvedSize));

  const addMinLabel = isWidth ? labels.addMinWidth : labels.addMinHeight;
  const addMaxLabel = isWidth ? labels.addMaxWidth : labels.addMaxHeight;

  // Every mode is the same field: Hug or Fill reads as its text, and typing or
  // scrubbing a number sets a fixed size.
  const editableSizeChange = onSizeChange
    ? (px: number, meta?: ScrubInputChangeMeta) => {
        if (showWord) onChange("fixed");
        onSizeChange(px, meta);
      }
    : undefined;

  const handleShortcut = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (
      (event.target as HTMLElement).hasAttribute("aria-autocomplete") ||
      disabled ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey
    ) {
      return;
    }
    const key = event.key.toLowerCase();
    const next =
      key === "f" && canFill ? "fill" : key === "h" && canHug ? "hug" : null;
    if (!next) return;
    event.preventDefault();
    event.stopPropagation();
    onChange(next);
  };

  const sizingGroups: TokenFieldExtraGroup[] = [
    {
      key: "mode",
      items: [
        {
          key: "fixed",
          label: labels.fixed,
          active: !autoMode?.active && value === "fixed",
          onSelect: () => onChange("fixed"),
        },
        ...(canHug
          ? [
              {
                key: "hug",
                label: labels.hugContents,
                active: !autoMode?.active && value === "hug",
                onSelect: () => onChange("hug"),
              },
            ]
          : []),
        ...(canFill
          ? [
              {
                key: "fill",
                label: labels.fillContainer,
                active: !autoMode?.active && value === "fill",
                onSelect: () => onChange("fill"),
              },
            ]
          : []),
        ...(autoMode
          ? [
              {
                key: "auto",
                label: autoMode.label,
                active: autoMode.active,
                onSelect: autoMode.onSelect,
              },
            ]
          : []),
      ],
    },
    ...(showAdvancedOptions && onAddConstraint
      ? [
          {
            key: "constraints",
            items: [
              {
                key: "min",
                label: addMinLabel,
                disabled: hasMin,
                onSelect: () => onAddConstraint(sizingAxis, "min"),
              },
              {
                key: "max",
                label: addMaxLabel,
                disabled: hasMax,
                onSelect: () => onAddConstraint(sizingAxis, "max"),
              },
            ],
          },
        ]
      : []),
    ...(showAdvancedOptions && !tokenBinding
      ? [
          {
            key: "variable",
            items: [
              {
                key: "apply",
                label: labels.applyVariable,
                disabled: !onApplyVariable,
                onSelect: () => onApplyVariable?.(sizingAxis),
              },
            ],
          },
        ]
      : []),
  ];

  const dropdownContent = (
    <MenuPopup size="sm" align="start" sideOffset={4}>
      {tokenBinding ? (
        <TokenMenuItems
          binding={tokenBinding}
          menu={tokenMenu}
          trailingSeparator
        />
      ) : null}
      {sizingGroups.map((group, index) => (
        <Fragment key={group.key}>
          {index ? <MenuSeparator /> : null}
          {group.items.map((item) => (
            <SizingMenuItem
              key={item.key}
              label={item.label}
              active={item.active ?? false}
              disabled={item.disabled ?? false}
              onSelect={item.onSelect}
            />
          ))}
        </Fragment>
      ))}
    </MenuPopup>
  );

  return (
    <div className="flex min-w-0 flex-col gap-1" onKeyDown={handleShortcut}>
      {editableSizeChange ? (
        <TokenScrubInput
          tokenBinding={{
            ...(tokenBinding ?? NO_FIELD_TOKENS),
            extraGroups: sizingGroups,
          }}
          label={axis}
          ariaLabel={`${axis} size in pixels`}
          tooltipLabel={`${axis} size`}
          icon={null}
          value={mixed ? 0 : Math.round(resolvedSize ?? 0)}
          {...(showWord && !mixed && { textValue: modeLabel })}
          onChange={(next, meta) =>
            editableSizeChange(Math.max(0, Math.round(next)), meta)
          }
          mixed={mixed}
          unit="px"
          min={0}
          step={1}
          precision={0}
          disabled={disabled}
        />
      ) : (
        <Menu onOpenChange={(open) => open && tokenMenu.request()}>
          <Tooltip>
            <TooltipTrigger
              render={
                <MenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="surface"
                      color="gray"
                      aria-label={`${axis} ${sizeText} ${modeLabel}`}
                      disabled={disabled}
                      className="w-full justify-between"
                    />
                  }
                />
              }
            >
              <span>{axis}</span>
              {/* At the 80px field width the size and the mode word never fit
              together, so a hugging or filling side shows only its mode. */}
              <span className="min-w-0 grow truncate text-left">
                {showWord ? modeLabel : sizeText}
              </span>
              <IconChevronDown />
            </TooltipTrigger>
            <TooltipPopup>{`${axis} · ${modeLabel} — click to change sizing mode`}</TooltipPopup>
          </Tooltip>
          {dropdownContent}
        </Menu>
      )}
    </div>
  );
}

function SizingMenuItem({
  label,
  active = false,
  disabled = false,
  onSelect,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <MenuItem
      data-design-sizing-menu-item={label}
      disabled={disabled}
      onClick={onSelect}
      trailing={active ? <IconCheck /> : null}
    >
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </MenuItem>
  );
}

export type SizingConstraintKind = "min" | "max";

export type SizingConstraintSlot =
  `${SizingConstraintKind}-${AutoLayoutSizingAxis}`;

/**
 * Which min/max fields are open but still empty for the layer `resetKey`
 * names. Fields with a value stay visible on their own; this only keeps a
 * field the menu just opened.
 */
export function useOpenSizingConstraints(resetKey: string) {
  const [state, setState] = useState<{
    key: string;
    slots: SizingConstraintSlot[];
  }>({ key: resetKey, slots: [] });
  const slots = state.key === resetKey ? state.slots : [];
  return {
    slots,
    open: (axis: AutoLayoutSizingAxis, kind: SizingConstraintKind) =>
      setState({
        key: resetKey,
        slots: [...new Set([...slots, `${kind}-${axis}` as const])],
      }),
    close: (slot: SizingConstraintSlot) =>
      setState({ key: resetKey, slots: slots.filter((s) => s !== slot) }),
  };
}

/**
 * Min and max fields under a W/H pair, rendered as cells of the same grid so
 * they keep its columns. Each column lists only the limits set or just added
 * on that axis, so a min width never brings a min height with it; once either
 * column holds both, both columns show min over max so each row reads as one
 * kind.
 */
export function SizingConstraintRows({
  width,
  height,
  currentSize,
  openSlots,
  onClose,
  disabled = false,
  labels: labelOverrides,
  tokenBinding,
  onChange,
}: {
  width?: SizingFieldMinMax;
  height?: SizingFieldMinMax;
  /** The layer's measured size, for "Set to current". */
  currentSize?: Partial<Record<AutoLayoutSizingAxis, number | null>>;
  openSlots: SizingConstraintSlot[];
  onClose: (slot: SizingConstraintSlot) => void;
  disabled?: boolean;
  labels?: Partial<AutoLayoutMatrixLabels>;
  tokenBinding?: (
    axis: AutoLayoutSizingAxis,
    kind: SizingConstraintKind,
  ) => Omit<TokenFieldBinding, "extraGroups"> | undefined;
  onChange: (
    axis: AutoLayoutSizingAxis,
    kind: SizingConstraintKind,
    value: number | null,
    meta?: ScrubInputChangeMeta,
  ) => void;
}) {
  const labels = { ...DEFAULT_AUTO_LAYOUT_LABELS, ...labelOverrides };
  const valueOf = (axis: AutoLayoutSizingAxis, kind: SizingConstraintKind) =>
    (axis === "horizontal" ? width : height)?.[kind] ?? null;
  const column = (axis: AutoLayoutSizingAxis) =>
    (["min", "max"] as const).filter(
      (kind) =>
        valueOf(axis, kind) != null || openSlots.includes(`${kind}-${axis}`),
    );
  const columns = {
    horizontal: column("horizontal"),
    vertical: column("vertical"),
  };
  const rowCount = Math.max(columns.horizontal.length, columns.vertical.length);
  const cellKinds = (axis: AutoLayoutSizingAxis) =>
    rowCount === 2 ? (["min", "max"] as const) : columns[axis];

  const field = (axis: AutoLayoutSizingAxis, kind: SizingConstraintKind) => {
    const horizontal = axis === "horizontal";
    const [label, placeholder, removeLabel] = horizontal
      ? kind === "min"
        ? [labels.minWidth, labels.minWidthShort, labels.removeMinWidth]
        : [labels.maxWidth, labels.maxWidthShort, labels.removeMaxWidth]
      : kind === "min"
        ? [labels.minHeight, labels.minHeightShort, labels.removeMinHeight]
        : [labels.maxHeight, labels.maxHeightShort, labels.removeMaxHeight];
    const value = valueOf(axis, kind);
    const current = currentSize?.[axis];
    return (
      <SizingConstraintField
        key={`${kind}-${axis}`}
        kind={kind}
        label={label}
        placeholder={placeholder}
        value={value}
        disabled={disabled}
        tokenBinding={tokenBinding?.(axis, kind)}
        currentLabel={
          horizontal ? labels.setToCurrentWidth : labels.setToCurrentHeight
        }
        removeLabel={removeLabel}
        onSetToCurrent={
          current == null
            ? undefined
            : () => onChange(axis, kind, roundToOneDecimal(current))
        }
        onRemove={() => {
          if (value != null) onChange(axis, kind, null);
          onClose(`${kind}-${axis}`);
        }}
        onChange={(next, meta) =>
          onChange(axis, kind, Math.max(0, roundToOneDecimal(next)), meta)
        }
      />
    );
  };

  return Array.from({ length: rowCount }, (_, row) => (
    <Fragment key={row}>
      {(["horizontal", "vertical"] as const).map((axis) => {
        const kind = cellKinds(axis)[row];
        return kind ? field(axis, kind) : <div key={axis} />;
      })}
      <div />
    </Fragment>
  ));
}

function SizingConstraintField({
  kind,
  label,
  placeholder,
  value,
  disabled,
  tokenBinding,
  currentLabel,
  removeLabel,
  onSetToCurrent,
  onRemove,
  onChange,
}: {
  kind: SizingConstraintKind;
  label: string;
  placeholder: string;
  value: number | null;
  disabled: boolean;
  tokenBinding: Omit<TokenFieldBinding, "extraGroups"> | undefined;
  currentLabel: string;
  removeLabel: string;
  onSetToCurrent: (() => void) | undefined;
  onRemove: () => void;
  onChange: (value: number, meta?: ScrubInputChangeMeta) => void;
}) {
  return (
    <div className="min-w-0">
      <TokenScrubInput
        tokenBinding={{
          ...(tokenBinding ?? NO_FIELD_TOKENS),
          extraGroups: [
            {
              key: "constraint",
              items: [
                {
                  key: "current",
                  label: currentLabel,
                  disabled: !onSetToCurrent,
                  onSelect: () => onSetToCurrent?.(),
                },
                { key: "remove", label: removeLabel, onSelect: onRemove },
              ],
            },
          ],
        }}
        label={label}
        ariaLabel={label}
        icon={kind === "min" ? IconSizingMin : IconSizingMax}
        prefix="icon"
        value={value ?? 0}
        mixed={value == null}
        mixedLabel={placeholder}
        onChange={onChange}
        unit="px"
        min={0}
        step={1}
        precision={1}
        disabled={disabled}
      />
    </div>
  );
}

const NO_FIELD_TOKENS: Omit<TokenFieldBinding, "extraGroups"> = {
  accepts: [],
  authored: undefined,
  onBind: () => {},
  onDetach: () => {},
};
