import { useT } from "@agent-native/core/client/i18n";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { InspectorSelectPopup } from "@agent-native/toolkit/ui/base-ui/inspector";
import {
  Menu,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import {
  Popover,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@agent-native/toolkit/ui/base-ui/select";
import { Switch } from "@agent-native/toolkit/ui/base-ui/switch";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import {
  IconAdjustmentsHorizontal,
  IconArrowBackUp,
} from "@tabler/icons-react";
import { useState } from "react";

import { MIXED_VALUE } from "../edit-panel/selection-helpers";
import type { AlignmentMatrixValue } from "./AlignmentMatrix";
import type {
  AutoLayoutDirection,
  AutoLayoutGridTrackSizing,
  AutoLayoutGridValue,
  AutoLayoutWrap,
} from "./AutoLayoutMatrix";
import {
  InspectorControlField,
  InspectorControlPopoverContent,
} from "./InspectorControlPopover";
import { ScrubInput, type ScrubInputChangeMeta } from "./ScrubInput";

export type FlowSettingsStyle =
  | "justifyContent"
  | "alignItems"
  | "alignContent"
  | "justifyItems"
  | "gridAutoFlow"
  | "gridTemplateColumns"
  | "gridTemplateRows";

export interface AutoLayoutFlowSettingsValue {
  styles: Partial<Record<FlowSettingsStyle, string>>;
  mixed: Partial<Record<FlowSettingsStyle, boolean>>;
}

export type FlowSettingsPatch = Partial<Record<FlowSettingsStyle, string>>;

type Distribution =
  | "packed"
  | "space-between"
  | "space-around"
  | "space-evenly";
type ContentAlignment =
  | "start"
  | "center"
  | "end"
  | "stretch"
  | "space-between"
  | "space-around"
  | "space-evenly";
type ItemAlignment = "start" | "center" | "end" | "stretch" | "baseline";
type GridFlow = "row" | "column" | "row dense" | "column dense";

const DISTRIBUTIONS: Distribution[] = [
  "packed",
  "space-between",
  "space-around",
  "space-evenly",
];
const CONTENT_ALIGNMENTS: ContentAlignment[] = [
  "stretch",
  "start",
  "center",
  "end",
  "space-between",
  "space-around",
  "space-evenly",
];
const ITEM_ALIGNMENTS: ItemAlignment[] = [
  "start",
  "center",
  "end",
  "stretch",
  "baseline",
];
const GRID_FLOWS: GridFlow[] = ["row", "column", "row dense", "column dense"];
const GRID_ROW_SIZING_OPTIONS: AutoLayoutGridTrackSizing[] = [
  "fill",
  "hug",
  "fixed",
  "custom",
];
const GRID_COLUMN_SIZING_OPTIONS: AutoLayoutGridTrackSizing[] = [
  "fill",
  "hug",
  "fixed",
  "auto",
  "custom",
];
export const DEFAULT_AUTO_COLUMN_MIN_WIDTH = 160;
const FLEXIBLE_TRACKS = /fr\b|auto|minmax|content|%/;

const CSS_BY_KEYWORD: Record<string, string> = {
  start: "flex-start",
  end: "flex-end",
};

function cssKeyword(value: string, display: "flex" | "grid"): string {
  return display === "flex" ? (CSS_BY_KEYWORD[value] ?? value) : value;
}

function keywordOf(value: string | undefined): string {
  const keyword = (value ?? "").trim().toLowerCase();
  if (keyword === "flex-start") return "start";
  if (keyword === "flex-end") return "end";
  return keyword;
}

function distributionOf(value: string | undefined): Distribution {
  const keyword = keywordOf(value);
  return DISTRIBUTIONS.includes(keyword as Distribution)
    ? (keyword as Distribution)
    : "packed";
}

function contentAlignmentOf(
  value: string | undefined,
  fallback: ContentAlignment,
): ContentAlignment {
  const keyword = keywordOf(value);
  return CONTENT_ALIGNMENTS.includes(keyword as ContentAlignment)
    ? (keyword as ContentAlignment)
    : fallback;
}

function itemAlignmentOf(value: string | undefined): ItemAlignment {
  const keyword = keywordOf(value);
  if (keyword === "normal" || keyword === "") return "stretch";
  return ITEM_ALIGNMENTS.includes(keyword as ItemAlignment)
    ? (keyword as ItemAlignment)
    : "start";
}

function gridFlowOf(value: string | undefined): GridFlow {
  const keyword = (value ?? "row").trim().toLowerCase();
  return GRID_FLOWS.includes(keyword as GridFlow)
    ? (keyword as GridFlow)
    : keyword.startsWith("column")
      ? "column"
      : "row";
}

function SettingsSelect<V extends string>({
  label,
  value,
  mixed = false,
  options,
  optionLabel,
  disabled = false,
  onChange,
}: {
  label: string;
  value: V;
  mixed?: boolean;
  options: readonly V[];
  optionLabel: (option: V) => string;
  disabled?: boolean;
  onChange: (value: V) => void;
}) {
  return (
    <Select
      value={mixed ? null : value}
      items={options.map((option) => ({
        value: option,
        label: optionLabel(option),
      }))}
      aria-label={label}
      disabled={disabled}
      onValueChange={(next) => {
        if (next !== null) onChange(next as V);
      }}
    >
      <SelectTrigger className="min-w-0">
        <SelectValue placeholder={MIXED_VALUE} />
      </SelectTrigger>
      <InspectorSelectPopup>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {optionLabel(option)}
          </SelectItem>
        ))}
      </InspectorSelectPopup>
    </Select>
  );
}

function SettingsPopover({
  title,
  disabled,
  children,
}: {
  title: string;
  disabled: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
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
                  disabled={disabled}
                  aria-label={title}
                />
              }
            />
          }
        >
          <IconAdjustmentsHorizontal />
        </TooltipTrigger>
        <TooltipPopup>{title}</TooltipPopup>
      </Tooltip>
      <InspectorControlPopoverContent
        title={title}
        onClose={() => setOpen(false)}
        align="end"
      >
        {children}
      </InspectorControlPopoverContent>
    </Popover>
  );
}

function useFlowLabels() {
  const t = useT();
  const labels: Record<string, string> = {
    packed: t("editPanel.flowSettings.packed"),
    "space-between": t("editPanel.flowSettings.spaceBetween"),
    "space-around": t("editPanel.flowSettings.spaceAround"),
    "space-evenly": t("editPanel.flowSettings.spaceEvenly"),
    stretch: t("editPanel.flowSettings.stretch"),
    start: t("editPanel.flowSettings.start"),
    center: t("editPanel.flowSettings.center"),
    end: t("editPanel.flowSettings.end"),
    baseline: t("editPanel.flowSettings.baseline"),
    row: t("editPanel.flowSettings.row"),
    column: t("editPanel.flowSettings.column"),
    "row dense": t("editPanel.flowSettings.rowDense"),
    "column dense": t("editPanel.flowSettings.columnDense"),
  };
  return { t, label: (key: string) => labels[key] ?? key };
}

export function GridFlowMenu({
  value,
  mixed,
  disabled,
  onChange,
}: {
  value: string | undefined;
  mixed: boolean;
  disabled: boolean;
  onChange: (gridAutoFlow: GridFlow) => void;
}) {
  const { t, label } = useFlowLabels();
  const title = t("editPanel.flowSettings.flow");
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
                  disabled={disabled}
                  aria-label={title}
                />
              }
            />
          }
        >
          <IconArrowBackUp />
        </TooltipTrigger>
        <TooltipPopup>{title}</TooltipPopup>
      </Tooltip>
      <MenuPopup size="sm" align="end" sideOffset={4}>
        <MenuRadioGroup
          value={mixed ? "" : gridFlowOf(value)}
          onValueChange={(next) => onChange(next as GridFlow)}
        >
          {GRID_FLOWS.map((flow) => (
            <MenuRadioItem key={flow} value={flow}>
              {label(flow)}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuPopup>
    </Menu>
  );
}

export function FlexSettingsPopover({
  settings,
  direction,
  wrap,
  alignment,
  disabled,
  onSettingsChange,
  onDistributionPacked,
  onAlignmentChange,
}: {
  settings: AutoLayoutFlowSettingsValue;
  direction: AutoLayoutDirection;
  wrap: AutoLayoutWrap;
  alignment: AlignmentMatrixValue;
  disabled: boolean;
  onSettingsChange: (patch: FlowSettingsPatch) => void;
  onDistributionPacked?: (() => void) | undefined;
  onAlignmentChange: (alignment: AlignmentMatrixValue) => void;
}) {
  const { t, label } = useFlowLabels();
  const { styles, mixed } = settings;
  return (
    <SettingsPopover
      title={t("editPanel.flowSettings.flexTitle")}
      disabled={disabled}
    >
      <InspectorControlField label={t("editPanel.flowSettings.distribution")}>
        <SettingsSelect
          label={t("editPanel.flowSettings.distribution")}
          value={distributionOf(styles.justifyContent)}
          mixed={Boolean(mixed.justifyContent)}
          options={DISTRIBUTIONS}
          optionLabel={label}
          onChange={(next) => {
            if (next === "packed") onDistributionPacked?.();
            else onSettingsChange({ justifyContent: next });
          }}
        />
      </InspectorControlField>
      {direction === "horizontal" ? (
        <InspectorControlField label={t("editPanel.flowSettings.textBaseline")}>
          <Switch
            aria-label={t("editPanel.flowSettings.textBaseline")}
            checked={keywordOf(styles.alignItems) === "baseline"}
            onCheckedChange={(checked) => {
              if (checked) onSettingsChange({ alignItems: "baseline" });
              else onAlignmentChange(alignment);
            }}
          />
        </InspectorControlField>
      ) : null}
      <InspectorControlField label={t("editPanel.flowSettings.alignContent")}>
        <SettingsSelect
          label={t("editPanel.flowSettings.alignContent")}
          value={contentAlignmentOf(styles.alignContent, "stretch")}
          mixed={Boolean(mixed.alignContent)}
          options={CONTENT_ALIGNMENTS}
          optionLabel={label}
          disabled={wrap !== "wrap"}
          onChange={(next) =>
            onSettingsChange({ alignContent: cssKeyword(next, "flex") })
          }
        />
      </InspectorControlField>
    </SettingsPopover>
  );
}

export function GridSettingsPopover({
  grid,
  settings,
  disabled,
  onSettingsChange,
  onGridChange,
}: {
  grid: AutoLayoutGridValue;
  settings: AutoLayoutFlowSettingsValue;
  disabled: boolean;
  onSettingsChange: (patch: FlowSettingsPatch) => void;
  onGridChange: (
    patch: Partial<AutoLayoutGridValue>,
    meta?: ScrubInputChangeMeta,
  ) => void;
}) {
  const { t, label } = useFlowLabels();
  const { styles, mixed } = settings;
  const columnsFlexible = FLEXIBLE_TRACKS.test(
    styles.gridTemplateColumns ?? "",
  );
  const rowsFlexible = FLEXIBLE_TRACKS.test(styles.gridTemplateRows ?? "");
  return (
    <SettingsPopover
      title={t("editPanel.flowSettings.gridTitle")}
      disabled={disabled}
    >
      <InspectorControlField label={t("editPanel.flowSettings.flow")}>
        <SettingsSelect
          label={t("editPanel.flowSettings.flow")}
          value={gridFlowOf(styles.gridAutoFlow)}
          mixed={Boolean(mixed.gridAutoFlow)}
          options={GRID_FLOWS}
          optionLabel={label}
          onChange={(next) => onSettingsChange({ gridAutoFlow: next })}
        />
      </InspectorControlField>
      <InspectorControlField label={t("editPanel.flowSettings.columns")}>
        <GridTrackPicker
          label={t("editPanel.flowSettings.columns")}
          value={grid.columnSizing}
          options={GRID_COLUMN_SIZING_OPTIONS}
          {...(grid.columnSize !== undefined
            ? { fixedSize: grid.columnSize }
            : {})}
          disabled={Boolean(grid.columnsMixed && grid.columnSizingUnknown)}
          onChange={(columnSizing) => onGridChange({ columnSizing })}
          onFixedSizeChange={(columnSize, meta) =>
            onGridChange({ columnSize }, meta)
          }
        />
      </InspectorControlField>
      <InspectorControlField label={t("editPanel.flowSettings.rows")}>
        <GridTrackPicker
          label={t("editPanel.flowSettings.rows")}
          value={grid.rowSizing}
          options={GRID_ROW_SIZING_OPTIONS}
          {...(grid.rowSize !== undefined ? { fixedSize: grid.rowSize } : {})}
          disabled={Boolean(grid.rowsMixed && grid.rowSizingUnknown)}
          onChange={(rowSizing) => onGridChange({ rowSizing })}
          onFixedSizeChange={(rowSize, meta) => onGridChange({ rowSize }, meta)}
        />
      </InspectorControlField>
      <InspectorControlField label={t("editPanel.flowSettings.justifyItems")}>
        <SettingsSelect
          label={t("editPanel.flowSettings.justifyItems")}
          value={itemAlignmentOf(styles.justifyItems)}
          mixed={Boolean(mixed.justifyItems)}
          options={ITEM_ALIGNMENTS.filter((option) => option !== "baseline")}
          optionLabel={label}
          onChange={(next) => onSettingsChange({ justifyItems: next })}
        />
      </InspectorControlField>
      <InspectorControlField label={t("editPanel.flowSettings.alignItems")}>
        <SettingsSelect
          label={t("editPanel.flowSettings.alignItems")}
          value={itemAlignmentOf(styles.alignItems)}
          mixed={Boolean(mixed.alignItems)}
          options={ITEM_ALIGNMENTS}
          optionLabel={label}
          onChange={(next) => onSettingsChange({ alignItems: next })}
        />
      </InspectorControlField>
      <InspectorControlField label={t("editPanel.flowSettings.justifyContent")}>
        <SettingsSelect
          label={t("editPanel.flowSettings.justifyContent")}
          value={contentAlignmentOf(styles.justifyContent, "start")}
          mixed={Boolean(mixed.justifyContent)}
          options={CONTENT_ALIGNMENTS}
          optionLabel={label}
          disabled={columnsFlexible}
          onChange={(next) => onSettingsChange({ justifyContent: next })}
        />
      </InspectorControlField>
      <InspectorControlField label={t("editPanel.flowSettings.alignContent")}>
        <SettingsSelect
          label={t("editPanel.flowSettings.alignContent")}
          value={contentAlignmentOf(styles.alignContent, "start")}
          mixed={Boolean(mixed.alignContent)}
          options={CONTENT_ALIGNMENTS}
          optionLabel={label}
          disabled={rowsFlexible}
          onChange={(next) => onSettingsChange({ alignContent: next })}
        />
      </InspectorControlField>
    </SettingsPopover>
  );
}

function GridTrackPicker({
  label,
  value,
  options,
  fixedSize,
  disabled,
  onChange,
  onFixedSizeChange,
}: {
  label: string;
  value: AutoLayoutGridTrackSizing;
  options: AutoLayoutGridTrackSizing[];
  fixedSize?: number;
  disabled: boolean;
  onChange: (value: AutoLayoutGridTrackSizing) => void;
  onFixedSizeChange: (value: number, meta: ScrubInputChangeMeta) => void;
}) {
  const t = useT();
  const optionLabel = (option: AutoLayoutGridTrackSizing) =>
    option === "auto"
      ? t("editPanel.labels.gridColumnsAuto")
      : option.charAt(0).toUpperCase() + option.slice(1);
  const minWidthLabel = t("editPanel.labels.gridColumnMinWidth");
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <SettingsSelect
        label={label}
        value={value}
        options={options}
        optionLabel={optionLabel}
        disabled={disabled}
        onChange={onChange}
      />
      {value === "fixed" || value === "auto" ? (
        <ScrubInput
          label={value === "auto" ? minWidthLabel : label}
          ariaLabel={value === "auto" ? minWidthLabel : `${label} size`}
          {...(value === "auto" && { tooltipLabel: minWidthLabel })}
          icon={null}
          value={
            fixedSize ??
            (value === "auto" ? DEFAULT_AUTO_COLUMN_MIN_WIDTH : 100)
          }
          onChange={onFixedSizeChange}
          unit="px"
          min={0}
          precision={0}
          disabled={disabled}
        />
      ) : null}
    </div>
  );
}
